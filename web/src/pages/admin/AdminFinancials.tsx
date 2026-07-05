import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BadgeDollarSign, WalletCards } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type RevenueReport = {
  totalRevenue: number;
  paymentCount: number;
  byGateway: Array<{ gateway: string; total: number }>;
  payments: Array<{
    id: string;
    amount: number;
    status: string;
    gateway: string;
    createdAt: string;
    order: {
      referenceCode: string;
      restaurant: { businessName: string };
    };
  }>;
};

export default function AdminFinancials() {
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
      setLoading(true);
      setError("");

    try {
      const data = await apiRequest<RevenueReport>("/reports/platform/revenue");
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load financial report.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  useRealtimeRefresh(loadReport, {
    events: ["payment.updated"],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Financials</h1>
        <p className="mt-2 text-sm app-text-muted">Live operator view of revenue mix, settlements, and payment history.</p>
      </div>

      {loading ? <div className="text-sm app-text-muted">Loading financial data...</div> : null}
      {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

      {report ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <Card className="app-hero border-0">
              <CardContent className="p-8">
                <WalletCards className="h-10 w-10 text-emerald-200" />
                <p className="mt-6 text-sm uppercase tracking-[0.2em] text-emerald-200/75">Collected this cycle</p>
                <p className="mt-2 text-5xl font-bold">${report.totalRevenue.toLocaleString()}</p>
                <p className="mt-4 max-w-sm text-sm leading-7 text-white/75">
                  {report.paymentCount} payments have been recorded across the configured mobile money channels.
                </p>
              </CardContent>
            </Card>

            <Card className="app-surface border-0">
              <CardHeader>
                <CardTitle className="text-xl">Revenue channels</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {report.byGateway.map((item) => {
                  const share = report.totalRevenue > 0 ? (item.total / report.totalRevenue) * 100 : 0;

                  return (
                    <div key={item.gateway} className="app-soft-surface rounded-3xl px-5 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold text-foreground">{item.gateway}</p>
                          <p className="mt-1 text-sm app-text-muted">{share.toFixed(1)}% of platform volume</p>
                        </div>
                        <div className="flex items-center gap-2" style={{ color: "var(--color-primary)" }}>
                          <ArrowUpRight className="h-4 w-4" />
                          <span className="font-semibold">${item.total.toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="mt-4 h-3 rounded-full bg-muted">
                        <div className="h-3 rounded-full bg-[linear-gradient(90deg,#2f9a57_0%,#12324e_100%)]" style={{ width: `${share}%` }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          <Card className="app-surface border-0">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-xl">Recent settlements</CardTitle>
              <BadgeDollarSign className="h-5 w-5 app-text-muted" />
            </CardHeader>
            <CardContent className="grid gap-3">
              {report.payments.slice(0, 6).map((payment) => (
                <div key={payment.id} className="app-soft-surface grid gap-4 rounded-3xl px-5 py-4 lg:grid-cols-[1fr_0.8fr_0.6fr_0.6fr] lg:items-center">
                  <div>
                    <p className="font-semibold text-foreground">{payment.order.restaurant.businessName}</p>
                    <p className="text-sm app-text-muted">{payment.order.referenceCode}</p>
                  </div>
                  <p className="text-sm text-foreground">{payment.gateway}</p>
                  <p className="font-semibold text-foreground">${payment.amount.toFixed(2)}</p>
                  <p className="text-sm app-text-muted">{new Date(payment.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
