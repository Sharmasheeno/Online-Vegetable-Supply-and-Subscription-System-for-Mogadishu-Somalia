import { DeliveryStatus, Frequency, Gateway, OrderStatus, PaymentStatus, Prisma, SubscriptionItem } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { emitRealtimeEvent } from "./realtime";
import { createNotification } from "./notifications";

export const getRestaurantProfileByUserId = async (userId: string) => {
  const profile = await prisma.restaurantProfile.findUnique({ where: { userId } });

  if (!profile) {
    throw new Error("Restaurant profile not found for this account.");
  }

  return profile;
};

export const getSupplierProfileByUserId = async (userId: string) => {
  const profile = await prisma.supplierProfile.findUnique({ where: { userId } });

  if (!profile) {
    throw new Error("Supplier profile not found for this account.");
  }

  return profile;
};

export const getDeliveryProfileByUserId = async (userId: string) => {
  const profile = await prisma.deliveryAgentProfile.findUnique({ where: { userId } });

  if (!profile) {
    throw new Error("Delivery agent profile not found for this account.");
  }

  return profile;
};

export const generateReferenceCode = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

export const computeNextRun = (frequency: Frequency, fromDate: Date) => {
  const next = new Date(fromDate);

  if (frequency === Frequency.DAILY) {
    next.setDate(next.getDate() + 1);
  } else if (frequency === Frequency.WEEKLY) {
    next.setDate(next.getDate() + 7);
  } else {
    next.setDate(next.getDate() + 14);
  }

  return next;
};

export const recalculateReservedStock = async (
  tx: Prisma.TransactionClient,
  productIds: string[],
) => {
  const uniqueIds = [...new Set(productIds)];

  await Promise.all(
    uniqueIds.map(async (productId) => {
      const aggregate = await tx.subscriptionItem.aggregate({
        where: {
          productId,
          subscription: {
            isPaused: false,
          },
        },
        _sum: {
          quantity: true,
        },
      });

      await tx.product.update({
        where: { id: productId },
        data: {
          reservedStock: aggregate._sum.quantity ?? 0,
        },
      });
    }),
  );
};

export const ensureAvailableInventory = async (
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string; quantity: number }>,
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

    const available = product.stock - product.reservedStock;
    if (available < item.quantity) {
      throw new Error(`Insufficient available stock for ${product.name}.`);
    }
  }

  return productMap;
};

export const createInvoiceForPayment = async (
  tx: Prisma.TransactionClient,
  input: {
    paymentId: string;
    restaurantId: string;
  },
) => {
  return tx.invoice.create({
    data: {
      paymentId: input.paymentId,
      restaurantId: input.restaurantId,
      invoiceNumber: generateReferenceCode("INV"),
    },
  });
};

export const syncOrderAfterPayment = async (
  tx: Prisma.TransactionClient,
  paymentId: string,
  status: PaymentStatus,
  gatewayRef?: string,
) => {
  const payment = await tx.payment.update({
    where: { id: paymentId },
    data: {
      status,
      gatewayRef: gatewayRef ?? undefined,
    },
    include: {
      order: {
        include: {
          restaurant: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      },
    },
  });

  if (status === PaymentStatus.SUCCESS) {
    await tx.order.update({
      where: { id: payment.orderId },
      data: {
        status: OrderStatus.PAID,
      },
    });

    for (const item of payment.order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: {
          stock: {
            decrement: item.quantity,
          },
        },
      });
    }

    await createInvoiceForPayment(tx, {
      paymentId: payment.id,
      restaurantId: payment.order.restaurantId,
    });

    await tx.delivery.upsert({
      where: { orderId: payment.orderId },
      update: {
        status: DeliveryStatus.NOT_ASSIGNED,
      },
      create: {
        orderId: payment.orderId,
        status: DeliveryStatus.NOT_ASSIGNED,
      },
    });

    emitRealtimeEvent("payment.updated", {
      paymentId: payment.id,
      orderId: payment.orderId,
      status,
    });
    emitRealtimeEvent("order.updated", {
      orderId: payment.orderId,
      status: OrderStatus.PAID,
    });
    if (payment.order?.restaurant?.userId) {
      void createNotification(
        payment.order.restaurant.userId,
        "Payment Successful",
        `Payment of $${payment.amount.toFixed(2)} for order ${payment.order.referenceCode} was successful. Your order is now confirmed.`
      );
    }
  }

  if (status === PaymentStatus.FAILED || status === PaymentStatus.CANCELLED) {
    await tx.order.update({
      where: { id: payment.orderId },
      data: {
        status: OrderStatus.FAILED,
      },
    });

    emitRealtimeEvent("payment.updated", {
      paymentId: payment.id,
      orderId: payment.orderId,
      status,
    });
    emitRealtimeEvent("order.updated", {
      orderId: payment.orderId,
      status: OrderStatus.FAILED,
    });
    if (payment.order?.restaurant?.userId) {
      void createNotification(
        payment.order.restaurant.userId,
        "Payment Failed/Cancelled",
        `Payment of $${payment.amount.toFixed(2)} for order ${payment.order.referenceCode} failed or was cancelled.`
      );
    }
  }

  return payment;
};

export const toCsv = (headers: string[], rows: Array<Array<string | number | null>>) => {
  const escape = (value: string | number | null) => {
    const normalized = value === null ? "" : String(value);
    if (normalized.includes(",") || normalized.includes('"') || normalized.includes("\n")) {
      return `"${normalized.replace(/"/g, '""')}"`;
    }
    return normalized;
  };

  return [headers, ...rows].map((row) => row.map(escape).join(",")).join("\n");
};

export const normalizeSubscriptionItems = (
  items: Array<{ productId: string; quantity: number; priceAtTime?: number }>,
) =>
  items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    priceAtTime: item.priceAtTime ?? 0,
  }));

export const extractProductIdsFromSubscriptionItems = (
  items: SubscriptionItem[] | Array<{ productId: string }>,
) => items.map((item) => item.productId);

export const gatewayEnvMap: Record<Gateway, string[]> = {
  EVC_PLUS: ["EVC_PLUS_BASE_URL", "EVC_PLUS_API_KEY", "EVC_PLUS_MERCHANT_UID", "EVC_PLUS_API_USER_ID"],
  EDAHAB: ["EDAHAB_BASE_URL", "EDAHAB_API_KEY", "EDAHAB_MERCHANT_ID", "EDAHAB_CALLBACK_URL"],
};

export const isGatewayConfigured = (gateway: Gateway) =>
  gatewayEnvMap[gateway].every((key) => Boolean(process.env[key]?.trim()));
