import { DeliveryStatus, OrderStatus } from "@prisma/client";
import { Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { getDeliveryProfileByUserId } from "../utils/domain";
import { emitRealtimeEvent } from "../utils/realtime";
import { createNotification } from "../utils/notifications";

const orderParamSchema = z.object({
  orderId: z.string().uuid(),
});

const assignSchema = z.object({
  orderId: z.string().uuid(),
  agentId: z.string().uuid(),
  notes: z.string().trim().optional(),
});

const statusSchema = z.object({
  status: z.nativeEnum(DeliveryStatus),
  notes: z.string().trim().optional(),
  failureReason: z.string().trim().optional(),
  proofImageUrl: z.string().trim().url().optional().or(z.literal("")),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const getDispatchQueue = async (_req: AuthRequest, res: Response) => {
  const deliveries = await prisma.delivery.findMany({
    where: {
      status: DeliveryStatus.NOT_ASSIGNED,
      order: {
        status: OrderStatus.PAID,
      },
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
    orderBy: {
      order: {
        createdAt: "asc",
      },
    },
  });

  res.json(deliveries);
};

export const listDeliveryAgents = async (_req: AuthRequest, res: Response) => {
  const agents = await prisma.deliveryAgentProfile.findMany({
    include: {
      user: true,
      deliveries: {
        where: {
          status: {
            in: [DeliveryStatus.ASSIGNED, DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT],
          },
        },
      },
    },
    orderBy: {
      user: {
        createdAt: "desc",
      },
    },
  });

  res.json(
    agents.map((agent) => ({
      id: agent.id,
      userId: agent.userId,
      phone: agent.user.phone,
      email: agent.user.email,
      vehicleType: agent.vehicleType,
      licensePlate: agent.licensePlate,
      isAvailable: agent.isAvailable,
      activeDeliveries: agent.deliveries.length,
    })),
  );
};

export const assignDelivery = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = assignSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid assign payload." });
    return;
  }

  try {
    const delivery = await prisma.$transaction(async (tx) => {
      const agentProfile = await tx.deliveryAgentProfile.findFirst({
        where: {
          OR: [{ id: parsed.data.agentId }, { userId: parsed.data.agentId }],
        },
      });

      if (!agentProfile) {
        throw new Error("Delivery agent profile not found.");
      }

      const updated = await tx.delivery.update({
        where: { orderId: parsed.data.orderId },
        data: {
          agentId: agentProfile.id,
          status: DeliveryStatus.ASSIGNED,
          notes: parsed.data.notes,
          assignedAt: new Date(),
          events: {
            create: {
              status: DeliveryStatus.ASSIGNED,
            },
          },
        },
        include: {
          order: {
            include: {
              restaurant: true,
            },
          },
          agent: {
            include: {
              user: true,
            },
          },
          events: true,
        },
      });

      await tx.order.update({
        where: { id: parsed.data.orderId },
        data: {
          status: OrderStatus.ASSIGNED,
        },
      });

      return updated;
    });

    emitRealtimeEvent("delivery.assigned", {
      orderId: parsed.data.orderId,
      agentId: delivery.agentId,
      status: DeliveryStatus.ASSIGNED,
    });

    if (delivery.order?.restaurant?.userId) {
      void createNotification(
        delivery.order.restaurant.userId,
        "Delivery Assigned",
        `Your order ${delivery.order.referenceCode} has been assigned to delivery agent ${delivery.agent?.user?.phone ?? 'assigned agent'}.`
      );
    }
    if (delivery.agent?.userId) {
      void createNotification(
        delivery.agent.userId,
        "New Delivery Assigned",
        `You have been assigned to deliver order ${delivery.order.referenceCode}.`
      );
    }

    res.json(delivery);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to assign delivery." });
  }
};

export const listMyDeliveries = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await getDeliveryProfileByUserId(req.user!.id);
    const deliveries = await prisma.delivery.findMany({
      where: {
        agentId: profile.id,
      },
      include: {
        order: {
          include: {
            restaurant: {
              include: {
                user: true,
              },
            },
            items: {
              include: {
                product: true,
              },
            },
          },
        },
        events: true,
      },
      orderBy: { assignedAt: "desc" },
    });

    res.json(deliveries);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to load deliveries." });
  }
};

export const updateDeliveryStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  const params = orderParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid order id." });
    return;
  }

  const parsed = statusSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid delivery status payload." });
    return;
  }

  try {
    const profile = await getDeliveryProfileByUserId(req.user!.id);
    const delivery = await prisma.$transaction(async (tx) => {
      const existing = await tx.delivery.findFirst({
        where: {
          orderId: params.data.orderId,
          agentId: profile.id,
        },
      });

      if (!existing) {
        throw new Error("Assigned delivery not found.");
      }

      const updated = await tx.delivery.update({
        where: { orderId: params.data.orderId },
        data: {
          status: parsed.data.status,
          notes: parsed.data.notes ?? existing.notes,
          failureReason: parsed.data.failureReason ?? null,
          proofImageUrl: parsed.data.proofImageUrl || existing.proofImageUrl,
          ...(parsed.data.status === DeliveryStatus.PICKED_UP ? { pickedUpAt: new Date() } : {}),
          ...(parsed.data.status === DeliveryStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
          events: {
            create: {
              status: parsed.data.status,
              latitude: parsed.data.latitude,
              longitude: parsed.data.longitude,
            },
          },
        },
        include: {
          events: true,
          order: {
            include: {
              restaurant: true,
            },
          },
        },
      });

      let orderStatus = updated.order.status;
      if (parsed.data.status === DeliveryStatus.IN_TRANSIT || parsed.data.status === DeliveryStatus.PICKED_UP) {
        orderStatus = OrderStatus.OUT_FOR_DELIVERY;
      }
      if (parsed.data.status === DeliveryStatus.DELIVERED) {
        orderStatus = OrderStatus.DELIVERED;
      }
      if (parsed.data.status === DeliveryStatus.FAILED) {
        orderStatus = OrderStatus.FAILED;
      }

      await tx.order.update({
        where: { id: updated.orderId },
        data: { status: orderStatus },
      });

      return { ...updated, orderStatus };
    });

    emitRealtimeEvent("delivery.updated", {
      orderId: params.data.orderId,
      status: parsed.data.status,
    });

    if (delivery.order?.restaurant?.userId) {
      let title = "Delivery Update";
      let msg = `Your order ${delivery.order.referenceCode} delivery status is now ${parsed.data.status}.`;
      if (parsed.data.status === DeliveryStatus.PICKED_UP || parsed.data.status === DeliveryStatus.IN_TRANSIT) {
        title = "Order Out for Delivery";
        msg = `Your order ${delivery.order.referenceCode} is now out for delivery.`;
      } else if (parsed.data.status === DeliveryStatus.DELIVERED) {
        title = "Order Delivered";
        msg = `Your order ${delivery.order.referenceCode} has been successfully delivered.`;
      } else if (parsed.data.status === DeliveryStatus.FAILED) {
        title = "Delivery Failed";
        msg = `Delivery failed for order ${delivery.order.referenceCode}. Reason: ${parsed.data.failureReason ?? 'Unknown'}.`;
      }
      void createNotification(delivery.order.restaurant.userId, title, msg);
    }

    res.json(delivery);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to update delivery status." });
  }
};
