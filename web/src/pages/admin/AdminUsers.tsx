import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2, CheckCircle2, Circle, LockKeyhole, Mail, MapPin,
  Pencil, Phone, Plus, Search, Trash2, X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

type UserRecord = {
  id: string;
  displayName: string;
  email?: string | null;
  phone: string;
  role: string;
  isVerified: boolean;
  createdAt: string;
  location: string;
};

const getPasswordStrength = (password: string) => ({
  length: password.length >= 8,
  uppercase: /[A-Z]/.test(password),
  lowercase: /[a-z]/.test(password),
  number: /[0-9]/.test(password),
  symbol: /[!@#$%^&*]/.test(password),
});

const ROLE_BADGE: Record<string, string> = {
  ADMIN: "badge-info",
  SUPPLIER: "badge-success",
  RESTAURANT: "badge-warning",
  DELIVERY_AGENT: "badge-neutral",
};

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  SUPPLIER: "Supplier",
  RESTAURANT: "Restaurant",
  DELIVERY_AGENT: "Delivery Agent",
};

// ── Shared Modal Shell ────────────────────────────────────────────────
function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="app-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="app-modal w-full max-w-xl rounded-3xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-['Manrope',sans-serif] text-xl font-bold">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 transition hover:bg-black/5 hover:text-foreground app-text-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Password Strength Checklist ───────────────────────────────────────
function PasswordChecklist({ password }: { password: string }) {
  const strength = getPasswordStrength(password);
  const labels: Record<string, string> = { length: "8+ characters", uppercase: "Uppercase", lowercase: "Lowercase", number: "Number", symbol: "Symbol" };
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
      {Object.entries(strength).map(([key, ok]) => (
        <div key={key} className={`flex items-center gap-2 ${ok ? "text-green-500" : "app-text-muted"}`}>
          {ok ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
          <span>{labels[key]}</span>
        </div>
      ))}
    </div>
  );
}

// ── Create User Modal ─────────────────────────────────────────────────
function CreateUserModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [data, setData] = useState({ role: "SUPPLIER", businessName: "", phone: "", email: "", warehouseLocation: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const strength = getPasswordStrength(data.password);
    if (!Object.values(strength).every(Boolean)) { setError("Password does not meet all requirements."); return; }
    setSaving(true); setError("");
    try {
      await apiRequest("/auth/admin/create-user", { method: "POST", body: JSON.stringify(data) });
      onSuccess(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user.");
    } finally { setSaving(false); }
  };

  return (
    <ModalShell title="Create New User" onClose={onClose}>
      {error && <div className="app-alert-error mb-4 rounded-2xl px-4 py-3 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Role</label>
            <select value={data.role} onChange={e => setData({ ...data, role: e.target.value })} className="app-input app-select h-11 w-full rounded-2xl px-4 text-sm">
              <option value="ADMIN">Admin</option>
              <option value="SUPPLIER">Supplier</option>
              <option value="RESTAURANT">Restaurant</option>
              <option value="DELIVERY_AGENT">Delivery Agent</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Business / Display Name</label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.businessName} onChange={e => setData({ ...data, businessName: e.target.value })} className="app-input h-11 rounded-2xl pl-10" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Phone</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.phone} onChange={e => setData({ ...data, phone: e.target.value })} className="app-input h-11 rounded-2xl pl-10" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Email (optional)</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input type="email" value={data.email} onChange={e => setData({ ...data, email: e.target.value })} className="app-input h-11 rounded-2xl pl-10" />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Location / Address</label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.warehouseLocation} onChange={e => setData({ ...data, warehouseLocation: e.target.value })} className="app-input h-11 rounded-2xl pl-10" />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Password</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input type="text" value={data.password} onChange={e => setData({ ...data, password: e.target.value })} className="app-input h-11 rounded-2xl pl-10" placeholder="e.g. Temp@2025!" required />
            </div>
            {data.password && <PasswordChecklist password={data.password} />}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="rounded-2xl">Cancel</Button>
          <Button type="submit" disabled={saving} className="rounded-2xl btn-primary">{saving ? "Creating..." : "Create User"}</Button>
        </div>
      </form>
    </ModalShell>
  );
}

