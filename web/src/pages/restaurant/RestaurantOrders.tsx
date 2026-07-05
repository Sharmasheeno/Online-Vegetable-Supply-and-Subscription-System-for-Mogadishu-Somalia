import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileText, TrendingDown } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type OrderItem = {
  quantity: number;
  price: number;
  product: { name: string; unit: string };
};

type Payment = {
  id: string;
  amount: number;
  gateway: string;
  status: string;
  phoneUsed: string;
  createdAt: string;
};

type OrderRecord = {
  id: string;
  referenceCode: string;
  status: string;
  type: string;
  totalAmount: number;
  createdAt: string;
  items: OrderItem[];
  payments: Payment[];
};

type InvoiceRecord = {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  pdfUrl?: string | null;
  payment: { amount: number; gateway: string; status: string };
};

// Backend returns: { month, totalAmount, payments }
type SpendReport = {
  month: string;
  totalAmount: number;
  payments: Payment[];
};

const statusColor: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  OUT_FOR_DELIVERY: "bg-purple-100 text-purple-700",
  DELIVERED: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-rose-100 text-rose-700",
};

const paymentColor: Record<string, string> = {
  SUCCESS: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  FAILED: "bg-rose-100 text-rose-700",
  CANCELLED: "bg-slate-100 text-slate-700",
};

