import { Gateway, OrderStatus, OrderType, PaymentStatus } from "@prisma/client";
import { Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { ensureAvailableInventory, generateReferenceCode, getRestaurantProfileByUserId } from "../utils/domain";
import { emitRealtimeEvent } from "../utils/realtime";
import { createNotification } from "../utils/notifications";

const createOrderSchema = z.object({
  type: z.nativeEnum(OrderType).optional(),
  gateway: z.nativeEnum(Gateway),
  phoneUsed: z.string().trim().min(7),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1),
});

export const createOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = createOrderSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid order payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);

    const order = await prisma.$transaction(async (tx) => {
      const productMap = await ensureAvailableInventory(tx, parsed.data.items);

      if (restaurant.assignedSupplierId) {
        const invalidSupplier = Array.from(productMap.values()).some(
          (p) => p.supplierId !== restaurant.assignedSupplierId
        );
        if (invalidSupplier) {
          throw new Error("You can only order products from your assigned supplier.");
        }
      }

      const totalAmount = parsed.data.items.reduce((sum, item) => {
        const product = productMap.get(item.productId);
        return sum + (product?.price ?? 0) * item.quantity;
      }, 0);

      const createdOrder = await tx.order.create({
        data: {
          restaurantId: restaurant.id,
          referenceCode: generateReferenceCode("ORD"),
          totalAmount,
          type: parsed.data.type ?? OrderType.ONE_TIME,
          status: OrderStatus.PENDING,
          items: {
            create: parsed.data.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: productMap.get(item.productId)?.price ?? 0,
            })),
          },
          payments: {
            create: {
              amount: totalAmount,
              status: PaymentStatus.PENDING,
              gateway: parsed.data.gateway,
              phoneUsed: parsed.data.phoneUsed,
            },
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          payments: true,
        },
      });

      return createdOrder;
    });

    emitRealtimeEvent("order.created", {
      orderId: order.id,
      referenceCode: order.referenceCode,
      restaurantUserId: req.user!.id,
    });
    // Persist notification so it appears in the bell panel
    void createNotification(
      req.user!.id,
      "Order placed – " + order.referenceCode,
      `Your order for $${order.totalAmount.toFixed(2)} has been placed and is awaiting payment confirmation.`,
    );
    res.status(201).json(order);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to create order." });
  }
};

export const listMyOrders = async (req: AuthRequest, res: Response) => {
  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const orders = await prisma.order.findMany({
      where: { restaurantId: restaurant.id },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        payments: true,
        delivery: {
          include: {
            agent: {
              include: {
                user: true,
              },
            },
            events: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load orders." });
  }
};

export const listOperationalOrders = async (req: AuthRequest, res: Response) => {
  const query = z
    .object({
      status: z.nativeEnum(OrderStatus).optional(),
      restaurantId: z.string().uuid().optional(),
    })
    .safeParse(req.query);

  if (!query.success) {
    res.status(400).json({ error: "Invalid order filters." });
    return;
  }

  let supplierCondition = {};
  if (req.user!.role === "SUPPLIER") {
    const supplierProfile = await prisma.supplierProfile.findUnique({
      where: { userId: req.user!.id }
    });
    if (supplierProfile) {
      supplierCondition = {
        restaurant: { assignedSupplierId: supplierProfile.id }
      };
    }
  }

  const orders = await prisma.order.findMany({
    where: {
      ...(query.data.status ? { status: query.data.status } : {}),
      ...(query.data.restaurantId ? { restaurantId: query.data.restaurantId } : {}),
      ...supplierCondition,
    },
    include: {
      restaurant: true,
      items: {
        include: {
          product: true,
        },
      },
      payments: true,
      delivery: true,
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(orders);
};
