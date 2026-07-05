import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import { prisma } from "./lib/prisma";
import authRoutes from "./routes/auth.routes";
import cartRoutes from "./routes/cart.routes";
import deliveryRoutes from "./routes/delivery.routes";
import ordersRoutes from "./routes/orders.routes";
import paymentsRoutes from "./routes/payments.routes";
import productsRoutes from "./routes/products.routes";
import realtimeRoutes from "./routes/realtime.routes";
import reportsRoutes from "./routes/reports.routes";
import statsRoutes from "./routes/stats.routes";
import subscriptionsRoutes from "./routes/subscriptions.routes";
import notificationsRoutes from "./routes/notifications.routes";
import { errorHandler } from "./middlewares/errorHandler";

process.on("uncaughtException", (err) => {
  console.error("\n[CRASH] Uncaught exception:", err.message);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  console.error("\n[CRASH] Unhandled promise rejection:", reason);
  process.exit(1);
});

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Manual CORS — allows any localhost origin on any port (all Vite dev ports)
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "freshsupply-api",
    timestamp: new Date().toISOString(),
    message: "FreshSupply API is running.",
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/products", productsRoutes);
app.use("/api/v1/subscriptions", subscriptionsRoutes);
app.use("/api/v1/orders", ordersRoutes);
app.use("/api/v1/delivery", deliveryRoutes);
app.use("/api/v1/payments", paymentsRoutes);
app.use("/api/v1/reports", reportsRoutes);
app.use("/api/v1/stats", statsRoutes);
app.use("/api/v1/notifications", notificationsRoutes);
app.use("/api/v1/realtime", realtimeRoutes);
app.use(errorHandler);

async function start() {
  try {
    await prisma.$connect();
    console.log("  Database connected  (PostgreSQL @ localhost:5432)");
  } catch (err) {
    console.error("\n  [DB ERROR] Cannot connect to PostgreSQL.");
    console.error("  DATABASE_URL =", process.env.DATABASE_URL?.replace(/:([^:@]+)@/, ":****@"));
    if (err instanceof Error) console.error(" ", err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log("");
    console.log("  ==========================================");
    console.log("   FreshSupply API  running on port", PORT);
    console.log("   http://localhost:" + PORT + "/health");
    console.log("  ==========================================");
    console.log("");
  });
}

start();
