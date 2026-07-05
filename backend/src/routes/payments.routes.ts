import { Router } from "express";
import { listPayments, paymentWebhook, requestPayment } from "../controllers/payments.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.post("/request", requireAuth, requestPayment);
router.get("/", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), listPayments);
router.post("/webhooks/:gateway", paymentWebhook);

// Returns the human-readable merchant name shown in EVC Plus SMS confirmations.
router.get("/merchant-info", requireAuth, (_req, res) => {
  res.json({
    evcMerchantName: process.env.EVC_PLUS_MERCHANT_NAME ?? "FreshSupply",
    evcMerchantUid: process.env.EVC_PLUS_MERCHANT_UID ?? "",
  });
});

export default router;
