import { Router } from "express";
import {
  listInvoices,
  platformRevenueReport,
  supplierSubscriberHealth,
  restaurantSpendReport,
  systemStatusReport,
  supplierDemandReport,
} from "../controllers/reports.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);
router.get("/restaurant/spend", requireRole(["RESTAURANT"]), restaurantSpendReport);
router.get("/supplier/demand", requireRole(["SUPPLIER"]), supplierDemandReport);
router.get("/supplier/subscribers", requireRole(["SUPPLIER"]), supplierSubscriberHealth);
router.get("/platform/revenue", requireRole(["ADMIN"]), platformRevenueReport);
router.get("/system/status", requireRole(["ADMIN"]), systemStatusReport);
router.get("/invoices/me", requireRole(["RESTAURANT"]), listInvoices);

export default router;
