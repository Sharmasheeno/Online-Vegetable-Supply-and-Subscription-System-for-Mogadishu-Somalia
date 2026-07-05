import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, MapPin, Package, Truck, XCircle } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type DeliveryEvent = {
  id: string;
  status: string;
  createdAt: string;
  latitude?: number | null;
  longitude?: number | null;
};

type DeliveryRecord = {
  id: string;
  status: string;
  notes?: string | null;
  failureReason?: string | null;
  assignedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  proofImageUrl?: string | null;
  events: DeliveryEvent[];
  order: {
    id: string;
    referenceCode: string;
    totalAmount: number;
    restaurant: {
      businessName: string;
      address: string;
    };
    items: Array<{
      quantity: number;
      product: { name: string; unit: string };
    }>;
  };
};

type MeResponse = {
  profile?: { vehicleType?: string; licensePlate?: string } | null;
};

type StatusUpdate = {
  status: string;
  notes?: string;
  failureReason?: string;
};

const deliveryStatuses = [
  { value: "ASSIGNED", label: "Assigned", color: "bg-indigo-100 text-indigo-700" },
  { value: "PICKED_UP", label: "Picked up", color: "bg-blue-100 text-blue-700" },
  { value: "IN_TRANSIT", label: "In transit", color: "bg-purple-100 text-purple-700" },
  { value: "DELIVERED", label: "Delivered", color: "bg-emerald-100 text-emerald-700" },
  { value: "FAILED", label: "Failed", color: "bg-rose-100 text-rose-700" },
];

const statusColorMap: Record<string, string> = {
  NOT_ASSIGNED: "bg-slate-100 text-slate-600",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  PICKED_UP: "bg-blue-100 text-blue-700",
  IN_TRANSIT: "bg-purple-100 text-purple-700",
  DELIVERED: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-rose-100 text-rose-700",
};

const nextStatuses: Record<string, string[]> = {
  ASSIGNED: ["PICKED_UP", "FAILED"],
  PICKED_UP: ["IN_TRANSIT", "FAILED"],
  IN_TRANSIT: ["DELIVERED", "FAILED"],
};

