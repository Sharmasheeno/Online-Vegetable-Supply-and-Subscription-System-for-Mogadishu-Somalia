import { Gateway, PaymentStatus } from "@prisma/client";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest } from "../middlewares/auth";
import { isGatewayConfigured, syncOrderAfterPayment } from "../utils/domain";

const requestSchema = z.object({
  paymentId: z.string().uuid(),
  phoneOverride: z.string().trim().optional(),
});

const webhookSchema = z.object({
  paymentId: z.string().uuid(),
  gatewayRef: z.string().trim().optional(),
  status: z.enum(["SUCCESS", "FAILED", "CANCELLED"]),
});

function toEvcPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("252")) return digits;
  if (digits.startsWith("0")) return "252" + digits.slice(1);
  return "252" + digits;
}

export const requestPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payment request." });
    return;
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { id: parsed.data.paymentId },
      include: { order: true },
    });

    if (!payment) {
      res.status(404).json({ error: "Payment not found." });
      return;
    }

    const gateway = payment.gateway as Gateway;

    if (!isGatewayConfigured(gateway)) {
      res.status(503).json({
        error: `${gateway} is not configured yet. Add the real gateway credentials to backend environment variables.`,
      });
      return;
    }

    if (gateway === "EVC_PLUS") {
      const rawPhone = parsed.data.phoneOverride?.trim() || payment.phoneUsed;
      const accountNo = toEvcPhone(rawPhone);
      const requestId = `${Date.now()}-${payment.id.slice(0, 8)}`;

      const evcPayload = {
        schemaVersion: "1.0",
        requestId,
        timestamp: new Date().toISOString(),
        channelName: "WEB",
        serviceName: "API_PURCHASE",
        serviceParams: {
          merchantUid: process.env.EVC_PLUS_MERCHANT_UID!,
          apiUserId: process.env.EVC_PLUS_API_USER_ID!,
          apiKey: process.env.EVC_PLUS_API_KEY!,
          paymentMethod: "mwallet_account",
          payerInfo: { accountNo },
          transactionInfo: {
            referenceId: payment.id.slice(0, 16),
            invoiceId: payment.order.referenceCode,
            amount: payment.amount,
            currency: "USD",
            description: `FreshSupply order ${payment.order.referenceCode}`,
          },
        },
      };

      let evcData: { responseCode?: string; responseMsg?: string; params?: { issuerTransactionId?: string; state?: string } };

      try {
        const evcRes = await fetch(process.env.EVC_PLUS_BASE_URL!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(evcPayload),
        });
        evcData = (await evcRes.json()) as typeof evcData;
      } catch (fetchErr) {
        console.error("EVC_PLUS fetch error:", fetchErr);
        res.status(502).json({ error: "Could not reach EVC Plus gateway. Check your network." });
        return;
      }

      const approved =
        evcData.responseCode === "2001" || evcData.params?.state === "APPROVED";

      const gatewayRef = evcData.params?.issuerTransactionId ?? requestId;
      const paymentStatus = approved ? PaymentStatus.SUCCESS : PaymentStatus.FAILED;

      const result = await prisma.$transaction((tx) =>
        syncOrderAfterPayment(tx, payment.id, paymentStatus, gatewayRef),
      );

      if (approved) {
        res.json({
          success: true,
          message: "Payment approved. Your order is confirmed.",
          paymentId: result.id,
          status: result.status,
          gatewayRef,
        });
      } else {
        res.status(402).json({
          success: false,
          error: `Payment declined: ${evcData.responseMsg ?? "check your EVC Plus wallet balance and try again."}`,
          paymentId: result.id,
          status: result.status,
        });
      }
      return;
    }

    res.json({
      message: `Payment request prepared for ${gateway}. Wire the provider-specific request flow with the issued credentials.`,
      paymentId: payment.id,
      gateway,
      configured: true,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to process payment request." });
  }
};

export const paymentWebhook = async (req: Request, res: Response): Promise<void> => {
  const parsed = webhookSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payment webhook payload." });
    return;
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { id: parsed.data.paymentId },
    });

    if (!payment) {
      res.status(404).json({ error: "Payment not found." });
      return;
    }

    if (payment.gateway !== req.params.gateway) {
      res.status(400).json({ error: "Gateway mismatch for payment." });
      return;
    }

    const result = await prisma.$transaction((tx) =>
      syncOrderAfterPayment(tx, payment.id, parsed.data.status as PaymentStatus, parsed.data.gatewayRef),
    );

    res.json({
      message: "Payment callback processed successfully.",
      paymentId: result.id,
      status: result.status,
    });
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to process callback." });
  }
};

export const listPayments = async (_req: AuthRequest, res: Response) => {
  const payments = await prisma.payment.findMany({
    include: {
      order: {
        include: {
          restaurant: true,
        },
      },
      invoice: true,
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(payments);
};
