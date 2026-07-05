import { Router } from "express";
import { streamRealtimeEvents } from "../controllers/realtime.controller";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/stream", requireAuth, streamRealtimeEvents);

export default router;
