import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Leaf, LockKeyhole, Mail, Monitor } from "lucide-react";
import { AuthShell } from "../../components/AuthShell";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";
import { getDashboardPath, saveSession, type UserRole } from "../../lib/session";

type LoginResponse = {
  token: string;
  user: { role: UserRole; email?: string | null };
};

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      saveSession(data.token, data.user.role);
      navigate(getDashboardPath(data.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Operations portal"
      title="Fresh produce supply, subscriptions, and dispatch — all in one platform."
      subtitle="Sign in with your Restaurant, Supplier, or Admin account to access your web portal."
    >
      <div className="mx-auto max-w-md space-y-6">

        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[var(--color-primary-soft)] p-3" style={{ color: "var(--color-primary)" }}>
            <Leaf className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--color-primary)" }}>
              FreshSupply · Mogadishu
            </p>
            <h2 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Sign in</h2>
          </div>
        </div>

        {/* Platform notice */}
        <div className="grid gap-2 sm:grid-cols-3">
          <div
            className="flex items-start gap-3 rounded-2xl border p-3.5"
            style={{ background: "var(--color-primary-soft)", borderColor: "var(--color-primary)", borderWidth: "1.5px" }}
          >
            <Monitor className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "var(--color-primary)" }} />
            <div>
              <p className="text-sm font-bold text-foreground">Restaurants</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Browse catalog, subscribe & order</p>
            </div>
          </div>
          <div
            className="flex items-start gap-3 rounded-2xl border p-3.5"
            style={{ background: "var(--color-primary-soft)", borderColor: "var(--color-primary)", borderWidth: "1.5px" }}
          >
            <Monitor className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "var(--color-primary)" }} />
            <div>
              <p className="text-sm font-bold text-foreground">Suppliers</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Manage inventory & fulfill orders</p>
            </div>
          </div>
          <div
            className="flex items-start gap-3 rounded-2xl border p-3.5"
            style={{ background: "var(--color-primary-soft)", borderColor: "var(--color-primary)", borderWidth: "1.5px" }}
          >
            <Monitor className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "var(--color-primary)" }} />
            <div>
              <p className="text-sm font-bold text-foreground">Admins</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Full platform oversight</p>
            </div>
          </div>
        </div>

        {/* Error */}
        {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">
              Email or phone number
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your email or phone"
                className="app-input h-12 rounded-2xl pl-11"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Password</label>
              <Link
                to="/forgot-password"
                className="text-sm font-semibold transition-opacity hover:opacity-75"
                style={{ color: "var(--color-primary)" }}
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="app-input h-12 rounded-2xl pl-11 pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 app-text-muted transition hover:bg-black/5"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-base">
            {loading ? "Signing in..." : "Sign in to web portal"}
          </Button>
        </form>

        <p className="text-center text-sm app-text-muted">
          New to FreshSupply?{" "}
          <Link
            to="/signup"
            className="font-semibold transition-opacity hover:opacity-75"
            style={{ color: "var(--color-primary)" }}
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
