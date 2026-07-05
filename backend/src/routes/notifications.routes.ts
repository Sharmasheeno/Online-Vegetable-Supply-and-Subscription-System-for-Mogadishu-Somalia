import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middlewares/auth";
import { AuthRequest } from "../middlewares/auth";
import { Response } from "express";

const router = Router();
router.use(requireAuth);

/** GET /notifications/me — list current user's notifications (latest 50) */
router.get("/me", async (req: AuthRequest, res: Response) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    res.json(notifications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load notifications." });
  }
});

/** PATCH /notifications/:id/read — mark one as read */
router.patch("/:id/read", async (req: AuthRequest, res: Response) => {
  try {
    const notification = await prisma.notification.findUnique({
      where: { id: req.params.id as string },
    });
    if (!notification || notification.userId !== req.user!.id) {
      res.status(404).json({ error: "Notification not found." });
      return;
    }
    const updated = await prisma.notification.update({
      where: { id: req.params.id as string },
      data: { isRead: true },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to mark notification as read." });
  }
});

/** PATCH /notifications/read-all — mark all of current user's notifications as read */
router.patch("/read-all", async (req: AuthRequest, res: Response) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ message: "All notifications marked as read." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to mark all notifications as read." });
  }
});

export default router;
