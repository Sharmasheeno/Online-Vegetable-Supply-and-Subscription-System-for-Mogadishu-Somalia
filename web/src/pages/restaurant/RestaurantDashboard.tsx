import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarClock, Package, RefreshCw, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type MeResponse = {
  profile?: { businessName?: string; address?: string } | null;
};

type OrderRecord = {
  id: string;
  referenceCode: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  type: string;
  items: Array<{ quantity: number; product: { name: string } }>;
};

type SubscriptionRecord = {
  id: string;
  frequency: string;
  isPaused: boolean;
  nextRun: string;
  items: Array<{ quantity: number; priceAtTime: number; product: { name: string } }>;
};

type SpendReport = {
  totalSpend: number;
  orderCount: number;
  byMonth: Array<{ month: string; total: number }>;
};

const statusColor: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  OUT_FOR_DELIVERY: "bg-purple-100 text-purple-700",
  DELIVERED: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-rose-100 text-rose-700",
};

export default function RestaurantDashboard() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [spend, setSpend] = useState<SpendReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meData, ordersData, subsData, spendData] = await Promise.all([
        apiRequest<MeResponse>("/auth/me"),
        apiRequest<OrderRecord[]>("/orders/me"),
        apiRequest<SubscriptionRecord[]>("/subscriptions/me"),
        apiRequest<SpendReport>("/reports/restaurant/spend"),
      ]);
      setMe(meData);
      setOrders(ordersData);
      setSubscriptions(subsData);
      setSpend(spendData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useRealtimeRefresh(load, {
    events: ["order.created", "order.updated", "payment.updated", "subscription.created", "subscription.updated", "subscription.paused", "subscription.resumed", "delivery.updated"],
  });

  const metrics = useMemo(() => [
    {
      label: "Total spent",
      value: `$${(spend?.totalSpend ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      change: `${spend?.orderCount ?? 0} orders placed`,
      icon: ShoppingCart,
    },
    {
      label: "Active subscriptions",
      value: `${subscriptions.filter((sub) => !sub.isPaused).length}`,
      change: `${subscriptions.filter((sub) => sub.isPaused).length} currently paused`,
      icon: CalendarClock,
    },
    {
      label: "Orders this month",
      value: `${orders.filter((order) => new Date(order.createdAt).getMonth() === new Date().getMonth()).length}`,
      change: `${orders.filter((order) => order.status === "DELIVERED").length} delivered`,
      icon: Package,
    },
    {
      label: "Pending payment",
      value: `${orders.filter((order) => order.status === "PENDING").length}`,
      change: `${orders.filter((order) => order.status === "OUT_FOR_DELIVERY").length} on the way`,
      icon: RefreshCw,
    },
  ], [orders, spend, subscriptions]);

  const activeSubscriptionValue = useMemo(
    () => subscriptions
      .filter((sub) => !sub.isPaused)
      .reduce((sum, sub) => sum + sub.items.reduce((s, item) => s + item.priceAtTime * item.quantity, 0), 0),
    [subscriptions],
  );

  return (
    <div className="space-y-6">
      {loading ? <div className="text-sm app-text-muted">Loading your dashboard...</div> : null}
      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      {!loading && !error ? (
        <>
          <section className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
            <Card className="app-hero overflow-hidden border-0">
              <CardContent className="grid gap-8 p-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <Badge className="border-white/10 bg-white/10 px-3 py-1 text-emerald-100">Restaurant operations</Badge>
                  <h1 className="mt-4 font-['Manrope',sans-serif] text-3xl font-extrabold leading-tight text-white">
                    {me?.profile?.businessName ?? "Your restaurant"} — fresh produce, delivered on schedule.
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-7 text-white/82">
                    Browse the catalog, manage subscriptions for recurring produce, and track all your orders from one place.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link to="/restaurant/catalog">
                      <Button className="rounded-full bg-white px-5 text-[#12324e] hover:bg-white/90">Browse catalog</Button>
                    </Link>
                    <Link to="/restaurant/subscriptions">
                      <Button variant="outline" className="rounded-full border-white/20 bg-white/10 px-5 text-white hover:bg-white/15">
                        Manage subscriptions
                      </Button>
                    </Link>
                  </div>
                </div>
                <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/10 p-5 backdrop-blur">
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                    <p className="text-sm text-white/78">Active subscription value</p>
                    <p className="mt-3 text-3xl font-bold text-white">${activeSubscriptionValue.toFixed(2)}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                    <p className="text-sm text-white/78">Orders in transit</p>
                    <p className="mt-3 text-3xl font-bold text-white">
                      {orders.filter((o) => o.status === "OUT_FOR_DELIVERY" || o.status === "ASSIGNED").length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                    <p className="text-sm text-white/78">Location</p>
                    <p className="mt-3 text-base font-semibold text-white">{me?.profile?.address ?? "Mogadishu"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Quick actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "Browse & add to cart", href: "/restaurant/catalog", note: "Fresh produce available now" },
                  { label: "View my cart", href: "/restaurant/cart", note: "Checkout with EVC Plus or e-Dahab" },
                  { label: "New subscription", href: "/restaurant/subscriptions", note: "Set up recurring deliveries" },
                  { label: "Order history & invoices", href: "/restaurant/orders", note: "Download spending reports" },
                ].map((action) => (
                  <Link key={action.href} to={action.href}>
                    <div className="app-soft-surface flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-emerald-50">
                      <div>
                        <p className="font-semibold text-foreground">{action.label}</p>
                        <p className="text-sm app-text-muted">{action.note}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 app-text-muted" />
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <Card key={metric.label} className="app-surface border-0">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium app-text-muted">{metric.label}</p>
                    <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
                      <metric.icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-foreground">{metric.value}</p>
                  <p className="mt-2 text-sm font-medium text-emerald-700">{metric.change}</p>
                </CardContent>
              </Card>
            ))}
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Recent orders</CardTitle>
                  <p className="mt-1 text-sm app-text-muted">Your latest produce orders and delivery status.</p>
                </div>
                <Link to="/restaurant/orders">
                  <Button variant="ghost" className="rounded-full text-emerald-700">
                    View all <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {orders.slice(0, 5).map((order) => (
                  <div key={order.id} className="app-soft-surface rounded-[28px] px-5 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-foreground">{order.referenceCode}</p>
                        <p className="text-sm app-text-muted">
                          {order.items.reduce((s, i) => s + i.quantity, 0)} items ·{" "}
                          {order.items.slice(0, 2).map((i) => i.product.name).join(", ")}
                          {order.items.length > 2 ? "..." : ""}
                        </p>
                      </div>
                      <Badge className={statusColor[order.status] ?? "bg-secondary text-secondary-foreground"}>
                        {order.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="app-text-muted">{new Date(order.createdAt).toLocaleDateString()}</span>
                      <span className="font-semibold text-foreground">${order.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
                {orders.length === 0 ? (
                  <p className="text-sm app-text-muted">No orders yet. Browse the catalog to get started.</p>
                ) : null}
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Active subscriptions</CardTitle>
                  <p className="mt-1 text-sm app-text-muted">Recurring produce plans running for your kitchen.</p>
                </div>
                <Link to="/restaurant/subscriptions">
                  <Button variant="ghost" className="rounded-full text-emerald-700">
                    Manage <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {subscriptions.slice(0, 4).map((sub) => (
                  <div key={sub.id} className="app-soft-surface rounded-[28px] px-5 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-foreground">{sub.frequency}</p>
                        <p className="text-sm app-text-muted">
                          {sub.items.slice(0, 2).map((i) => `${i.quantity}x ${i.product.name}`).join(", ")}
                          {sub.items.length > 2 ? `+${sub.items.length - 2} more` : ""}
                        </p>
                      </div>
                      <Badge className={sub.isPaused ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}>
                        {sub.isPaused ? "Paused" : "Active"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs app-text-muted">
                      Next run: {sub.isPaused ? "—" : new Date(sub.nextRun).toLocaleDateString()}
                    </p>
                  </div>
                ))}
                {subscriptions.length === 0 ? (
                  <p className="text-sm app-text-muted">No subscriptions yet. Set up a recurring plan to save time.</p>
                ) : null}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
}
