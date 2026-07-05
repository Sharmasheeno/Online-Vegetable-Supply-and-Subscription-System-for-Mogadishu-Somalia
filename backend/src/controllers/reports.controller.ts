import { Gateway, PaymentStatus } from "@prisma/client";
import { Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { getRestaurantProfileByUserId, getSupplierProfileByUserId, toCsv } from "../utils/domain";

const monthSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  format: z.enum(["json", "csv"]).optional(),
});

const resolveMonthBounds = (month?: string) => {
  const start = month ? new Date(`${month}-01T00:00:00.000Z`) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { start, end };
};

const maybeSendCsv = (
  res: Response,
  format: "json" | "csv" | undefined,
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null>>,
  payload: unknown,
) => {
  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(toCsv(headers, rows));
    return;
  }

  res.json(payload);
};

export const restaurantSpendReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = monthSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid report query." });
    return;
  }

  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const { start, end } = resolveMonthBounds(parsed.data.month);

    const payments = await prisma.payment.findMany({
      where: {
        status: PaymentStatus.SUCCESS,
        order: {
          restaurantId: restaurant.id,
          createdAt: {
            gte: start,
            lt: end,
          },
        },
      },
      include: {
        order: true,
      },
      orderBy: { createdAt: "asc" },
    });

    const total = payments.reduce((sum, payment) => sum + payment.amount, 0);

    maybeSendCsv(
      res,
      parsed.data.format,
      "restaurant-spend.csv",
      ["Payment ID", "Order Reference", "Amount", "Gateway", "Created At"],
      payments.map((payment) => [
        payment.id,
        payment.order.referenceCode,
        payment.amount,
        payment.gateway,
        payment.createdAt.toISOString(),
      ]),
      {
        month: parsed.data.month ?? start.toISOString().slice(0, 7),
        totalAmount: total,
        payments,
      },
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate report." });
  }
};

export const supplierDemandReport = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = monthSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid report query." });
    return;
  }

  try {
    const supplier = await getSupplierProfileByUserId(req.user!.id);

    const items = await prisma.subscriptionItem.findMany({
      where: {
        subscription: {
          isPaused: false,
          restaurant: {
            assignedSupplierId: supplier.id,
          }
        },
      },
      include: {
        product: true,
        subscription: {
          include: {
            restaurant: true,
          },
        },
      },
    });

    const grouped = items.reduce<Record<string, { productName: string; totalQuantity: number; restaurants: Set<string> }>>(
      (accumulator, item) => {
        const existing = accumulator[item.productId] ?? {
          productName: item.product.name,
          totalQuantity: 0,
          restaurants: new Set<string>(),
        };

        existing.totalQuantity += item.quantity;
        existing.restaurants.add(item.subscription.restaurant.businessName);
        accumulator[item.productId] = existing;
        return accumulator;
      },
      {},
    );

    const rows = Object.entries(grouped).map(([productId, value]) => ({
      productId,
      productName: value.productName,
      totalQuantity: value.totalQuantity,
      restaurantCount: value.restaurants.size,
    }));

    maybeSendCsv(
      res,
      parsed.data.format,
      "supplier-demand.csv",
      ["Product ID", "Product Name", "Reserved Quantity", "Restaurant Count"],
      rows.map((row) => [row.productId, row.productName, row.totalQuantity, row.restaurantCount]),
      rows,
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to generate supplier demand report." });
  }
};

