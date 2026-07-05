import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type SystemStatus = {
  users: number;
  products: number;
  categories: number;
  subscriptions: number;
  payments: number;
  otpPreviewEnabled: boolean;
  gateways: Array<{ gateway: string; configured: boolean }>;
};

type HealthStatus = {
  status: string;
  service: string;
  timestamp: string;
  message: string;
};

export default function AdminSettings() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
      setLoading(true);
      setError("");

    try {
      const [systemStatus, healthStatus] = await Promise.all([
        apiRequest<SystemStatus>("/reports/system/status"),
        fetch("/health").then(async (response) => {
          if (!response.ok) {
            throw new Error("Health check failed.");
          }
          return (await response.json()) as HealthStatus;
        }),
      ]);

      setStatus(systemStatus);
      setHealth(healthStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load system settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useRealtimeRefresh(loadStatus, {
    events: ["user.created", "product.created", "product.updated", "product.deleted", "subscription.created", "subscription.updated", "payment.updated"],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Settings</h1>
        <p className="mt-2 text-sm app-text-muted">Live system readiness view for the current local environment.</p>
      </div>

      {loading ? <div className="text-sm app-text-muted">Loading system status...</div> : null}
      {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

      {status && health ? (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="app-surface border-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Platform health</CardTitle>
                <Badge className="badge-success">{health.status}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="app-soft-surface rounded-2xl px-4 py-3 text-sm leading-6 text-foreground">{health.message}</div>
              <div className="app-soft-surface rounded-2xl px-4 py-3 text-sm leading-6 text-foreground">
                Last heartbeat: {new Date(health.timestamp).toLocaleString()}
              </div>
              <div className="app-soft-surface rounded-2xl px-4 py-3 text-sm leading-6 text-foreground">
                OTP preview mode: {status.otpPreviewEnabled ? "Enabled for local testing" : "Disabled"}
              </div>
            </CardContent>
          </Card>

          <Card className="app-surface border-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Gateway readiness</CardTitle>
                <Badge className="badge-success">Env check</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {status.gateways.map((gateway) => (
                <div key={gateway.gateway} className="app-soft-surface flex items-center justify-between rounded-2xl px-4 py-3 text-sm leading-6 text-foreground">
                  <span>{gateway.gateway}</span>
                  <Badge className={gateway.configured ? "badge-success" : "badge-warning"}>
                    {gateway.configured ? "Configured" : "Waiting for credentials"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="app-surface border-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Live counts</CardTitle>
                <Badge className="badge-neutral">Database</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                ["Users", status.users],
                ["Products", status.products],
                ["Categories", status.categories],
                ["Subscriptions", status.subscriptions],
                ["Payments", status.payments],
              ].map(([label, value]) => (
                <div key={label} className="app-soft-surface flex items-center justify-between rounded-2xl px-4 py-3 text-sm leading-6 text-foreground">
                  <span>{label}</span>
                  <span className="font-semibold">{value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
