import { useCallback, useEffect, useState } from "react";
import { BadgePercent, BellRing, CalendarClock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type SubscriberHealth = {
  restaurantId: string;
  restaurantName: string;
  nextDelivery: string | null;
  monthlyValue: number;
  fillRate: number;
  activeSubscriptions: number;
  pausedSubscriptions: number;
  risk: "Low" | "Medium" | "High";
};

type DemandRow = {
  productId: string;
  productName: string;
  totalQuantity: number;
  restaurantCount: number;
};

export default function SupplierSubscribers() {
  const [subscribers, setSubscribers] = useState<SubscriberHealth[]>([]);
  const [demand, setDemand] = useState<DemandRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const loadSubscriberData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [subscriberData, demandData] = await Promise.all([
        apiRequest<SubscriberHealth[]>("/reports/supplier/subscribers"),
        apiRequest<DemandRow[]>("/reports/supplier/demand"),
      ]);

      setSubscribers(subscriberData);
      setDemand(demandData);
      setLastRefreshed(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subscriber analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscriberData();
  }, [loadSubscriberData]);

  useRealtimeRefresh(loadSubscriberData, {
    events: [
      "product.created",
      "product.updated",
      "product.deleted",
      "subscription.created",
      "subscription.updated",
      "subscription.paused",
      "subscription.resumed",
    ],
  });

  const renewalRate = subscribers.length
    ? Math.round((subscribers.filter((subscriber) => subscriber.risk !== "High").length / subscribers.length) * 100)
    : 0;
  const upcomingDeliveries = subscribers.filter((subscriber) => subscriber.nextDelivery).length;
  const followUps = subscribers.filter((subscriber) => subscriber.risk !== "Low").length;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Subscriber accounts</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{ background: "rgba(34,197,94,0.12)", color: "#22C55E" }}>
            <span className="h-1.5 w-1.5 rounded-full animate-pulse-dot" style={{ background: "#22C55E", display: "inline-block" }} />
            Live
          </span>
        </div>
        <p className="mt-1.5 text-sm app-text-muted">
          Customer health and reserved-demand insights from live subscription records.
          {" · "}Updated {lastRefreshed.toLocaleTimeString()}
        </p>
      </div>

      {loading ? <div className="text-sm app-text-muted">Loading subscriber data...</div> : null}
      {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {[
          { label: "Renewal health", value: `${renewalRate}%`, icon: BadgePercent },
          { label: "Upcoming deliveries", value: `${upcomingDeliveries}`, icon: CalendarClock },
          { label: "Accounts needing follow-up", value: `${followUps}`, icon: BellRing },
        ].map((item) => (
          <Card key={item.label} className="app-surface border-0">
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <p className="text-sm app-text-muted">{item.label}</p>
                <p className="mt-2 text-3xl font-bold text-foreground">{item.value}</p>
              </div>
              <div className="rounded-2xl p-3" style={{ background: "var(--color-primary-soft)", color: "var(--color-primary)" }}>
                <item.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="app-surface border-0">
        <CardHeader>
          <CardTitle className="text-xl">Customer health</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {subscribers.map((account) => (
            <div key={account.restaurantId} className="app-soft-surface grid gap-4 rounded-[28px] px-5 py-5 lg:grid-cols-[1fr_0.8fr_0.8fr_0.6fr_0.5fr] lg:items-center">
              <div>
                <p className="font-semibold text-foreground">{account.restaurantName}</p>
                <p className="text-sm app-text-muted">
                  {account.activeSubscriptions} active · {account.pausedSubscriptions} paused
                </p>
              </div>
              <div>
                <p className="text-sm app-text-muted">Next drop</p>
                <p className="font-semibold text-foreground">
                  {account.nextDelivery ? new Date(account.nextDelivery).toLocaleDateString() : "Not scheduled"}
                </p>
              </div>
              <div>
                <p className="text-sm app-text-muted">Monthly value</p>
                <p className="font-semibold text-foreground">${account.monthlyValue.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm app-text-muted">Fill rate</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-2 w-20 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${account.fillRate}%`,
                        background: account.fillRate >= 80 ? "#22C55E" : account.fillRate >= 50 ? "#EAB308" : "#EF4444",
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-foreground">{account.fillRate}%</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 lg:justify-end">
                <Badge
                  className={
                    account.risk === "Low"
                      ? "badge-success"
                      : account.risk === "Medium"
                        ? "badge-warning"
                        : "badge-danger"
                  }
                >
                  {account.risk} risk
                </Badge>
              </div>
            </div>
          ))}
          {!loading && subscribers.length === 0 ? <div className="text-sm app-text-muted">No subscriber data is available yet.</div> : null}
        </CardContent>
      </Card>

      <Card className="app-surface border-0">
        <CardHeader>
          <CardTitle className="text-xl">Reserved demand summary</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {demand.map((item) => (
            <div key={item.productId} className="app-soft-surface rounded-3xl px-5 py-4">
              <p className="font-semibold text-foreground">{item.productName}</p>
              <p className="mt-2 text-sm app-text-muted">{item.totalQuantity} reserved units</p>
              <p className="mt-1 text-sm app-text-muted">{item.restaurantCount} client accounts</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