export const platformRevenueReport = async (_req: AuthRequest, res: Response) => {
  const payments = await prisma.payment.findMany({
    where: {
      status: PaymentStatus.SUCCESS,
    },
    include: {
      order: {
        include: {
          restaurant: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const byGateway = Object.values(Gateway).map((gateway) => ({
    gateway,
    total: payments
      .filter((payment) => payment.gateway === gateway)
      .reduce((sum, payment) => sum + payment.amount, 0),
  }));

  res.json({
    totalRevenue,
    paymentCount: payments.length,
    byGateway,
    payments,
  });
};

export const supplierSubscriberHealth = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const supplier = await getSupplierProfileByUserId(req.user!.id);
    const subscriptions = await prisma.subscription.findMany({
      where: {
        restaurant: {
          assignedSupplierId: supplier.id,
        }
      },
      include: {
        restaurant: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const orders = await prisma.order.findMany({
      where: {
        restaurant: {
          assignedSupplierId: supplier.id,
        }
      },
      include: {
        restaurant: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    const frequencyToMonthlyRuns = {
      DAILY: 30,
      WEEKLY: 4,
      BI_WEEKLY: 2,
    } as const;

    const grouped = subscriptions.reduce<Record<string, {
      restaurantId: string;
      restaurantName: string;
      nextDelivery: Date | null;
      monthlyValue: number;
      activeCount: number;
      pausedCount: number;
    }>>((accumulator, subscription) => {
      const supplierItems = subscription.items.filter((item) => item.product.supplierId === supplier.id);
      const deliveryValue = supplierItems.reduce((sum, item) => sum + item.quantity * item.priceAtTime, 0);
      const monthlyValue = deliveryValue * frequencyToMonthlyRuns[subscription.frequency];
      const current = accumulator[subscription.restaurantId] ?? {
        restaurantId: subscription.restaurantId,
        restaurantName: subscription.restaurant.businessName,
        nextDelivery: subscription.nextRun,
        monthlyValue: 0,
        activeCount: 0,
        pausedCount: 0,
      };

      current.monthlyValue += monthlyValue;
      current.nextDelivery =
        !current.nextDelivery || subscription.nextRun < current.nextDelivery ? subscription.nextRun : current.nextDelivery;
      if (subscription.isPaused) {
        current.pausedCount += 1;
      } else {
        current.activeCount += 1;
      }

      accumulator[subscription.restaurantId] = current;
      return accumulator;
    }, {});

    const health = Object.values(grouped).map((entry) => {
      const relatedOrders = orders.filter((order) => order.restaurantId === entry.restaurantId);
      const deliveredCount = relatedOrders.filter((order) => order.status === "DELIVERED").length;
      const failedCount = relatedOrders.filter((order) => order.status === "FAILED").length;
      const fillRate = relatedOrders.length
        ? Math.round((deliveredCount / relatedOrders.length) * 100)
        : entry.activeCount > 0
          ? 100
          : 0;
      const risk =
        entry.pausedCount > entry.activeCount || fillRate < 85
          ? "High"
          : fillRate < 95
            ? "Medium"
            : "Low";

      return {
        restaurantId: entry.restaurantId,
        restaurantName: entry.restaurantName,
        nextDelivery: entry.nextDelivery,
        monthlyValue: Number(entry.monthlyValue.toFixed(2)),
        fillRate,
        failedCount,
        activeSubscriptions: entry.activeCount,
        pausedSubscriptions: entry.pausedCount,
        risk,
      };
    });

    res.json(health);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to load subscriber health." });
  }
};

export const systemStatusReport = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [users, products, categories, subscriptions, payments] = await Promise.all([
      prisma.user.count(),
      prisma.product.count(),
      prisma.category.count(),
      prisma.subscription.count(),
      prisma.payment.count(),
    ]);

    res.json({
      users,
      products,
      categories,
      subscriptions,
      payments,
      gateways: Object.values(Gateway).map((gateway) => ({
        gateway,
        configured: gateway === Gateway.EVC_PLUS
          ? ["EVC_PLUS_BASE_URL", "EVC_PLUS_API_KEY", "EVC_PLUS_MERCHANT_UID", "EVC_PLUS_CALLBACK_URL"].every((key) => Boolean(process.env[key]?.trim()))
          : ["EDAHAB_BASE_URL", "EDAHAB_API_KEY", "EDAHAB_MERCHANT_ID", "EDAHAB_CALLBACK_URL"].every((key) => Boolean(process.env[key]?.trim())),
      })),
      otpPreviewEnabled: process.env.ALLOW_OTP_PREVIEW === "true" || process.env.NODE_ENV !== "production",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load system status." });
  }
};

export const listInvoices = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const restaurant = await getRestaurantProfileByUserId(req.user!.id);
    const invoices = await prisma.invoice.findMany({
      where: {
        restaurantId: restaurant.id,
      },
      include: {
        payment: {
          include: {
            order: true,
          },
        },
      },
      orderBy: { issuedAt: "desc" },
    });

    res.json(invoices);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to load invoices." });
  }
};
