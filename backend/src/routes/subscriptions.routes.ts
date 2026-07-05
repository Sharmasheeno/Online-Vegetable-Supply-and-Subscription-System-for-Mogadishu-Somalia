import { Router } from "express";
import {
  createSubscription,
  listMySubscriptions,
  pauseSubscription,
  resumeSubscription,
  updateSubscription,
} from "../controllers/subscriptions.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth, requireRole(["RESTAURANT"]));
router.get("/me", listMySubscriptions);
router.post("/", createSubscription);
router.put("/:id", updateSubscription);
router.post("/:id/pause", pauseSubscription);
router.post("/:id/resume", resumeSubscription);

export default router;
