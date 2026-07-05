import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock3, PackageCheck, Truck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type MeResponse = {
  profile?: { id: string } | null;
};

type DeliveryAgent = {
  id: string;
  phone: string;
  email?: string | null;
  vehicleType: string;
  activeDeliveries: number;
};

type DeliveryQueueItem = {
  orderId: string;
  status: string;
  order: {
    referenceCode: string;
    restaurant: { businessName: string; address: string };
    items: Array<{ quantity: number; product: { supplierId: string; name: string } }>;
  };
};

type OrderRecord = {
  id: string;
  referenceCode: string;
  status: string;
  totalAmount: number;
  restaurant: { businessName: string; address: string };
  items: Array<{ quantity: number; product: { supplierId: string; name: string } }>;
  delivery?: { status: string | null } | null;
};

export default function SupplierOrders() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [queue, setQueue] = useState<DeliveryQueueItem[]>([]);
  const [agents, setAgents] = useState<DeliveryAgent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Record<string, string>>({});
  const [pendingAssign, setPendingAssign] = useState<{ orderId: string; agentId: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const me = await apiRequest<MeResponse>("/auth/me");
      const currentSupplierId = me.profile?.id ?? "";
      const [ordersData, queueData, agentsData] = await Promise.all([
        apiRequest<OrderRecord[]>("/orders/operations"),
        apiRequest<DeliveryQueueItem[]>("/delivery/queue"),
        apiRequest<DeliveryAgent[]>("/delivery/agents"),
      ]);

      setOrders(
        ordersData.filter((order) => order.items.some((item) => item.product.supplierId === currentSupplierId)),
      );
      setQueue(
        queueData.filter((delivery) =>
          delivery.order.items.some((item) => item.product.supplierId === currentSupplierId),
        ),
      );
      setAgents(agentsData);
      setLastRefreshed(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useRealtimeRefresh(loadOrders, {
    events: ["order.created", "order.updated", "payment.updated", "delivery.assigned", "delivery.updated"],
  });

  const stats = useMemo(
    () => [
      { label: "Ready to dispatch", value: `${orders.filter((order) => order.status === "PAID").length}`, icon: PackageCheck },
      { label: "Awaiting packing", value: `${orders.filter((order) => order.status === "PENDING").length}`, icon: Clock3 },
      { label: "Drivers on route", value: `${orders.filter((order) => order.status === "OUT_FOR_DELIVERY").length}`, icon: Truck },
    ],
    [orders],
  );

  const assignDriver = async (orderId: string, agentId: string) => {
    setError("");
    setSuccess("");
    setPendingAssign(null);

    try {
      await apiRequest("/delivery/assign", {
        method: "POST",
        body: JSON.stringify({ orderId, agentId }),
      });
      setSuccess("Delivery agent assigned successfully.");
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign delivery agent.");
    }
  };

  const statusClass: Record<string, string> = {
    PENDING: "badge-warning",
    PAID: "badge-info",
    DELIVERED: "badge-success",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Order queue</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{ background: "rgba(34,197,94,0.12)", color: "#22C55E" }}>
              <span className="h-1.5 w-1.5 rounded-full animate-pulse-dot" style={{ background: "#22C55E", display: "inline-block" }} />
              Live
            </span>
          </div>
          <p className="mt-1.5 text-sm app-text-muted">
            Prioritize packing, driver assignment, and route timing using live operational orders.
            {" · "}Updated {lastRefreshed.toLocaleTimeString()}
          </p>
        </div>
        <Button className="rounded-full px-5" onClick={() => void loadOrders()}>
          <Truck className="mr-2 h-4 w-4" />
          Refresh queue
        </Button>
      </div>

      {loading ? <div className="text-sm app-text-muted">Loading supplier orders...</div> : null}
      {success ? <div className="app-alert-success rounded-2xl px-4 py-3 text-sm">{success}</div> : null}
      {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {stats.map((item) => (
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
          <CardTitle className="text-xl">Dispatch board</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {orders.map((item) => {
            const queueMatch = queue.find((delivery) => delivery.orderId === item.id);
            const isPendingConfirm = pendingAssign?.orderId === item.id;
            const pendingAgent = isPendingConfirm ? agents.find((a) => a.id === pendingAssign?.agentId) : null;

            const badgeClass = statusClass[item.status]
              ?? (item.status === "DISPATCHED" ? "" : "badge-neutral");
            const badgeStyle =
              item.status === "DISPATCHED"
                ? { background: "var(--color-primary-soft)", color: "var(--color-primary)", fontWeight: 700, borderRadius: "9999px", padding: "2px 12px", fontSize: "0.75rem" }
                : undefined;

            return (
              <div key={item.id} className="space-y-0">
                <div className="app-soft-surface grid gap-4 rounded-[28px] px-5 py-5 lg:grid-cols-[1fr_0.8fr_0.7fr_1fr_0.6fr] lg:items-center">
                  <div>
                    <p className="font-semibold text-foreground">{item.restaurant.businessName}</p>
                    <p className="text-sm app-text-muted">
                      {item.referenceCode} · {item.restaurant.address}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-foreground">{item.items.reduce((sum, orderItem) => sum + orderItem.quantity, 0)} produce lines</p>
                  <p className="text-sm app-text-muted">${item.totalAmount.toFixed(2)}</p>
                  <div className="flex items-center gap-3">
                    {queueMatch ? (
                      <select
                        value={selectedAgent[item.id] ?? ""}
                        onChange={(event) =>
                          setSelectedAgent((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        className="app-input h-11 rounded-full px-4 text-sm"
                      >
                        <option value="">Choose agent</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.vehicleType} · {agent.phone} ({agent.activeDeliveries})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-sm app-text-muted">{item.delivery?.status ?? "No dispatch action"}</span>
                    )}
                  </div>
                  <div className="flex justify-end gap-3">
                    {queueMatch ? (
                      <Button
                        className="rounded-full px-4"
                        onClick={() => {
                          const agentId = selectedAgent[item.id];
                          if (!agentId) { setError("Choose a delivery agent before assigning."); return; }
                          setError("");
                          setPendingAssign({ orderId: item.id, agentId });
                        }}
                      >
                        Assign
                      </Button>
                    ) : null}
                    <Badge className={badgeClass} style={badgeStyle}>{item.status}</Badge>
                  </div>
                </div>

                {/* Inline confirmation row */}
                {isPendingConfirm && (
                  <div className="mx-2 flex items-center gap-3 rounded-b-3xl bg-[var(--color-primary-soft)] px-5 py-3 text-sm">
                    <span className="flex-1 font-medium" style={{ color: "var(--color-primary)" }}>
                      Assign {pendingAgent?.phone ?? pendingAssign?.agentId} to this order?
                    </span>
                    <button
                      onClick={() => void assignDriver(pendingAssign!.orderId, pendingAssign!.agentId)}
                      className="rounded-full px-4 py-1.5 text-xs font-bold text-white"
                      style={{ background: "var(--color-primary)" }}
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setPendingAssign(null)}
                      className="rounded-full border border-[var(--line)] px-4 py-1.5 text-xs font-bold app-text-muted hover:bg-[var(--surface-muted)]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {!loading && orders.length === 0 ? <div className="text-sm app-text-muted">No orders currently reference this supplier.</div> : null}
        </CardContent>
      </Card>
    </div>
  );
}
