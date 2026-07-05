import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Circle,
  Leaf,
  LockKeyhole,
  Mail,
  MapPin,
  Monitor,
  Phone,
  UtensilsCrossed,
  Warehouse,
  User,
} from "lucide-react";
import { AuthShell } from "../../components/AuthShell";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";
import { getDashboardPath, saveSession, type UserRole } from "../../lib/session";

type RegisterResponse = {
  token: string;
  user: { role: UserRole };
};

type WebRole = "ADMIN" | "SUPPLIER" | "RESTAURANT";

type RoleConfig = {
  value: WebRole;
  label: string;
  description: string;
  icon: React.ReactNode;
};

const webRoles: RoleConfig[] = [
  {
    value: "RESTAURANT",
    label: "Restaurant",
    icon: <UtensilsCrossed className="h-4 w-4" />,
    description: "Order fresh produce, manage subscriptions & track deliveries.",
  },
  {
    value: "SUPPLIER",
    label: "Supplier",
    icon: <Warehouse className="h-4 w-4" />,
    description: "Manage inventory, fulfill orders & assign delivery agents.",
  },
  {
    value: "ADMIN",
    label: "Admin",
    icon: <Monitor className="h-4 w-4" />,
    description: "Full platform control — users, revenue & system settings.",
  },
];

