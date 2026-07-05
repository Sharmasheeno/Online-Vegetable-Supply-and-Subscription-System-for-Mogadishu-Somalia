import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { getSupplierProfileByUserId } from "../utils/domain";
import { emitRealtimeEvent } from "../utils/realtime";

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const categorySchema = z.object({
  name: z.string().trim().min(2),
  description: z.string().trim().optional(),
});

const productBaseSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().trim().min(2),
  description: z.string().trim().optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  price: z.number().positive(),
  unit: z.string().trim().min(1),
  stock: z.number().int().min(0),
  moq: z.number().int().min(1).default(1),
  isActive: z.boolean().optional(),
});

const productCreateSchema = productBaseSchema.extend({
  supplierId: z.string().uuid().optional(),
});

const productUpdateSchema = productBaseSchema.partial();

export const listCategories = async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
  });

  res.json(categories);
};

export const createCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = categorySchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid category payload." });
    return;
  }

  try {
    const category = await prisma.category.upsert({
      where: { name: parsed.data.name },
      update: {
        description: parsed.data.description,
      },
      create: parsed.data,
    });

    emitRealtimeEvent("category.updated", { categoryId: category.id, name: category.name });
    res.status(201).json(category);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save category." });
  }
};

export const listProducts = async (req: AuthRequest, res: Response) => {
  const query = z
    .object({
      categoryId: z.string().uuid().optional(),
      supplierId: z.string().uuid().optional(),
      q: z.string().trim().optional(),
      activeOnly: z.enum(["true", "false"]).optional(),
      inStock: z.enum(["true", "false"]).optional(),
    })
    .safeParse(req.query);

  if (!query.success) {
    res.status(400).json({ error: "Invalid product filters." });
    return;
  }

  let { categoryId, supplierId, q, activeOnly, inStock } = query.data;

  if (req.user?.role === "RESTAURANT") {
    const restaurant = await prisma.restaurantProfile.findUnique({
      where: { userId: req.user.id },
      select: { assignedSupplierId: true },
    });
    if (restaurant?.assignedSupplierId) {
      supplierId = restaurant.assignedSupplierId;
    }
  }

  const products = await prisma.product.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(supplierId ? { supplierId } : {}),
      ...(activeOnly === "true" ? { isActive: true } : {}),
      ...(inStock === "true" ? { stock: { gt: 0 } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      category: true,
      supplier: {
        select: {
          id: true,
          businessName: true,
          warehouseLocation: true,
          user: {
            select: { phone: true },
          },
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  res.json(products);
};

export const getProductById = async (req: Request, res: Response) => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  const product = await prisma.product.findUnique({
    where: { id: params.data.id },
    include: {
      category: true,
      supplier: {
        select: {
          id: true,
          businessName: true,
          warehouseLocation: true,
        },
      },
    },
  });

  if (!product) {
    res.status(404).json({ error: "Product not found." });
    return;
  }

  res.json(product);
};

export const createProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = productCreateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid product payload." });
    return;
  }

  try {
    const supplierProfile =
      req.user?.role === "SUPPLIER"
        ? await getSupplierProfileByUserId(req.user.id)
        : null;

    if (!supplierProfile && !parsed.data.supplierId) {
      res.status(400).json({ error: "supplierId is required when an admin creates a product." });
      return;
    }

    const product = await prisma.product.create({
      data: {
        ...parsed.data,
        imageUrl: parsed.data.imageUrl || null,
        supplierId: supplierProfile?.id ?? parsed.data.supplierId!,
      },
      include: {
        category: true,
        supplier: true,
      },
    });

    emitRealtimeEvent("product.created", { productId: product.id, name: product.name });
    res.status(201).json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to create product." });
  }
};

export const updateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  const parsed = productUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid product payload." });
    return;
  }

  try {
    const existing = await prisma.product.findUnique({
      where: { id: params.data.id },
      include: { supplier: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    if (req.user?.role === "SUPPLIER" && existing.supplier.userId !== req.user.id) {
      res.status(403).json({ error: "You can only update your own products." });
      return;
    }

    const product = await prisma.product.update({
      where: { id: params.data.id },
      data: {
        ...parsed.data,
        ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl || null } : {}),
      },
      include: {
        category: true,
        supplier: true,
      },
    });

    emitRealtimeEvent("product.updated", { productId: product.id, name: product.name });
    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update product." });
  }
};

export const deleteProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const existing = await prisma.product.findUnique({
      where: { id: params.data.id },
      include: { supplier: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    if (req.user?.role === "SUPPLIER" && existing.supplier.userId !== req.user.id) {
      res.status(403).json({ error: "You can only deactivate your own products." });
      return;
    }

    const product = await prisma.product.update({
      where: { id: params.data.id },
      data: { isActive: false },
    });

    emitRealtimeEvent("product.deleted", { productId: product.id, name: product.name });
    res.json({ message: "Product deactivated successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to deactivate product." });
  }
};

export const hardDeleteProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const existing = await prisma.product.findUnique({
      where: { id: params.data.id },
      include: { supplier: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    if (req.user?.role === "SUPPLIER" && existing.supplier.userId !== req.user.id) {
      res.status(403).json({ error: "You can only delete your own products." });
      return;
    }

    await prisma.product.delete({
      where: { id: params.data.id },
    });

    emitRealtimeEvent("product.deleted", { productId: params.data.id, name: existing.name });
    res.json({ message: "Product permanently deleted successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete product. It may be linked to existing orders." });
  }
};
