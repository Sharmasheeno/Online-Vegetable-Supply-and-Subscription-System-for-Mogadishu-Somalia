import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Package,
  Route,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

// ── Types ─────────────────────────────────────────────────────────────────
type MeResponse = {
  phone?: string;
  profile?: { id: string; businessName?: string; warehouseLocation?: string } | null;
};
type ProductRecord = {
  id: string; name: string; stock: number; reservedStock: number; price: number; unit: string; supplierId: string;
};
type OrderRecord = {
  id: string; referenceCode: string; status: string; totalAmount: number; createdAt: string;
  restaurant: { businessName: string; address: string };
  items: Array<{ quantity: number; product: { supplierId: string; name: string } }>;
  delivery?: { status: string | null } | null;
};
type DemandRow = { productId: string; productName: string; totalQuantity: number; restaurantCount: number };
type SubscriberHealth = {
  restaurantId: string; restaurantName: string; nextDelivery: string | null;
  monthlyValue: number; fillRate: number; risk: "Low" | "Medium" | "High";
};

// ── Animated counter hook ──────────────────────────────────────────────────
function useCountUp(end: number, duration = 1000): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (end === 0) { setVal(0); return; }
    let raf: number;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(ease * end));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [end, duration]);
  return val;
}

// ── KPI Card ──────────────────────────────────────────────────────────────
function KpiCard({
  label, value, prefix = "", subLabel, subValue, icon: Icon, accent, delay = 0,
}: {
  label: string; value: number; prefix?: string; subLabel: string; subValue: string;
  icon: React.ElementType; accent: "orange" | "green" | "amber" | "red"; delay?: number;
}) {
  const counted = useCountUp(value);
  const colors: Record<string, { bg: string; color: string }> = {
    orange: { bg: "var(--color-primary-soft)",       color: "var(--color-primary)" },
    green:  { bg: "rgba(34,197,94,0.12)",             color: "#22C55E" },
    amber:  { bg: "rgba(234,179,8,0.12)",             color: "#EAB308" },
    red:    { bg: "rgba(239,68,68,0.12)",              color: "#EF4444" },
  };
  const c = colors[accent];
  return (
    <Card className="app-surface border-0" style={{ animation: `fadeInUp 0.45s ease ${delay}s both` }}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <p className="text-sm font-medium app-text-muted">{label}</p>
          <div className="rounded-xl p-2.5" style={{ background: c.bg }}>
            <Icon className="h-4 w-4" style={{ color: c.color }} />
          </div>
        </div>
        <p className="mt-4 font-['Manrope',sans-serif] text-4xl font-extrabold tracking-tight text-foreground">
          {prefix}{counted.toLocaleString()}
        </p>
        <div className="mt-2 flex items-center gap-1.5 text-xs app-text-muted">
          <span>{subLabel}:</span>
          <span className="font-semibold text-foreground">{subValue}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Status colour maps ─────────────────────────────────────────────────────
const statusBg: Record<string, string> = {
  PENDING:    "var(--badge-warning-bg)",
  PAID:       "var(--badge-info-bg)",
  DISPATCHED: "var(--color-primary-soft)",
  DELIVERED:  "var(--badge-success-bg)",
  CANCELLED:  "var(--badge-danger-bg)",
};
const statusColor: Record<string, string> = {
  PENDING:    "var(--badge-warning-text)",
  PAID:       "var(--badge-info-text)",
  DISPATCHED: "var(--color-primary)",
  DELIVERED:  "var(--badge-success-text)",
  CANCELLED:  "var(--badge-danger-text)",
};

// ── Main Component ─────────────────────────────────────────────────────────
export default function SupplierDashboard() {
  const navigate = useNavigate();
  const [me, setMe]               = useState<MeResponse | null>(null);
  const [products, setProducts]   = useState<ProductRecord[]>([]);
  const [orders, setOrders]       = useState<OrderRecord[]>([]);
  const [demand, setDemand]       = useState<DemandRow[]>([]);
  const [subscribers, setSubs]    = useState<SubscriberHealth[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState("");
  const [isDark, setIsDark]       = useState(() => document.documentElement.dataset.theme === "dark");

  useEffect(() => {
    const obs = new MutationObserver(() =>
      setIsDark(document.documentElement.dataset.theme === "dark"),
    );
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const meData = await apiRequest<MeResponse>("/auth/me");
      const sid = meData.profile?.id;
      const [prod, ord, dem, sub] = await Promise.all([
        apiRequest<ProductRecord[]>(`/products${sid ? `?supplierId=${sid}` : ""}`),
        apiRequest<OrderRecord[]>("/orders/operations"),
        apiRequest<DemandRow[]>("/reports/supplier/demand"),
        apiRequest<SubscriberHealth[]>("/reports/supplier/subscribers"),
      ]);
      setMe(meData);
      setProducts(prod.filter((p) => !sid || p.supplierId === sid));
      setOrders(ord.filter((o) => o.items.some((i) => !sid || i.product.supplierId === sid)));
      setDemand(dem);
      setSubs(sub);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  useRealtimeRefresh(loadDashboard, {
    events: [
      "product.created","product.updated","product.deleted",
      "subscription.created","subscription.updated","subscription.paused","subscription.resumed",
      "order.created","order.updated","payment.updated","delivery.assigned","delivery.updated",
    ],
  });

  // ── Derived metrics ──────────────────────────────────────────────────────
  const lowStock       = products.filter((p) => p.stock <= p.reservedStock).length;
  const pendingOrders  = orders.filter((o) => o.status === "PENDING").length;
  const highRisk       = subscribers.filter((s) => s.risk === "High").length;
  const totalRevenue   = subscribers.reduce((s, a) => s + a.monthlyValue, 0);
  const assignedRoutes = orders.filter((o) => o.status === "ASSIGNED").length;
  const needsDriver    = orders.filter((o) => !o.delivery || o.delivery.status === "NOT_ASSIGNED").length;

  const orderPipeline = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o) => { counts[o.status] = (counts[o.status] ?? 0) + 1; });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [orders]);

  const chartColors = isDark
    ? { bar: "#FF7043", grid: "#2E2E2E", axis: "#6B6B6B", bg: "#1C1C1C", border: "#2E2E2E" }
    : { bar: "#FF5722", grid: "#E8E5E0", axis: "#9CA3AF", bg: "#FFFFFF", border: "#E8E5E0" };

  // ── Loading skeleton ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-[var(--surface-muted)]" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-3xl bg-[var(--surface-muted)]" />
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="h-72 animate-pulse rounded-3xl bg-[var(--surface-muted)]" />
          <div className="h-72 animate-pulse rounded-3xl bg-[var(--surface-muted)]" />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div>;
  }

  return (
    <div className="space-y-6">

      {/* ── KPI Strip ───────────────────────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Business Clients" value={subscribers.length} icon={Building2} accent="orange"
          subLabel="At-risk accounts" subValue={String(highRisk)} delay={0}
        />
        <KpiCard
          label="Orders in Pipeline" value={orders.length} icon={ShoppingCart} accent="amber"
          subLabel="Pending payment" subValue={String(pendingOrders)} delay={0.07}
        />
        <KpiCard
          label="Low Stock Alerts" value={lowStock} icon={Package} accent={lowStock > 0 ? "red" : "green"}
          subLabel="Total products" subValue={String(products.length)} delay={0.14}
        />
        <KpiCard
          label="Monthly Revenue" value={Math.round(totalRevenue)} prefix="$" icon={TrendingUp} accent="green"
          subLabel="Subscribed lines" subValue={String(demand.length)} delay={0.21}
        />
      </section>

      {/* ── Hero + Action Required ───────────────────────────────────────── */}
      <section
        className="grid gap-4 xl:grid-cols-[1.3fr_0.9fr]"
        style={{ animation: "fadeInUp 0.45s ease 0.26s both" }}
      >
        {/* Hero card */}
        <Card className="app-hero overflow-hidden border-0">
          <CardContent className="grid gap-8 p-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="animate-pulse-dot h-2.5 w-2.5 rounded-full"
                  style={{ background: "#4ADE80", display: "inline-block" }}
                />
                <span className="text-xs font-bold uppercase tracking-widest text-white/70">
                  Live · B2B Operations
                </span>
              </div>
              <h2 className="mt-4 font-['Manrope',sans-serif] text-3xl font-extrabold leading-tight text-white">
                {me?.profile?.businessName ?? "Your warehouse"} — Mogadishu Supply Hub
              </h2>
              <p className="mt-3 max-w-md text-sm leading-7 text-white/80">
                Warehouse:{" "}
                <strong className="text-white">{me?.profile?.warehouseLocation ?? "Mogadishu"}</strong>.
                {" "}Serving restaurants, hotels, catering companies &amp; food service businesses across Mogadishu.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  className="rounded-full bg-white px-5 font-bold text-[#B83510] hover:bg-white/90"
                  onClick={() => navigate("/supplier/orders")}
                >
                  Open dispatch board
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full border-white/25 bg-white/10 px-5 text-white hover:bg-white/18"
                  onClick={() => navigate("/supplier/inventory")}
                >
                  Review low stock
                </Button>
              </div>
            </div>

            {/* Mini stat cards */}
            <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              {[
                { label: "Routes ready to dispatch", value: assignedRoutes, icon: Truck },
                { label: "Orders awaiting driver",   value: needsDriver,    icon: Route },
                { label: "Low stock alerts",          value: lowStock,       icon: Package },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/10 bg-black/12 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-white/75">{item.label}</p>
                    <item.icon className="h-4 w-4 text-white/50" />
                  </div>
                  <p className="mt-3 font-['Manrope',sans-serif] text-3xl font-extrabold text-white">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Action Required */}
        <Card className="app-surface border-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5" style={{ color: "var(--color-primary)" }} />
              <CardTitle className="text-xl">Action Required</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                icon: Package,
                text: `${lowStock} product${lowStock !== 1 ? "s" : ""} need a stock top-up`,
                severity: lowStock > 0 ? "warn" : "ok",
              },
              {
                icon: Truck,
                text: `${needsDriver} paid order${needsDriver !== 1 ? "s" : ""} need driver assignment`,
                severity: needsDriver > 0 ? "warn" : "ok",
              },
              {
                icon: AlertTriangle,
                text: `${highRisk} client account${highRisk !== 1 ? "s" : ""} flagged as high-risk`,
                severity: highRisk > 0 ? "danger" : "ok",
              },
            ].map((item) => (
              <div
                key={item.text}
                className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium ${
                  item.severity === "danger"
                    ? "app-alert-error"
                    : item.severity === "warn"
                    ? "app-alert-warning"
                    : "app-alert-success"
                }`}
              >
                <item.icon className="mt-0.5 h-4 w-4 flex-shrink-0" />
                {item.text}
              </div>
            ))}

            {/* B2B scope note */}
            <div className="mt-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-4 py-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider app-text-muted">B2B Client Scope</p>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                This platform serves any food service business — restaurants, hotels, schools, canteens &amp; catering companies.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* ── Analytics Charts ─────────────────────────────────────────────── */}
      <section
        className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]"
        style={{ animation: "fadeInUp 0.45s ease 0.32s both" }}
      >
        {/* Demand Bar Chart */}
        <Card className="app-surface border-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-xl">Product Demand Analysis</CardTitle>
              <p className="mt-1 text-sm app-text-muted">
                Reserved quantities from active B2B client subscriptions.
              </p>
            </div>
            <TrendingUp className="h-5 w-5 app-text-muted" />
          </CardHeader>
          <CardContent>
            {demand.length === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center gap-3 rounded-2xl bg-[var(--surface-muted)]">
                <TrendingUp className="h-9 w-9 app-text-muted" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-foreground">No subscription demand yet</p>
                  <p className="mt-1 text-xs app-text-muted">Demand data will appear once clients subscribe to products</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={demand} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                  <XAxis
                    dataKey="productName"
                    tick={{ fontSize: 11, fill: chartColors.axis, fontFamily: "Manrope" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: chartColors.axis, fontFamily: "Manrope" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }}
                    contentStyle={{
                      background: chartColors.bg,
                      border: `1px solid ${chartColors.border}`,
                      borderRadius: "14px",
                      fontSize: "12px",
                      fontFamily: "Manrope",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.14)",
                    }}
                    formatter={(val: number) => [`${val} units`, "Reserved"]}
                    labelFormatter={(label: string) => label}
                  />
                  <Bar
                    dataKey="totalQuantity"
                    fill={chartColors.bar}
                    radius={[8, 8, 0, 0]}
                    isAnimationActive
                    animationDuration={900}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}

            {/* Demand summary pills */}
            {demand.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {demand.slice(0, 4).map((d) => (
                  <div
                    key={d.productId}
                    className="rounded-full border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-1 text-xs"
                  >
                    <span className="font-semibold text-foreground">{d.productName}</span>
                    <span className="ml-1.5 app-text-muted">{d.totalQuantity} units · {d.restaurantCount} clients</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Pipeline */}
        <Card className="app-surface border-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 app-text-muted" />
              <CardTitle className="text-xl">Order Pipeline</CardTitle>
            </div>
            <p className="mt-1 text-sm app-text-muted">Real-time status breakdown of all active orders.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {orders.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-[var(--surface-muted)]">
                <ShoppingCart className="h-8 w-8 app-text-muted" />
                <p className="text-sm app-text-muted">No orders yet</p>
              </div>
            ) : (
              <>
                {orderPipeline.map(({ status, count }) => {
                  const pct = Math.round((count / orders.length) * 100);
                  return (
                    <div key={status}>
                      <div className="mb-2 flex items-center justify-between">
                        <span
                          className="rounded-full px-3 py-0.5 text-xs font-bold"
                          style={{
                            background: statusBg[status] ?? "var(--surface-muted)",
                            color: statusColor[status] ?? "var(--text-muted)",
                          }}
                        >
                          {status}
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {count}
                          <span className="ml-1 text-xs font-normal app-text-muted">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            background: statusColor[status] ?? "var(--color-primary)",
                            transition: "width 0.8s cubic-bezier(0.4,0,0.2,1)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[var(--surface-muted)] px-4 py-3 text-center">
                    <p className="text-xs app-text-muted">Total orders</p>
                    <p className="mt-1 text-2xl font-extrabold text-foreground">{orders.length}</p>
                  </div>
                  <div
                    className="rounded-2xl px-4 py-3 text-center"
                    style={{ background: "var(--color-primary-soft)" }}
                  >
                    <p className="text-xs app-text-muted">Total value</p>
                    <p className="mt-1 text-2xl font-extrabold" style={{ color: "var(--color-primary)" }}>
                      ${orders.reduce((s, o) => s + o.totalAmount, 0).toFixed(0)}
                    </p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── Business Client Health ───────────────────────────────────────── */}
      {subscribers.length > 0 && (
        <Card
          className="app-surface border-0"
          style={{ animation: "fadeInUp 0.45s ease 0.38s both" }}
        >
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 app-text-muted" />
                <CardTitle className="text-xl">Business Client Health</CardTitle>
              </div>
              <p className="mt-1 text-sm app-text-muted">
                Subscriber risk, fill rate &amp; monthly value for all B2B clients.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)]">
                    {["Client", "Type", "Risk", "Next Delivery", "Monthly Value", "Fill Rate"].map((h) => (
                      <th
                        key={h}
                        className="pb-3 pr-4 text-left text-xs font-semibold uppercase tracking-wider app-text-muted"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {subscribers.map((sub) => (
                    <tr key={sub.restaurantId} className="app-table-row">
                      <td className="py-3.5 pr-4 font-semibold text-foreground">{sub.restaurantName}</td>
                      <td className="py-3.5 pr-4">
                        <span className="rounded-full bg-[var(--surface-muted)] border border-[var(--line)] px-2.5 py-0.5 text-xs text-[var(--text-muted)]">
                          Business
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            sub.risk === "High"
                              ? "badge-danger"
                              : sub.risk === "Medium"
                              ? "badge-warning"
                              : "badge-success"
                          }`}
                        >
                          {sub.risk}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 app-text-muted">
                        {sub.nextDelivery ? new Date(sub.nextDelivery).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-foreground">
                        ${sub.monthlyValue.toFixed(0)}
                      </td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${sub.fillRate}%`,
                                background:
                                  sub.fillRate >= 80 ? "#22C55E" : sub.fillRate >= 50 ? "#EAB308" : "#EF4444",
                                transition: "width 0.6s ease",
                              }}
                            />
                          </div>
                          <span className="text-xs app-text-muted">{sub.fillRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Recent Fulfillment Activity ──────────────────────────────────── */}
      <Card
        className="app-surface border-0"
        style={{ animation: "fadeInUp 0.45s ease 0.44s both" }}
      >
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 app-text-muted" />
              <CardTitle className="text-xl">Recent Fulfillment Activity</CardTitle>
            </div>
            <p className="mt-1 text-sm app-text-muted">
              Live order trace for batches containing your products.
            </p>
          </div>
          <Button
            variant="ghost"
            className="rounded-full text-sm font-semibold"
            style={{ color: "var(--color-primary)" }}
            onClick={() => navigate("/supplier/orders")}
          >
            View all <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-[var(--surface-muted)]">
              <CheckCircle2 className="h-7 w-7 app-text-muted" />
              <p className="text-sm app-text-muted">No recent fulfillment activity</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 6).map((item, idx) => (
                <div
                  key={item.id}
                  className="app-soft-surface grid gap-4 rounded-2xl px-5 py-4 lg:grid-cols-[1fr_auto_auto_auto] lg:items-center"
                  style={{ animation: `fadeInUp 0.35s ease ${0.44 + idx * 0.05}s both` }}
                >
                  <div>
                    <p className="font-semibold text-foreground">{item.restaurant.businessName}</p>
                    <p className="mt-0.5 text-xs app-text-muted">
                      {item.referenceCode} · {item.restaurant.address}
                    </p>
                  </div>
                  <p className="hidden text-sm app-text-muted lg:block">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                  <p className="font-bold text-foreground">${item.totalAmount.toFixed(2)}</p>
                  <span
                    className="rounded-full px-3 py-0.5 text-xs font-bold"
                    style={{
                      background: statusBg[item.status] ?? "var(--surface-muted)",
                      color: statusColor[item.status] ?? "var(--text-muted)",
                    }}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── EVC Payment Account ──────────────────────────────────────────── */}
      <Card
        className="app-surface border-0"
        style={{ animation: "fadeInUp 0.45s ease 0.5s both" }}
      >
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5" style={{ color: "var(--color-primary)" }} />
            <CardTitle className="text-xl">EVC Plus Payment Account</CardTitle>
          </div>
          <p className="mt-1 text-sm app-text-muted">
            Restaurants pay directly to this Hormuud EVC account when they place orders.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Receiving account */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-5">
              <p className="text-xs font-bold uppercase tracking-widest app-text-muted">Receiving number</p>
              <p className="mt-2 font-['Manrope',sans-serif] text-2xl font-extrabold tracking-wide text-foreground">
                {me?.phone ?? "—"}
              </p>
              <p className="mt-1 text-sm app-text-muted">{me?.profile?.businessName ?? "Your business"}</p>
              <div
                className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                style={{ background: "rgba(34,197,94,0.12)", color: "#16A34A" }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block" />
                EVC Plus · Hormuud
              </div>
            </div>

            {/* How it works */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest app-text-muted">How payments flow</p>
              {[
                { step: "1", text: "Restaurant places an order on the mobile app" },
                { step: "2", text: "They enter their Hormuud number as the sender" },
                { step: "3", text: "EVC Plus charges their wallet and sends to your account" },
                { step: "4", text: "Order moves to PAID and delivery is scheduled" },
              ].map(({ step, text }) => (
                <div key={step} className="flex items-start gap-3">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                    style={{ background: "var(--color-primary)" }}
                  >
                    {step}
                  </span>
                  <p className="text-sm leading-snug text-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
