import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Pause, Play, Plus, X } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type ProductRecord = {
  id: string;
  name: string;
  price: number;
  unit: string;
  stock: number;
  reservedStock: number;
  category: { name: string };
};

type SubscriptionItem = {
  id: string;
  quantity: number;
  priceAtTime: number;
  product: { id: string; name: string; unit: string; category: { name: string } };
};

type SubscriptionRecord = {
  id: string;
  frequency: "DAILY" | "WEEKLY" | "BI_WEEKLY";
  isPaused: boolean;
  nextRun: string;
  pausedUntil?: string | null;
  createdAt: string;
  items: SubscriptionItem[];
};

type NewSubItem = { productId: string; quantity: number };

const frequencyLabel: Record<string, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  BI_WEEKLY: "Bi-weekly",
};

const frequencyColor: Record<string, string> = {
  DAILY: "bg-blue-100 text-blue-700",
  WEEKLY: "bg-indigo-100 text-indigo-700",
  BI_WEEKLY: "bg-purple-100 text-purple-700",
};

export default function RestaurantSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY" | "BI_WEEKLY">("DAILY");
  const [nextRun, setNextRun] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [subItems, setSubItems] = useState<NewSubItem[]>([{ productId: "", quantity: 1 }]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [subsData, prodsData] = await Promise.all([
        apiRequest<SubscriptionRecord[]>("/subscriptions/me"),
        apiRequest<ProductRecord[]>("/products?activeOnly=true"),
      ]);
      setSubscriptions(subsData);
      setProducts(prodsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subscriptions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useRealtimeRefresh(load, {
    events: ["subscription.created", "subscription.updated", "subscription.paused", "subscription.resumed"],
  });

  const createSubscription = async () => {
    const validItems = subItems.filter((item) => item.productId && item.quantity > 0);
    if (validItems.length === 0) {
      setError("Add at least one product to the subscription.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest("/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          frequency,
          nextRun: new Date(nextRun).toISOString(),
          items: validItems,
        }),
      });
      setSuccess("Subscription created successfully.");
      setShowForm(false);
      setSubItems([{ productId: "", quantity: 1 }]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create subscription.");
    } finally {
      setSubmitting(false);
    }
  };

  const togglePause = async (sub: SubscriptionRecord) => {
    setError("");
    setSuccess("");
    try {
      if (sub.isPaused) {
        await apiRequest(`/subscriptions/${sub.id}/resume`, { method: "POST" });
        setSuccess("Subscription resumed.");
      } else {
        await apiRequest(`/subscriptions/${sub.id}/pause`, { method: "POST", body: JSON.stringify({}) });
        setSuccess("Subscription paused.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update subscription.");
    }
  };

  const addSubItem = () => setSubItems((prev) => [...prev, { productId: "", quantity: 1 }]);

  const removeSubItem = (index: number) =>
    setSubItems((prev) => prev.filter((_, i) => i !== index));

  const updateSubItem = (index: number, field: keyof NewSubItem, value: string | number) =>
    setSubItems((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Subscriptions</h1>
          <p className="mt-2 text-sm app-text-muted">Set up recurring produce deliveries. Pause or resume any time.</p>
        </div>
        <Button className="rounded-full px-5" onClick={() => setShowForm(true)}>
          <Plus className="mr-2 h-4 w-4" /> New subscription
        </Button>
      </div>

      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {success ? <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div> : null}
      {loading ? <div className="text-sm app-text-muted">Loading subscriptions...</div> : null}

      {showForm ? (
        <Card className="app-surface border-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-xl">New subscription plan</CardTitle>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full p-2 app-text-muted hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-foreground">Frequency</span>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as "DAILY" | "WEEKLY" | "BI_WEEKLY")}
                  className="app-input h-12 w-full rounded-2xl px-4"
                >
                  <option value="DAILY">Daily — high-turnover perishables (tomatoes, greens)</option>
                  <option value="WEEKLY">Weekly — moderate-use produce (onions, peppers)</option>
                  <option value="BI_WEEKLY">Bi-weekly — durable staples (potatoes, carrots)</option>
                </select>
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-foreground">First delivery date</span>
                <Input
                  type="date"
                  value={nextRun}
                  onChange={(e) => setNextRun(e.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                  className="app-input h-12 rounded-2xl"
                />
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Products</span>
                <button
                  type="button"
                  onClick={addSubItem}
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  + Add product
                </button>
              </div>
              {subItems.map((item, index) => (
                <div key={index} className="flex items-center gap-3">
                  <select
                    value={item.productId}
                    onChange={(e) => updateSubItem(index, "productId", e.target.value)}
                    className="app-input h-12 flex-1 rounded-2xl px-4 text-sm"
                  >
                    <option value="">Select product</option>
                    {products.map((p) => {
                      const available = p.stock - p.reservedStock;
                      return (
                        <option key={p.id} value={p.id} disabled={available <= 0}>
                          {p.name} — ${p.price.toFixed(2)}/{p.unit} ({p.category.name}) {available <= 0 ? "(Out of stock)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <Input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => updateSubItem(index, "quantity", Number(e.target.value))}
                    className="app-input h-12 w-24 rounded-2xl text-center"
                    placeholder="Qty"
                  />
                  {subItems.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeSubItem(index)}
                      className="rounded-full p-2 text-rose-500 hover:bg-rose-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <Button onClick={() => void createSubscription()} disabled={submitting} className="rounded-full px-5">
                {submitting ? "Creating..." : "Create subscription"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-full px-5">
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {!loading && subscriptions.length === 0 ? (
        <Card className="app-surface border-0">
          <CardContent className="px-6 py-16 text-center">
            <CalendarClock className="mx-auto h-12 w-12 app-text-muted" />
            <p className="mt-4 font-semibold text-foreground">No subscriptions yet</p>
            <p className="mt-2 text-sm app-text-muted">
              Create a daily, weekly, or bi-weekly plan to get produce automatically without placing orders each time.
            </p>
            <Button className="mt-6 rounded-full px-5" onClick={() => setShowForm(true)}>
              Set up first subscription
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {subscriptions.map((sub) => {
          const monthlyValue = sub.items.reduce((sum, item) => {
            const runsPerMonth = sub.frequency === "DAILY" ? 30 : sub.frequency === "WEEKLY" ? 4 : 2;
            return sum + item.priceAtTime * item.quantity * runsPerMonth;
          }, 0);

          return (
            <Card key={sub.id} className="app-surface border-0">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge className={frequencyColor[sub.frequency]}>{frequencyLabel[sub.frequency]}</Badge>
                      <Badge className={sub.isPaused ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}>
                        {sub.isPaused ? "Paused" : "Active"}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {sub.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between text-sm">
                          <span className="text-foreground">{item.quantity}× {item.product.name}</span>
                          <span className="app-text-muted">${(item.priceAtTime * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 border-t border-[var(--line)] pt-3">
                      <div className="flex justify-between text-sm">
                        <span className="app-text-muted">Est. monthly value</span>
                        <span className="font-semibold text-foreground">${monthlyValue.toFixed(2)}</span>
                      </div>
                      <p className="mt-1 text-xs app-text-muted">
                        {sub.isPaused
                          ? sub.pausedUntil
                            ? `Resumes ${new Date(sub.pausedUntil).toLocaleDateString()}`
                            : "Paused indefinitely"
                          : `Next delivery: ${new Date(sub.nextRun).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void togglePause(sub)}
                    className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      sub.isPaused
                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                        : "bg-amber-100 text-amber-700 hover:bg-amber-200"
                    }`}
                  >
                    {sub.isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    {sub.isPaused ? "Resume" : "Pause"}
                  </button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