export default function DeliveryDashboard() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [statusForm, setStatusForm] = useState<Record<string, StatusUpdate>>({});
  const [expandedDelivery, setExpandedDelivery] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meData, deliveriesData] = await Promise.all([
        apiRequest<MeResponse>("/auth/me"),
        apiRequest<DeliveryRecord[]>("/delivery/me"),
      ]);
      setMe(meData);
      setDeliveries(deliveriesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load deliveries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useRealtimeRefresh(load, {
    events: ["delivery.assigned", "delivery.updated"],
  });

  const metrics = useMemo(() => {
    const active = deliveries.filter((d) => ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"].includes(d.status));
    const delivered = deliveries.filter((d) => d.status === "DELIVERED");
    const failed = deliveries.filter((d) => d.status === "FAILED");
    return { active, delivered, failed };
  }, [deliveries]);

  const getStatusForm = (orderId: string): StatusUpdate =>
    statusForm[orderId] ?? { status: "", notes: "", failureReason: "" };

  const setStatusField = (orderId: string, field: keyof StatusUpdate, value: string) =>
    setStatusForm((prev) => ({ ...prev, [orderId]: { ...getStatusForm(orderId), [field]: value } }));

  const updateStatus = async (orderId: string, currentStatus: string) => {
    const form = getStatusForm(orderId);
    if (!form.status) {
      setError("Select a status before updating.");
      return;
    }

    setUpdating((prev) => ({ ...prev, [orderId]: true }));
    setError("");
    setSuccess("");

    try {
      const payload: Record<string, unknown> = { status: form.status };
      if (form.notes) payload.notes = form.notes;
      if (form.status === "FAILED" && form.failureReason) payload.failureReason = form.failureReason;

      await apiRequest(`/delivery/${orderId}/status`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setSuccess(`Delivery status updated to ${form.status.replace(/_/g, " ").toLowerCase()}.`);
      setStatusForm((prev) => ({ ...prev, [orderId]: { status: "", notes: "", failureReason: "" } }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdating((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const activeDeliveries = deliveries.filter((d) => ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"].includes(d.status));
  const completedDeliveries = deliveries.filter((d) => ["DELIVERED", "FAILED"].includes(d.status));

  return (
    <div className="space-y-6">
      {loading ? <div className="text-sm app-text-muted">Loading deliveries...</div> : null}
      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {success ? <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div> : null}

      {!loading ? (
        <>
          <section className="grid gap-4 xl:grid-cols-[1.3fr_0.9fr]">
            <Card className="app-hero overflow-hidden border-0">
              <CardContent className="grid gap-6 p-8 lg:grid-cols-[1.1fr_0.9fr]">
                <div>
                  <Badge className="border-white/10 bg-white/10 px-3 py-1 text-emerald-100">Delivery agent</Badge>
                  <h1 className="mt-4 font-['Manrope',sans-serif] text-3xl font-extrabold leading-tight text-white">
                    Your routes for today — {me?.profile?.vehicleType ?? "Vehicle"} · {me?.profile?.licensePlate ?? ""}
                  </h1>
                  <p className="mt-4 text-sm leading-7 text-white/82">
                    Update delivery status at each stop. Mark deliveries as picked up, in transit, and delivered to complete the route.
                  </p>
                </div>
                <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/10 p-5 backdrop-blur">
                  {[
                    { label: "Active routes", value: metrics.active.length, icon: Truck },
                    { label: "Delivered today", value: metrics.delivered.length, icon: CheckCircle2 },
                    { label: "Failed deliveries", value: metrics.failed.length, icon: XCircle },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/10 bg-black/10 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-white/78">{item.label}</p>
                        <item.icon className="h-4 w-4 text-emerald-100" />
                      </div>
                      <p className="mt-2 text-3xl font-bold text-white">{item.value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Today's summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {[
                  `${metrics.active.length} active deliveries still need to be completed.`,
                  `${metrics.delivered.length} orders successfully delivered today.`,
                  `${metrics.failed.length} delivery attempts failed and need follow-up.`,
                ].map((item) => (
                  <div key={item} className="app-soft-surface rounded-2xl px-4 py-3 text-foreground">
                    {item}
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>

          {activeDeliveries.length > 0 ? (
            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Active deliveries</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeDeliveries.map((delivery) => {
                  const form = getStatusForm(delivery.order.id);
                  const availableNext = nextStatuses[delivery.status] ?? [];
                  const isExpanded = expandedDelivery === delivery.id;

                  return (
                    <div key={delivery.id} className="app-soft-surface rounded-[28px] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setExpandedDelivery(isExpanded ? null : delivery.id)}
                        className="w-full px-5 py-5 text-left"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-foreground">{delivery.order.restaurant.businessName}</p>
                              <Badge className={statusColorMap[delivery.status] ?? "bg-secondary text-secondary-foreground"}>
                                {delivery.status.replace(/_/g, " ")}
                              </Badge>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-sm app-text-muted">
                              <MapPin className="h-3 w-3" />
                              {delivery.order.restaurant.address}
                            </div>
                            <p className="mt-1 text-sm app-text-muted">
                              {delivery.order.referenceCode} · {delivery.order.items.reduce((sum, item) => sum + item.quantity, 0)} items ·{" "}
                              ${delivery.order.totalAmount.toFixed(2)}
                            </p>
                          </div>
                          <Package className="h-5 w-5 app-text-muted flex-shrink-0" />
                        </div>
                      </button>

                      {isExpanded ? (
                        <div className="border-t border-[var(--line)] px-5 pb-5 pt-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Items to deliver</p>
                              <div className="space-y-1.5">
                                {delivery.order.items.map((item, idx) => (
                                  <div key={idx} className="text-sm text-foreground">
                                    {item.quantity}× {item.product.name} ({item.product.unit})
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div>
                              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Update status</p>
                              <div className="space-y-3">
                                <select
                                  value={form.status}
                                  onChange={(e) => setStatusField(delivery.order.id, "status", e.target.value)}
                                  className="app-input h-11 w-full rounded-2xl px-4 text-sm"
                                >
                                  <option value="">Select next status</option>
                                  {availableNext.map((s) => {
                                    const statusInfo = deliveryStatuses.find((d) => d.value === s);
                                    return (
                                      <option key={s} value={s}>{statusInfo?.label ?? s}</option>
                                    );
                                  })}
                                </select>

                                <input
                                  type="text"
                                  value={form.notes ?? ""}
                                  onChange={(e) => setStatusField(delivery.order.id, "notes", e.target.value)}
                                  placeholder="Notes (optional)"
                                  className="app-input h-11 w-full rounded-2xl px-4 text-sm"
                                />

                                {form.status === "FAILED" ? (
                                  <input
                                    type="text"
                                    value={form.failureReason ?? ""}
                                    onChange={(e) => setStatusField(delivery.order.id, "failureReason", e.target.value)}
                                    placeholder="Failure reason (required for failed)"
                                    className="app-input h-11 w-full rounded-2xl px-4 text-sm border-rose-300"
                                  />
                                ) : null}

                                <Button
                                  onClick={() => void updateStatus(delivery.order.id, delivery.status)}
                                  disabled={updating[delivery.order.id] || !form.status}
                                  className="w-full rounded-full"
                                >
                                  {updating[delivery.order.id] ? "Updating..." : "Update status"}
                                </Button>
                              </div>
                            </div>
                          </div>

                          {delivery.events.length > 0 ? (
                            <div className="mt-4 border-t border-[var(--line)] pt-4">
                              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Delivery timeline</p>
                              <div className="space-y-2">
                                {delivery.events.map((event) => (
                                  <div key={event.id} className="flex items-center gap-3 text-sm">
                                    <div className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
                                    <span className="font-medium text-foreground">{event.status.replace(/_/g, " ")}</span>
                                    <span className="app-text-muted">{new Date(event.createdAt).toLocaleTimeString()}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          {activeDeliveries.length === 0 && !loading ? (
            <Card className="app-surface border-0">
              <CardContent className="px-6 py-16 text-center">
                <Truck className="mx-auto h-12 w-12 app-text-muted" />
                <p className="mt-4 font-semibold text-foreground">No active deliveries</p>
                <p className="mt-2 text-sm app-text-muted">Check back once a supplier assigns a route to you.</p>
              </CardContent>
            </Card>
          ) : null}

          {completedDeliveries.length > 0 ? (
            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Completed deliveries</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {completedDeliveries.map((delivery) => (
                  <div key={delivery.id} className="app-soft-surface grid gap-4 rounded-[28px] px-5 py-4 md:grid-cols-[1fr_auto_auto] md:items-center">
                    <div>
                      <p className="font-semibold text-foreground">{delivery.order.restaurant.businessName}</p>
                      <p className="text-sm app-text-muted">
                        {delivery.order.referenceCode} · {delivery.order.restaurant.address}
                      </p>
                      {delivery.failureReason ? (
                        <p className="mt-1 text-sm text-rose-600">Reason: {delivery.failureReason}</p>
                      ) : null}
                      {delivery.deliveredAt ? (
                        <p className="mt-1 text-xs app-text-muted">
                          Delivered at {new Date(delivery.deliveredAt).toLocaleString()}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-semibold text-foreground">${delivery.order.totalAmount.toFixed(2)}</span>
                    <Badge className={statusColorMap[delivery.status] ?? "bg-secondary text-secondary-foreground"}>
                      {delivery.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
