import { Router } from "express";
import { createOrder, listMyOrders, listOperationalOrders } from "../controllers/orders.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);
router.post("/", requireRole(["RESTAURANT"]), createOrder);
router.get("/me", requireRole(["RESTAURANT"]), listMyOrders);
router.get("/operations", requireRole(["ADMIN", "SUPPLIER"]), listOperationalOrders);

export default router;
