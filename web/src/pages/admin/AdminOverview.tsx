import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, ChartNoAxesCombined, Clock3, ShieldCheck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type UserRecord = {
  id: string;
  role: string;
  displayName: string;
  location: string;
  isVerified: boolean;
  createdAt: string;
};

type RevenueReport = {
  totalRevenue: number;
  payments: Array<{ id: string; amount: number; gateway: string; createdAt: string; order: { referenceCode: string; restaurant: { businessName: string } } }>;
  byGateway: Array<{ gateway: string; total: number }>;
};

type OperationalOrder = {
  id: string;
  referenceCode: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  restaurant: { businessName: string; address: string };
  items: Array<{ quantity: number }>;
};

export default function AdminOverview() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [revenue, setRevenue] = useState<RevenueReport | null>(null);
  const [orders, setOrders] = useState<OperationalOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [usersData, revenueData, ordersData] = await Promise.all([
        apiRequest<UserRecord[]>("/auth/users"),
        apiRequest<RevenueReport>("/reports/platform/revenue"),
        apiRequest<OperationalOrder[]>("/orders/operations"),
      ]);

      setUsers(usersData);
      setRevenue(revenueData);
      setOrders(ordersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useRealtimeRefresh(loadOverview, {
    events: ["user.created", "order.created", "order.updated", "payment.updated", "delivery.assigned", "delivery.updated"],
  });

  const metrics = useMemo(() => {
    const suppliers = users.filter((user) => user.role === "SUPPLIER").length;
    const restaurants = users.filter((user) => user.role === "RESTAURANT").length;
    const pendingUsers = users.filter((user) => !user.isVerified).length;
    const deliveredOrders = orders.filter((order) => order.status === "DELIVERED").length;
    const onTimeScore = orders.length ? ((deliveredOrders / orders.length) * 100).toFixed(1) : "0.0";

    return [
      { label: "Gross marketplace volume", value: `$${(revenue?.totalRevenue ?? 0).toLocaleString()}`, change: `${revenue?.payments.length ?? 0} settled payments` },
      { label: "Approved suppliers", value: `${suppliers}`, change: `${pendingUsers} accounts pending review` },
      { label: "Active restaurants", value: `${restaurants}`, change: `${orders.length} tracked operational orders` },
      { label: "Delivered orders", value: `${onTimeScore}%`, change: `${deliveredOrders} delivered successfully` },
    ];
  }, [orders, revenue, users]);

  const maxGatewayTotal = Math.max(...(revenue?.byGateway.map((item) => item.total) ?? [1]));

  return (
    <div className="space-y-6">
      {loading ? <div className="text-sm app-text-muted">Loading admin overview...</div> : null}
      {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

      {!loading && !error && revenue ? (
        <>
          <section className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
            <Card className="app-hero overflow-hidden border-0">
              <CardContent className="grid gap-8 p-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <Badge className="border-white/10 bg-white/10 px-3 py-1 text-emerald-100">Platform command center</Badge>
                  <h1 className="mt-4 font-['Manrope',sans-serif] text-3xl font-extrabold leading-tight text-white">
                    Marketplace health, approvals, and financial visibility in one workspace.
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-7 text-white/82">
                    Admin insights now come from live users, payments, and operational orders instead of dashboard-only placeholders.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Button className="rounded-full bg-white px-5 text-[#12324e] hover:bg-white/90">Review pending suppliers</Button>
                    <Button variant="outline" className="rounded-full border-white/20 bg-white/10 px-5 text-white hover:bg-white/15">
                      Export finance snapshot
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/10 p-5 backdrop-blur">
                  {[
                    { label: "Pending approvals", value: `${users.filter((user) => !user.isVerified).length}`, icon: ShieldCheck },
                    { label: "Live incidents", value: `${orders.filter((order) => order.status === "FAILED").length}`, icon: Activity },
                    { label: "Payments today", value: `${revenue.payments.length}`, icon: Clock3 },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/10 bg-black/10 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-white/78">{item.label}</p>
                        <item.icon className="h-4 w-4 text-emerald-100" />
                      </div>
                      <p className="mt-3 text-3xl font-bold text-white">{item.value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Today&apos;s focus</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {[
                  `${users.filter((user) => !user.isVerified).length} user accounts still need verification or follow-up.`,
                  `${orders.filter((order) => order.status === "FAILED").length} operational orders are currently in a failed state.`,
                  `${revenue.byGateway.filter((item) => item.total === 0).length} payment channels show no settled volume yet.`,
                ].map((task) => (
                  <div key={task} className="app-soft-surface rounded-2xl px-4 py-3 text-foreground">
                    {task}
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <Card key={metric.label} className="app-surface border-0">
                <CardContent className="p-6">
                  <p className="text-sm font-medium app-text-muted">{metric.label}</p>
                  <p className="mt-3 text-3xl font-bold text-foreground">{metric.value}</p>
                  <p className="mt-2 text-sm font-medium" style={{ color: "var(--color-primary)" }}>{metric.change}</p>
                </CardContent>
              </Card>
            ))}
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Gateway performance</CardTitle>
                  <p className="mt-1 text-sm app-text-muted">Collected revenue grouped by mobile money channel.</p>
                </div>
                <ChartNoAxesCombined className="h-5 w-5 app-text-muted" />
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 items-end gap-3">
                  {revenue.byGateway.map((item) => (
                    <div key={item.gateway} className="flex flex-col items-center gap-3">
                      <div className="flex h-56 w-full items-end">
                        <div
                          className="w-full rounded-t-[20px] bg-[linear-gradient(180deg,#2f9a57_0%,#12324e_100%)]"
                          style={{ height: `${Math.max((item.total / maxGatewayTotal) * 100, 18)}%` }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-semibold text-foreground">{item.gateway}</p>
                        <p className="text-xs app-text-muted">${item.total.toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Latest settlements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {revenue.payments.slice(0, 5).map((payment) => (
                  <div key={payment.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-foreground">{payment.order.restaurant.businessName}</span>
                      <span className="app-text-muted">${payment.amount.toFixed(2)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs app-text-muted">
                      <span>{payment.gateway}</span>
                      <span>{new Date(payment.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mt-2 h-3 rounded-full bg-muted">
                      <div
                        className="h-3 rounded-full bg-[linear-gradient(90deg,#2f9a57_0%,#12324e_100%)]"
                        style={{ width: `${(payment.amount / (revenue.totalRevenue || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Recent users</CardTitle>
                  <p className="mt-1 text-sm app-text-muted">Newest stakeholders now visible from the live auth directory.</p>
                </div>
                <Users className="h-5 w-5 app-text-muted" />
              </CardHeader>
              <CardContent className="space-y-3">
                {users.slice(0, 4).map((user) => (
                  <div key={user.id} className="app-soft-surface flex items-center justify-between rounded-2xl px-4 py-3">
                    <div>
                      <p className="font-semibold text-foreground">{user.displayName}</p>
                      <p className="text-sm app-text-muted">
                        {user.role} · {user.location}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge className={user.isVerified ? "badge-success" : "badge-warning"}>
                        {user.isVerified ? "Verified" : "Pending"}
                      </Badge>
                      <p className="mt-2 text-xs app-text-muted">{new Date(user.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Recent order flow</CardTitle>
                  <p className="mt-1 text-sm app-text-muted">Cross-check fulfillment against support and dispatch load.</p>
                </div>
                <ArrowRight className="h-5 w-5 app-text-muted" />
              </CardHeader>
              <CardContent className="space-y-3">
                {orders.slice(0, 4).map((order) => (
                  <div key={order.id} className="app-soft-surface rounded-2xl px-4 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-foreground">{order.restaurant.businessName}</p>
                        <p className="text-sm app-text-muted">
                          {order.referenceCode} · {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                        </p>
                      </div>
                      <Badge className="bg-secondary text-secondary-foreground">{order.status}</Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm app-text-muted">
                      <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                      <span>${order.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
}