export default function RestaurantOrders() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [spend, setSpend] = useState<SpendReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"orders" | "invoices" | "report">("orders");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ordersData, invoicesData, spendData] = await Promise.all([
        apiRequest<OrderRecord[]>("/orders/me"),
        apiRequest<InvoiceRecord[]>("/reports/invoices/me"),
        apiRequest<SpendReport>("/reports/restaurant/spend"),
      ]);
      setOrders(ordersData);
      setInvoices(invoicesData);
      setSpend(spendData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useRealtimeRefresh(load, {
    events: ["order.created", "order.updated", "payment.updated", "delivery.updated"],
  });

  const spendByMonth = useMemo(() => {
    if (!spend) return [];
    // Group payments by YYYY-MM
    const map: Record<string, number> = {};
    for (const p of spend.payments) {
      const key = p.createdAt.slice(0, 7);
      map[key] = (map[key] ?? 0) + p.amount;
    }
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, total]) => ({ month, total }));
  }, [spend]);

  const spendMax = useMemo(
    () => Math.max(...spendByMonth.map((m) => m.total), 1),
    [spendByMonth],
  );

  const exportCSV = () => {
    const rows = [
      ["Reference", "Date", "Status", "Type", "Items", "Total", "Payment Gateway", "Payment Status"],
      ...orders.map((order) => [
        order.referenceCode,
        new Date(order.createdAt).toLocaleDateString(),
        order.status,
        order.type,
        order.items.map((i) => `${i.quantity}x ${i.product.name}`).join("; "),
        order.totalAmount.toFixed(2),
        order.payments[0]?.gateway ?? "",
        order.payments[0]?.status ?? "",
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `freshsupply-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const retryPayment = async (paymentId: string) => {
    setProcessingPaymentId(paymentId);
    setError("");
    try {
      await apiRequest("/payments/request", {
        method: "POST",
        body: JSON.stringify({ paymentId }),
      });
      alert("Payment prompt sent! Please check your phone.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to trigger payment.");
    } finally {
      await load();
      setProcessingPaymentId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Orders & invoices</h1>
          <p className="mt-2 text-sm app-text-muted">Full order history, payment invoices, and monthly spending analysis.</p>
        </div>
        <Button variant="outline" className="rounded-full px-5" onClick={exportCSV}>
          <Download className="mr-2 h-4 w-4" /> Export CSV
        </Button>
      </div>

      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {loading ? <div className="text-sm app-text-muted">Loading orders...</div> : null}

      <div className="flex gap-2">
        {(["orders", "invoices", "report"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
              activeTab === tab
                ? "bg-[#205f3b] text-white"
                : "border border-[var(--line)] text-foreground hover:bg-emerald-50"
            }`}
          >
            {tab === "orders" ? "Orders" : tab === "invoices" ? "Invoices" : "Spend report"}
          </button>
        ))}
      </div>

      {activeTab === "orders" ? (
        <Card className="app-surface border-0">
          <CardHeader>
            <CardTitle className="text-xl">All orders ({orders.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {orders.length === 0 ? (
              <p className="text-sm app-text-muted">No orders yet. Browse the catalog to place your first order.</p>
            ) : null}
            {orders.map((order) => {
              const isExpanded = expandedOrder === order.id;
              return (
                <div key={order.id} className="app-soft-surface rounded-[28px] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                    className="w-full px-5 py-4 text-left"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">{order.referenceCode}</p>
                        <p className="mt-1 text-sm app-text-muted">
                          {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} items · {order.type}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={statusColor[order.status] ?? "bg-secondary text-secondary-foreground"}>
                          {order.status.replace(/_/g, " ")}
                        </Badge>
                        <span className="font-bold text-foreground">${order.totalAmount.toFixed(2)}</span>
                      </div>
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="border-t border-[var(--line)] px-5 pb-5 pt-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Items</p>
                          <div className="space-y-1.5">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between text-sm">
                                <span className="text-foreground">{item.quantity}× {item.product.name}</span>
                                <span className="app-text-muted">${(item.price * item.quantity).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Payment</p>
                          {order.payments.length > 0 ? (
                            order.payments.map((payment) => (
                              <div key={payment.id} className="space-y-1 text-sm">
                                <div className="flex justify-between">
                                  <span className="app-text-muted">Gateway</span>
                                  <span className="text-foreground">{payment.gateway.replace("_", " ")}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="app-text-muted">Phone</span>
                                  <span className="text-foreground">{payment.phoneUsed}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="app-text-muted">Status</span>
                                  <div className="flex items-center gap-2">
                                    <Badge className={paymentColor[payment.status] ?? "bg-secondary text-secondary-foreground"}>
                                      {payment.status}
                                    </Badge>
                                    {(payment.status === "PENDING" || payment.status === "FAILED") && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-6 rounded-full px-2 text-xs"
                                        disabled={processingPaymentId === payment.id}
                                        onClick={() => void retryPayment(payment.id)}
                                      >
                                        {processingPaymentId === payment.id ? "Sending..." : "Pay Now"}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm app-text-muted">No payment record.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "invoices" ? (
        <Card className="app-surface border-0">
          <CardHeader>
            <CardTitle className="text-xl">Invoices ({invoices.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoices.length === 0 ? (
              <p className="text-sm app-text-muted">No invoices yet. Invoices are generated after successful payments.</p>
            ) : null}
            {invoices.map((invoice) => (
              <div key={invoice.id} className="app-soft-surface grid gap-4 rounded-[28px] px-5 py-4 md:grid-cols-[1fr_auto_auto_auto] md:items-center">
                <div>
                  <p className="font-semibold text-foreground">{invoice.invoiceNumber}</p>
                  <p className="text-sm app-text-muted">
                    {new Date(invoice.issuedAt).toLocaleDateString()} · {invoice.payment.gateway.replace("_", " ")}
                  </p>
                </div>
                <Badge className={paymentColor[invoice.payment.status] ?? "bg-secondary text-secondary-foreground"}>
                  {invoice.payment.status}
                </Badge>
                <span className="font-bold text-foreground">${invoice.payment.amount.toFixed(2)}</span>
                {invoice.pdfUrl ? (
                  <a
                    href={invoice.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <FileText className="h-4 w-4" /> PDF
                  </a>
                ) : (
                  <span className="rounded-full bg-slate-50 px-3 py-1.5 text-sm text-slate-500">No PDF</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "report" && spend ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="app-surface border-0">
              <CardContent className="p-6">
                <p className="text-sm app-text-muted">Total spend</p>
                <p className="mt-3 text-3xl font-bold text-foreground">
                  ${spend.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </CardContent>
            </Card>
            <Card className="app-surface border-0">
              <CardContent className="p-6">
                <p className="text-sm app-text-muted">Payments made</p>
                <p className="mt-3 text-3xl font-bold text-foreground">{spend.payments.length}</p>
              </CardContent>
            </Card>
            <Card className="app-surface border-0">
              <CardContent className="p-6">
                <p className="text-sm app-text-muted">Avg. payment</p>
                <p className="mt-3 text-3xl font-bold text-foreground">
                  ${spend.payments.length > 0 ? (spend.totalAmount / spend.payments.length).toFixed(2) : "0.00"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="app-surface border-0">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-xl">Monthly spend</CardTitle>
                <p className="mt-1 text-sm app-text-muted">Procurement cost breakdown by month.</p>
              </div>
              <TrendingDown className="h-5 w-5 app-text-muted" />
            </CardHeader>
            <CardContent>
              {spendByMonth.length === 0 ? (
                <p className="text-sm app-text-muted">No monthly data yet.</p>
              ) : (
                <div className="flex items-end gap-4 overflow-x-auto pb-4">
                  {spendByMonth.map((m) => (
                    <div key={m.month} className="flex min-w-[80px] flex-col items-center gap-3">
                      <div className="flex h-48 w-full items-end">
                        <div
                          className="w-full rounded-t-[20px] bg-[linear-gradient(180deg,#2f9a57_0%,#12324e_100%)]"
                          style={{ height: `${Math.max((m.total / spendMax) * 100, 12)}%` }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-semibold text-foreground">{m.month}</p>
                        <p className="text-xs app-text-muted">${m.total.toFixed(0)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
