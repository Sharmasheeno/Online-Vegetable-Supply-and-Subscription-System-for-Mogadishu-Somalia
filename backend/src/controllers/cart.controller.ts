import { Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { ensureAvailableInventory, getRestaurantProfileByUserId } from "../utils/domain";

const addItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1),
});

const itemParamSchema = z.object({
  itemId: z.string().uuid(),
});

const getOrCreateCart = async (restaurantId: string) => {
  const existing = await prisma.cart.findUnique({
    where: { restaurantId },
  });

  if (existing) {
    return existing;
  }

  return prisma.cart.create({
    data: { restaurantId },
  });
};

export const getMyCart = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const cart = await prisma.cart.findUnique({
      where: { restaurantId: restaurant.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                supplier: true,
              },
            },
          },
        },
      },
    });

    res.json(cart ?? { items: [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to load cart." });
  }
};

export const addCartItem = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = addItemSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid cart payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const productMap = await ensureAvailableInventory(prisma, [parsed.data]);

    if (restaurant.assignedSupplierId) {
      const invalidSupplier = Array.from(productMap.values()).some(
        (p) => p.supplierId !== restaurant.assignedSupplierId
      );
      if (invalidSupplier) {
        throw new Error("You can only add products from your assigned supplier to your cart.");
      }
    }
    const cart = await getOrCreateCart(restaurant.id);
    const existing = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: parsed.data.productId,
      },
    });

    if (existing) {
      const nextQuantity = existing.quantity + parsed.data.quantity;
      await ensureAvailableInventory(prisma, [{ productId: parsed.data.productId, quantity: nextQuantity }]);

      const updated = await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQuantity },
      });
      res.json(updated);
      return;
    }

    const item = await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: parsed.data.productId,
        quantity: parsed.data.quantity,
      },
    });

    res.status(201).json(item);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to add cart item." });
  }
};

export const updateCartItem = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = itemParamSchema.safeParse(req.params);
  const parsed = updateItemSchema.safeParse(req.body);

  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid cart item payload." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const cart = await prisma.cart.findUnique({
      where: { restaurantId: restaurant.id },
    });

    if (!cart) {
      res.status(404).json({ error: "Cart not found." });
      return;
    }

    const existing = await prisma.cartItem.findFirst({
      where: {
        id: params.data.itemId,
        cartId: cart.id,
      },
    });

    if (!existing) {
      res.status(404).json({ error: "Cart item not found." });
      return;
    }

    await ensureAvailableInventory(prisma, [{ productId: existing.productId, quantity: parsed.data.quantity }]);

    const item = await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: parsed.data.quantity },
    });

    res.json(item);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to update cart item." });
  }
};

export const removeCartItem = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = itemParamSchema.safeParse(req.params);

  if (!params.success) {
    res.status(400).json({ error: "Invalid cart item id." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const cart = await prisma.cart.findUnique({
      where: { restaurantId: restaurant.id },
    });

    if (!cart) {
      res.status(404).json({ error: "Cart not found." });
      return;
    }

    await prisma.cartItem.deleteMany({
      where: {
        id: params.data.itemId,
        cartId: cart.id,
      },
    });

    res.json({ message: "Cart item removed." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to remove cart item." });
  }
};

export const clearCart = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const cart = await prisma.cart.findUnique({
      where: { restaurantId: restaurant.id },
    });

    if (!cart) {
      res.json({ message: "Cart is already empty." });
      return;
    }

    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    res.json({ message: "Cart cleared." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to clear cart." });
  }
};
