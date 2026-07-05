import { Frequency, Prisma } from "@prisma/client";
import { Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import {
  computeNextRun,
  extractProductIdsFromSubscriptionItems,
  getRestaurantProfileByUserId,
  normalizeSubscriptionItems,
  recalculateReservedStock,
} from "../utils/domain";
import { emitRealtimeEvent } from "../utils/realtime";
import { createNotification } from "../utils/notifications";

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const subscriptionItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1),
});

const subscriptionSchema = z.object({
  frequency: z.nativeEnum(Frequency),
  nextRun: z.coerce.date(),
  items: z.array(subscriptionItemSchema).min(1),
});

const subscriptionUpdateSchema = z.object({
  frequency: z.nativeEnum(Frequency).optional(),
  nextRun: z.coerce.date().optional(),
  items: z.array(subscriptionItemSchema).min(1).optional(),
});

const recalcAvailability = async (
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string; quantity: number }>,
  ignoreSubscriptionId?: string,
) => {
  const products = await tx.product.findMany({
    where: {
      id: { in: items.map((item) => item.productId) },
      isActive: true,
    },
  });

  const productMap = new Map(products.map((product) => [product.id, product]));

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product ${item.productId} is unavailable.`);
    }

    const aggregate = await tx.subscriptionItem.aggregate({
      where: {
        productId: item.productId,
        ...(ignoreSubscriptionId
          ? {
              subscriptionId: {
                not: ignoreSubscriptionId,
              },
            }
          : {}),
        subscription: {
          isPaused: false,
        },
      },
      _sum: { quantity: true },
    });

    const reservedWithoutCurrent = aggregate._sum.quantity ?? 0;
    const available = product.stock - reservedWithoutCurrent;

    if (available < item.quantity) {
      throw new Error(`Insufficient reservable stock for ${product.name}.`);
    }
  }
};

export const listMySubscriptions = async (req: AuthRequest, res: Response) => {
  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const subscriptions = await prisma.subscription.findMany({
      where: { restaurantId: restaurant.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                supplier: {
                  select: {
                    businessName: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(subscriptions);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to load subscriptions." });
  }
};

export const createSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = subscriptionSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid subscription payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);

    const subscription = await prisma.$transaction(async (tx) => {
      await recalcAvailability(tx, parsed.data.items);

      const products = await tx.product.findMany({
        where: {
          id: { in: parsed.data.items.map((item) => item.productId) },
        },
      });
      const productMap = new Map(products.map((product) => [product.id, product]));

      if (restaurant.assignedSupplierId) {
        const invalidSupplier = Array.from(productMap.values()).some(
          (p) => p.supplierId !== restaurant.assignedSupplierId
        );
        if (invalidSupplier) {
          throw new Error("You can only subscribe to products from your assigned supplier.");
        }
      }

      const created = await tx.subscription.create({
        data: {
          restaurantId: restaurant.id,
          frequency: parsed.data.frequency,
          nextRun: parsed.data.nextRun,
          items: {
            create: normalizeSubscriptionItems(
              parsed.data.items.map((item) => ({
                ...item,
                priceAtTime: productMap.get(item.productId)?.price ?? 0,
              })),
            ),
          },
        },
        include: {
          items: true,
        },
      });

      await recalculateReservedStock(tx, extractProductIdsFromSubscriptionItems(created.items));
      return created;
    });

    emitRealtimeEvent("subscription.created", {
      subscriptionId: subscription.id,
      restaurantUserId: req.user!.id,
    });
    void createNotification(
      req.user!.id,
      "Subscription Created",
      `Your subscription with frequency ${subscription.frequency} has been created successfully.`
    );
    res.status(201).json(subscription);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to create subscription." });
  }
};

export const updateSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid subscription id." });
    return;
  }

  const parsed = subscriptionUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid subscription payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const existing = await prisma.subscription.findFirst({
      where: {
        id: params.data.id,
        restaurantId: restaurant.id,
      },
      include: { items: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Subscription not found." });
      return;
    }

    await prisma.$transaction(async (tx) => {
      if (parsed.data.items) {
        await recalcAvailability(tx, parsed.data.items, existing.id);
      }

      const items = parsed.data.items
        ? await tx.product.findMany({
            where: {
              id: { in: parsed.data.items.map((item) => item.productId) },
            },
          })
        : [];

      const productMap = new Map(items.map((product) => [product.id, product]));

      if (restaurant.assignedSupplierId && items.length > 0) {
        const invalidSupplier = items.some((p) => p.supplierId !== restaurant.assignedSupplierId);
        if (invalidSupplier) {
          throw new Error("You can only subscribe to products from your assigned supplier.");
        }
      }

      await tx.subscription.update({
        where: { id: existing.id },
        data: {
          frequency: parsed.data.frequency ?? existing.frequency,
          nextRun: parsed.data.nextRun ?? existing.nextRun,
        },
      });

      if (parsed.data.items) {
        await tx.subscriptionItem.deleteMany({
          where: { subscriptionId: existing.id },
        });

        await tx.subscriptionItem.createMany({
          data: normalizeSubscriptionItems(
            parsed.data.items.map((item) => ({
              ...item,
              subscriptionId: existing.id,
              priceAtTime: productMap.get(item.productId)?.price ?? 0,
            })),
          ).map((item) => ({
            subscriptionId: existing.id,
            productId: item.productId,
            quantity: item.quantity,
            priceAtTime: item.priceAtTime,
          })),
        });
      }

      await recalculateReservedStock(
        tx,
        [
          ...extractProductIdsFromSubscriptionItems(existing.items),
          ...(parsed.data.items ? parsed.data.items.map((item) => item.productId) : []),
        ],
      );
    });

    const updated = await prisma.subscription.findUniqueOrThrow({
      where: { id: existing.id },
      include: { items: true },
    });

    emitRealtimeEvent("subscription.updated", {
      subscriptionId: updated.id,
      restaurantUserId: req.user!.id,
    });
    void createNotification(
      req.user!.id,
      "Subscription Updated",
      `Your subscription with frequency ${updated.frequency} has been updated successfully.`
    );
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to update subscription." });
  }
};

export const pauseSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid subscription id." });
    return;
  }

  const parsed = z
    .object({
      pausedUntil: z.coerce.date().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid pause payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const existing = await prisma.subscription.findFirst({
      where: { id: params.data.id, restaurantId: restaurant.id },
      include: { items: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Subscription not found." });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: existing.id },
        data: {
          isPaused: true,
          pausedUntil: parsed.data.pausedUntil ?? null,
        },
      });

      await recalculateReservedStock(tx, extractProductIdsFromSubscriptionItems(existing.items));
    });

    const subscription = await prisma.subscription.findUniqueOrThrow({
      where: { id: existing.id },
      include: { items: true },
    });

    emitRealtimeEvent("subscription.paused", { subscriptionId: subscription.id });
    void createNotification(
      req.user!.id,
      "Subscription Paused",
      `Your subscription has been paused${subscription.pausedUntil ? ` until ${new Date(subscription.pausedUntil).toLocaleDateString()}` : ""}.`
    );
    res.json(subscription);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to pause subscription." });
  }
};

export const resumeSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid subscription id." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const existing = await prisma.subscription.findFirst({
      where: { id: params.data.id, restaurantId: restaurant.id },
      include: { items: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Subscription not found." });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await recalcAvailability(
        tx,
        existing.items.map((item: { productId: string; quantity: number }) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        existing.id,
      );

      await tx.subscription.update({
        where: { id: existing.id },
        data: {
          isPaused: false,
          pausedUntil: null,
          nextRun: existing.pausedUntil ? computeNextRun(existing.frequency, new Date()) : existing.nextRun,
        },
      });

      await recalculateReservedStock(tx, extractProductIdsFromSubscriptionItems(existing.items));
    });

    const subscription = await prisma.subscription.findUniqueOrThrow({
      where: { id: existing.id },
      include: { items: true },
    });

    emitRealtimeEvent("subscription.resumed", { subscriptionId: subscription.id });
    void createNotification(
      req.user!.id,
      "Subscription Resumed",
      "Your subscription has been resumed successfully."
    );
    res.json(subscription);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to resume subscription." });
  }
};
