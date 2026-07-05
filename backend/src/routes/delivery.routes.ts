import { Router } from "express";
import {
  assignDelivery,
  getDispatchQueue,
  listDeliveryAgents,
  listMyDeliveries,
  updateDeliveryStatus,
} from "../controllers/delivery.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);
router.get("/queue", requireRole(["ADMIN", "SUPPLIER"]), getDispatchQueue);
router.get("/agents", requireRole(["ADMIN", "SUPPLIER"]), listDeliveryAgents);
router.post("/assign", requireRole(["ADMIN", "SUPPLIER"]), assignDelivery);
router.get("/me", requireRole(["DELIVERY_AGENT"]), listMyDeliveries);
router.post("/:orderId/status", requireRole(["DELIVERY_AGENT"]), updateDeliveryStatus);

export default router;
