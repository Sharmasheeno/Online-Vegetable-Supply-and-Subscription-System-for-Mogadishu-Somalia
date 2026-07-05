import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

/**
 * GET /api/v1/stats/public
 * Returns aggregate platform statistics for the public landing page.
 * No authentication required.
 */
router.get("/public", async (_req: Request, res: Response) => {
  try {
    const [activeSuppliers, partnerRestaurants, ordersProcessed, activeSubscriptions] =
      await Promise.all([
        // Active suppliers = users with SUPPLIER role who are verified
        prisma.supplierProfile.count(),

        // Partner restaurants = all restaurant profiles
        prisma.restaurantProfile.count(),

        // Orders processed = all orders ever placed
        prisma.order.count(),

        // Active subscriptions = subscriptions that are NOT paused
        prisma.subscription.count({
          where: { isPaused: false },
        }),
      ]);

    res.json({
      activeSuppliers,
      partnerRestaurants,
      ordersProcessed,
      activeSubscriptions,
    });
  } catch (error) {
    console.error("[stats/public]", error);
    res.status(500).json({ error: "Failed to load platform statistics." });
  }
});

export default router;