const getPasswordStrength = (password: string) => ({
  length: password.length >= 8,
  uppercase: /[A-Z]/.test(password),
  lowercase: /[a-z]/.test(password),
  number: /[0-9]/.test(password),
  symbol: /[!@#$%^&*]/.test(password),
});

export default function Signup() {
  const [selectedRole, setSelectedRole] = useState<WebRole>("RESTAURANT");
  const [formData, setFormData] = useState({
    businessName: "",
    contactPerson: "",
    email: "",
    phone: "",
    password: "",
    warehouseLocation: "",
    address: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const roleConfig = webRoles.find((r) => r.value === selectedRole)!;
  const strength = getPasswordStrength(formData.password);
  const isValidPassword = Object.values(strength).every(Boolean);

  const set = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidPassword) {
      setError("Password does not meet all requirements.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const body: Record<string, string> = {
        phone: formData.phone,
        email: formData.email,
        password: formData.password,
        role: selectedRole,
        businessName: formData.businessName,
      };

      if (selectedRole === "SUPPLIER") {
        body.warehouseLocation = formData.warehouseLocation;
      }

      if (selectedRole === "RESTAURANT") {
        body.contactPerson = formData.contactPerson;
        body.warehouseLocation = formData.address; // backend maps this to address
      }

      const data = await apiRequest<RegisterResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      });
      saveSession(data.token, data.user.role);
      navigate(getDashboardPath(data.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Web portal registration"
      title="Create your FreshSupply account to get started."
      subtitle="Restaurants, Suppliers, and Admins can all register and use the full web portal."
    >
      <div className="mx-auto max-w-xl space-y-5">

        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[var(--color-primary-soft)] p-3" style={{ color: "var(--color-primary)" }}>
            <Leaf className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--color-primary)" }}>
              Create account
            </p>
            <h2 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Join FreshSupply</h2>
          </div>
        </div>

        {/* Role selection */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">I am registering as</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {webRoles.map((role) => {
              const active = selectedRole === role.value;
              return (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => { setSelectedRole(role.value); setError(""); }}
                  className="rounded-2xl border-2 p-4 text-left transition-all"
                  style={{
                    borderColor: active ? "var(--color-primary)" : "var(--line)",
                    background: active ? "var(--color-primary-soft)" : "var(--surface-muted)",
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="rounded-xl p-1.5 transition-colors"
                      style={{
                        background: active ? "var(--color-primary)" : "var(--surface-strong)",
                        color: active ? "#fff" : "var(--text-muted)",
                      }}
                    >
                      {role.icon}
                    </div>
                    <p className="font-bold text-foreground">{role.label}</p>
                  </div>
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">{role.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected role banner */}
        <div
          className="flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold"
          style={{
            background: "var(--color-primary-soft)",
            borderColor: "var(--color-primary)",
            color: "var(--color-primary)",
            borderWidth: "1px",
            opacity: 0.9,
          }}
        >
          <span className="flex-shrink-0">{roleConfig.icon}</span>
          Registering as <strong className="ml-1">{roleConfig.label}</strong>
          <span className="ml-1 text-[var(--text-secondary)] font-normal">— Web portal</span>
        </div>

        {error ? <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div> : null}

        {/* Form */}
        <form onSubmit={handleSignup} className="space-y-4">
          {/* Phone */}
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Phone number</span>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                value={formData.phone}
                onChange={(e) => set("phone", e.target.value)}
                className="app-input h-12 rounded-2xl pl-11"
                placeholder="0610000002"
                required
              />
            </div>
          </label>

          {/* Email */}
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Email (optional)</span>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => set("email", e.target.value)}
                className="app-input h-12 rounded-2xl pl-11"
                placeholder="you@freshsupply.so"
              />
            </div>
          </label>

          {/* Business name */}
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">
              {selectedRole === "RESTAURANT" ? "Restaurant name" : selectedRole === "SUPPLIER" ? "Business name" : "Organization name"}
            </span>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                value={formData.businessName}
                onChange={(e) => set("businessName", e.target.value)}
                className="app-input h-12 rounded-2xl pl-11"
                placeholder={
                  selectedRole === "RESTAURANT"
                    ? "Laashin Restaurant"
                    : selectedRole === "SUPPLIER"
                    ? "Somali Agri Imports Ltd"
                    : "FreshSupply HQ"
                }
                required
              />
            </div>
          </label>

          {/* Restaurant: contact person + address */}
          {selectedRole === "RESTAURANT" ? (
            <>
              <label className="block space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Contact person</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
                  <Input
                    value={formData.contactPerson}
                    onChange={(e) => set("contactPerson", e.target.value)}
                    className="app-input h-12 rounded-2xl pl-11"
                    placeholder="Faadumo Ali"
                  />
                </div>
              </label>
              <label className="block space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Restaurant address</span>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
                  <Input
                    value={formData.address}
                    onChange={(e) => set("address", e.target.value)}
                    className="app-input h-12 rounded-2xl pl-11"
                    placeholder="Hodan District, Mogadishu"
                  />
                </div>
              </label>
            </>
          ) : null}

          {/* Supplier: warehouse location */}
          {selectedRole === "SUPPLIER" ? (
            <label className="block space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Warehouse location</span>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
                <Input
                  value={formData.warehouseLocation}
                  onChange={(e) => set("warehouseLocation", e.target.value)}
                  className="app-input h-12 rounded-2xl pl-11"
                  placeholder="Bakaara Market Zone B"
                />
              </div>
            </label>
          ) : null}

          {/* Password */}
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] app-text-muted">Password</span>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => set("password", e.target.value)}
                className="app-input h-12 rounded-2xl pl-11"
                placeholder="At least 8 characters"
                required
              />
            </div>
            {formData.password ? (
              <div className="grid grid-cols-2 gap-1 pt-1">
                {Object.entries(strength).map(([key, valid]) => (
                  <div
                    key={key}
                    className="flex items-center gap-1.5 text-xs"
                    style={{ color: valid ? "#22C55E" : "var(--text-muted)" }}
                  >
                    {valid ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
                    {key === "length" ? "8+ chars" : key}
                  </div>
                ))}
              </div>
            ) : null}
          </label>

          <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-base">
            {loading ? "Creating account..." : `Create ${roleConfig.label} account`}
          </Button>
        </form>

        <p className="text-center text-sm app-text-muted">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold transition-opacity hover:opacity-75"
            style={{ color: "var(--color-primary)" }}
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