// ── Edit User Modal ───────────────────────────────────────────────────
function EditUserModal({ user, onClose, onSuccess }: { user: UserRecord; onClose: () => void; onSuccess: () => void }) {
  const [data, setData] = useState({ role: user.role, phone: user.phone, email: user.email ?? "", businessName: user.displayName, warehouseLocation: user.location, isVerified: user.isVerified });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      await apiRequest(`/auth/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify(data) });
      onSuccess(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user.");
    } finally { setSaving(false); }
  };

  return (
    <ModalShell title={`Edit — ${user.displayName}`} onClose={onClose}>
      {error && <div className="app-alert-error mb-4 rounded-2xl px-4 py-3 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Role</label>
            <select value={data.role} onChange={e => setData({ ...data, role: e.target.value })} className="app-input app-select h-11 w-full rounded-2xl px-4 text-sm">
              <option value="ADMIN">Admin</option>
              <option value="SUPPLIER">Supplier</option>
              <option value="RESTAURANT">Restaurant</option>
              <option value="DELIVERY_AGENT">Delivery Agent</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Business Name</label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.businessName} onChange={e => setData({ ...data, businessName: e.target.value })} className="app-input h-11 rounded-2xl pl-10" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Phone</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.phone} onChange={e => setData({ ...data, phone: e.target.value })} className="app-input h-11 rounded-2xl pl-10" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input type="email" value={data.email} onChange={e => setData({ ...data, email: e.target.value })} className="app-input h-11 rounded-2xl pl-10" />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-widest app-text-muted">Location</label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={data.warehouseLocation} onChange={e => setData({ ...data, warehouseLocation: e.target.value })} className="app-input h-11 rounded-2xl pl-10" />
            </div>
          </div>

          <div className="flex items-center gap-3 sm:col-span-2">
            <input
              type="checkbox"
              id="isVerified"
              checked={data.isVerified}
              onChange={e => setData({ ...data, isVerified: e.target.checked })}
              className="h-4 w-4 rounded accent-orange-500"
            />
            <label htmlFor="isVerified" className="text-sm font-medium">Mark as Verified</label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="rounded-2xl">Cancel</Button>
          <Button type="submit" disabled={saving} className="rounded-2xl btn-primary">{saving ? "Saving..." : "Save Changes"}</Button>
        </div>
      </form>
    </ModalShell>
  );
}

// ── Delete Confirm Modal ──────────────────────────────────────────────
function DeleteConfirmModal({ user, onClose, onSuccess }: { user: UserRecord; onClose: () => void; onSuccess: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true); setError("");
    try {
      await apiRequest(`/auth/admin/users/${user.id}`, { method: "DELETE" });
      onSuccess(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user.");
    } finally { setDeleting(false); }
  };

  return (
    <ModalShell title="Delete User" onClose={onClose}>
      <div className="app-alert-error mb-5 rounded-2xl px-4 py-3 text-sm">
        {error || `You are about to permanently delete "${user.displayName}". This action cannot be undone.`}
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-2xl">Cancel</Button>
        <button onClick={handleDelete} disabled={deleting} className="btn-danger rounded-2xl px-5 py-2 text-sm font-semibold">
          {deleting ? "Deleting..." : "Delete User"}
        </button>
      </div>
    </ModalShell>
  );
}

// ── Main Component ────────────────────────────────────────────────────
export default function AdminUsers() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserRecord | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await apiRequest<UserRecord[]>("/auth/users");
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);
  useRealtimeRefresh(loadUsers, { events: ["user.created", "user.updated", "user.deleted"] });

  const filtered = useMemo(
    () => users.filter(u => `${u.displayName} ${u.role} ${u.location} ${u.email ?? ""} ${u.phone}`.toLowerCase().includes(query.toLowerCase())),
    [query, users],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Users & Approvals</h1>
          <p className="mt-1 text-sm app-text-muted">Manage accounts, roles, and verification status across the platform.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="btn-primary inline-flex items-center gap-2 rounded-full px-5">
          <Plus className="h-4 w-4" />
          Create New User
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Users", value: users.length, cls: "badge-neutral" },
          { label: "Verified", value: users.filter(u => u.isVerified).length, cls: "badge-success" },
          { label: "Pending", value: users.filter(u => !u.isVerified).length, cls: "badge-warning" },
          { label: "Suppliers", value: users.filter(u => u.role === "SUPPLIER").length, cls: "badge-info" },
        ].map(stat => (
          <div key={stat.label} className="app-surface rounded-2xl px-4 py-4">
            <p className="text-2xl font-bold font-['Manrope',sans-serif]">{stat.value}</p>
            <p className="mt-1 text-xs app-text-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Directory Card */}
      <Card className="app-surface border-0">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Directory</CardTitle>
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, role, email, phone…" className="app-input h-10 rounded-full pl-10 text-sm" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading && <div className="py-10 text-center text-sm app-text-muted">Loading users…</div>}
          {!loading && error && <div className="app-alert-error rounded-2xl px-4 py-3 text-sm">{error}</div>}
          {!loading && !error && (
            <div className="space-y-2">
              {filtered.length === 0 && (
                <div className="py-10 text-center text-sm app-text-muted">No users match your search.</div>
              )}
              {filtered.map(user => {
                const statusLabel = user.isVerified ? "Verified" : "Pending";
                const statusCls = user.isVerified ? "badge-success" : "badge-warning";

                return (
                  <div key={user.id} className="app-table-row grid grid-cols-1 items-center gap-3 rounded-2xl px-4 py-3 lg:grid-cols-[1fr_auto_auto_auto_auto]">
                    {/* Identity */}
                    <div>
                      <p className="font-semibold text-sm text-foreground">{user.displayName}</p>
                      <p className="text-xs app-text-muted mt-0.5">{user.email ?? user.phone}</p>
                    </div>

                    {/* Role badge */}
                    <Badge className={`${ROLE_BADGE[user.role] ?? "badge-neutral"} rounded-full px-3 py-0.5 text-xs font-semibold`}>
                      {ROLE_LABEL[user.role] ?? user.role}
                    </Badge>

                    {/* Location */}
                    <span className="hidden text-xs app-text-muted lg:block">{user.location || "—"}</span>

                    {/* Status badge */}
                    <Badge className={`${statusCls} rounded-full px-3 py-0.5 text-xs font-semibold`}>
                      {statusLabel}
                    </Badge>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditTarget(user)}
                        className="rounded-xl p-2 transition hover:text-foreground app-text-muted"
                        style={{ "--hover-bg": "var(--color-primary-soft)" } as React.CSSProperties}
                        onMouseEnter={e => (e.currentTarget.style.background = "var(--color-primary-soft)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "")}
                        title="Edit user"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(user)}
                        className="rounded-xl p-2 text-rose-500 transition hover:text-rose-600"
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(244,63,94,0.08)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "")}
                        title="Delete user"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      {createOpen && <CreateUserModal onClose={() => setCreateOpen(false)} onSuccess={loadUsers} />}
      {editTarget && <EditUserModal user={editTarget} onClose={() => setEditTarget(null)} onSuccess={loadUsers} />}
      {deleteTarget && <DeleteConfirmModal user={deleteTarget} onClose={() => setDeleteTarget(null)} onSuccess={loadUsers} />}
    </div>
  );
}
