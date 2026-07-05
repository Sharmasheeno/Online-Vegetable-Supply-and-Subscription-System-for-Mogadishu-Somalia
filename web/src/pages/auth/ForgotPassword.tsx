import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { AuthShell } from "../../components/AuthShell";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";

type ForgotPasswordResponse = {
  message: string;
  previewCode?: string;
};

const getPasswordStrength = (password: string) => {
  return {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[!@#$%^&*]/.test(password),
  };
};

export default function ForgotPassword() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [previewCode, setPreviewCode] = useState("");
  const navigate = useNavigate();

  const handleRequestCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest<ForgotPasswordResponse>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      setMessage(data.message);
      setPreviewCode(data.previewCode ?? "");
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const strength = getPasswordStrength(newPassword);
    const isValidPassword = Object.values(strength).every(Boolean);

    if (!isValidPassword) {
      setError("Please ensure your password meets all requirements.");
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<ForgotPasswordResponse>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, newPassword }),
      });

      setMessage(data.message);
      setTimeout(() => navigate("/login"), 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Password recovery"
      title="Recover access without leaving your operations flow."
      subtitle="Request a reset code, verify it, and update your password. In local development the API can return a preview code when email delivery is not configured."
    >
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-emerald-100 p-3 text-emerald-700">
            {step === 1 ? <MailCheck className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-emerald-700/80">Secure recovery</p>
            <h2 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">
              {step === 1 ? "Request a reset code" : "Verify and update password"}
            </h2>
          </div>
        </div>

        {error ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        ) : null}
        {message ? (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
        ) : null}
        {previewCode ? (
          <div className="app-soft-surface mt-4 rounded-2xl px-4 py-3 text-sm text-foreground">
            Local preview code: <span className="font-bold tracking-[0.3em] text-emerald-700">{previewCode}</span>
          </div>
        ) : null}

        {step === 1 ? (
          <form onSubmit={handleRequestCode} className="mt-6 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Registered email</label>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="app-input h-12 rounded-2xl"
                placeholder="supplier@company.com"
                required
              />
            </div>
            <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-base">
              {loading ? "Sending code..." : "Send reset code"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Verification code</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
                <Input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  className="app-input h-12 rounded-2xl pl-11 text-center text-lg tracking-[0.35em]"
                  placeholder="123456"
                  maxLength={6}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">New password</label>
              <Input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="app-input h-12 rounded-2xl"
                placeholder="At least 8 characters"
                required
              />
              {newPassword && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(getPasswordStrength(newPassword)).map(([key, isValid]) => (
                    <div key={key} className={`flex items-center gap-2 ${isValid ? "text-emerald-600" : "text-slate-500"}`}>
                      {isValid ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
                      <span className="capitalize">{key === 'length' ? '8+ chars' : key}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-base">
              {loading ? "Updating password..." : "Update password"}
            </Button>
          </form>
        )}

        <p className="mt-6 text-sm app-text-muted">
          Remembered it?{" "}
          <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
            Return to sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
