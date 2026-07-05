import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Package,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { apiRequest } from "../../lib/api";
import { useRealtimeRefresh } from "../../lib/useRealtimeRefresh";

// ── Types ──────────────────────────────────────────────────────────────────
type MeResponse = { profile?: { id: string } | null };
type CategoryRecord = { id: string; name: string };
type ProductRecord = {
  id: string;
  name: string;
  description?: string | null;
  category: { id: string; name: string };
  unit: string;
  stock: number;
  reservedStock: number;
  price: number;
  moq: number;
  isActive: boolean;
  supplierId: string;
};
type ProductFormState = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  unit: string;
  stock: string;
  moq: string;
};
type FormErrors = Partial<Record<keyof ProductFormState, string>>;

const UNITS = ["kg", "g", "bundle", "piece", "liter", "crate", "box", "sack"];

const initialForm: ProductFormState = {
  categoryId: "",
  name: "",
  description: "",
  price: "",
  unit: "kg",
  stock: "",
  moq: "1",
};

// ── Modal shell ────────────────────────────────────────────────────────────
function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="app-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="app-modal w-full max-w-2xl rounded-3xl shadow-2xl">
        {children}
      </div>
    </div>
  );
}

// ── Field wrapper ──────────────────────────────────────────────────────────
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wider app-text-muted">{label}</span>
      {children}
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
    </label>
  );
}

// ── Manage Categories Modal ────────────────────────────────────────────────
function ManageCategoriesModal({
  categories,
  onClose,
  onRefresh,
  showToast,
}: {
  categories: CategoryRecord[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  showToast: (type: "success" | "error", msg: string) => void;
}) {
  const [newName, setNewName] = useState("");
  const [adding, setAdding]   = useState(false);

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await apiRequest("/products/categories", {
        method: "POST",
        body: JSON.stringify({ name: trimmed }),
      });
      setNewName("");
      showToast("success", `Category "${trimmed}" created.`);
      await onRefresh();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to create category.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <div className="px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="font-['Manrope',sans-serif] text-2xl font-extrabold text-foreground">
              Manage Categories
            </h2>
            <p className="mt-1 text-sm app-text-muted">
              Add new product categories. Existing categories cannot be deleted while products depend on them.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-[var(--line)] p-2 app-text-muted transition hover:bg-[var(--surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Existing categories */}
        <div className="mb-5 max-h-56 overflow-y-auto space-y-2 pr-1">
          {categories.length === 0 ? (
            <p className="text-sm app-text-muted">No categories yet.</p>
          ) : (
            categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 rounded-2xl bg-[var(--surface-muted)] px-4 py-3"
              >
                <Tag className="h-4 w-4 app-text-muted shrink-0" />
                <span className="text-sm font-medium text-foreground">{c.name}</span>
              </div>
            ))
          )}
        </div>

        {/* Add new category */}
        <div className="flex gap-3">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void handleAdd(); }}
            placeholder="New category name…"
            className="app-input h-11 flex-1 rounded-2xl px-4 text-sm"
          />
          <Button
            onClick={() => void handleAdd()}
            disabled={adding || !newName.trim()}
            className="h-11 rounded-2xl px-5 font-semibold"
            style={{ background: "var(--color-primary)", color: "#fff" }}
          >
            {adding ? "Adding…" : "Add"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function SupplierInventory() {
  const [query, setQuery]           = useState("");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [products, setProducts]     = useState<ProductRecord[]>([]);
  const [loading, setLoading]       = useState(true);
  const [toast, setToast]           = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Modal states
  const [showForm, setShowForm]               = useState(false);
  const [showCategories, setShowCategories]   = useState(false);
  const [form, setForm]                       = useState<ProductFormState>(initialForm);
  const [formErrors, setFormErrors]           = useState<FormErrors>({});
  const [submitting, setSubmitting]           = useState(false);
  const [confirmTarget, setConfirmTarget]     = useState<ProductRecord | null>(null);
  const [deactivating, setDeactivating]       = useState(false);
  const [deleteTarget, setDeleteTarget]       = useState<ProductRecord | null>(null);
  const [deleting, setDeleting]               = useState(false);

  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Data loading ───────────────────────────────────────────────────────
  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const me = await apiRequest<MeResponse>("/auth/me");
      const sid = me.profile?.id;
      const [cats, prods] = await Promise.all([
        apiRequest<CategoryRecord[]>("/products/categories"),
        apiRequest<ProductRecord[]>(`/products${sid ? `?supplierId=${sid}` : ""}`),
      ]);
      setCategories(cats);
      setProducts(prods.filter((p) => !sid || p.supplierId === sid));
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadInventory(); }, [loadInventory]);

  useRealtimeRefresh(loadInventory, {
    events: [
      "product.created","product.updated","product.deleted",
      "category.updated","subscription.created","subscription.updated",
    ],
  });

  const filtered = useMemo(
    () => products.filter((p) =>
      `${p.name} ${p.category.name} ${p.description ?? ""}`.toLowerCase().includes(query.toLowerCase()),
    ),
    [query, products],
  );

  // ── Form helpers ───────────────────────────────────────────────────────
  const set = (field: keyof ProductFormState, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setFormErrors((e) => ({ ...e, [field]: undefined }));
  };

  const validate = (): boolean => {
    const errs: FormErrors = {};
    if (!form.categoryId)            errs.categoryId = "Select a category";
    if (form.name.trim().length < 2) errs.name       = "Name must be at least 2 characters";
    if (!form.price || Number(form.price) <= 0) errs.price = "Enter a valid price";
    if (form.stock === "" || Number(form.stock) < 0) errs.stock = "Stock must be 0 or more";
    if (!form.moq || Number(form.moq) < 1) errs.moq = "Minimum order quantity must be at least 1";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const openCreate = () => {
    setForm({ ...initialForm, categoryId: categories[0]?.id ?? "" });
    setFormErrors({});
    setShowForm(true);
  };

  const openEdit = (product: ProductRecord) => {
    setForm({
      id:          product.id,
      categoryId:  product.category.id,
      name:        product.name,
      description: product.description ?? "",
      price:       product.price.toString(),
      unit:        product.unit,
      stock:       product.stock.toString(),
      moq:         product.moq.toString(),
    });
    setFormErrors({});
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setForm(initialForm); setFormErrors({}); };

  // ── Submit ─────────────────────────────────────────────────────────────
  const submitProduct = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        categoryId:  form.categoryId,
        name:        form.name.trim(),
        description: form.description.trim(),
        price:       Number(form.price),
        unit:        form.unit,
        stock:       Number(form.stock),
        moq:         Number(form.moq),
      };
      if (form.id) {
        await apiRequest(`/products/${form.id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("success", "Product updated successfully.");
      } else {
        await apiRequest("/products", { method: "POST", body: JSON.stringify(payload) });
        showToast("success", "Product created and added to inventory.");
      }
      closeForm();
      await loadInventory();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Deactivate ─────────────────────────────────────────────────────────
  const confirmDeactivate = async () => {
    if (!confirmTarget) return;
    setDeactivating(true);
    try {
      await apiRequest(`/products/${confirmTarget.id}`, { method: "DELETE" });
      showToast("success", `"${confirmTarget.name}" has been deactivated.`);
      setConfirmTarget(null);
      await loadInventory();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to deactivate product.");
    } finally {
      setDeactivating(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────────────────────
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/products/${deleteTarget.id}/hard`, { method: "DELETE" });
      showToast("success", `"${deleteTarget.name}" has been permanently deleted.`);
      setDeleteTarget(null);
      await loadInventory();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to delete product. It may be linked to existing orders.");
    } finally {
      setDeleting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl px-5 py-4 text-sm font-semibold shadow-xl ${
            toast.type === "success" ? "app-alert-success" : "app-alert-error"
          }`}
          style={{ animation: "fadeInUp 0.3s ease both", minWidth: 280 }}
        >
          {toast.msg}
          <button onClick={() => setToast(null)} className="ml-2 opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">
            Inventory Board
          </h1>
          <p className="mt-2 text-sm app-text-muted">
            Create, edit, and manage live products backed by your database inventory.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="h-11 rounded-full px-5 font-semibold"
            onClick={() => setShowCategories(true)}
          >
            <Tag className="mr-2 h-4 w-4" />
            Manage Categories
          </Button>
          <Button
            className="h-11 rounded-full px-5 font-semibold"
            onClick={openCreate}
            style={{ background: "var(--color-primary)", color: "#fff" }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add product
          </Button>
        </div>
      </div>

      {/* Search + product list */}
      <Card className="app-surface border-0">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-xl">
              Live stock{" "}
              <span className="ml-2 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-sm font-normal app-text-muted">
                {filtered.length}
              </span>
            </CardTitle>
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, categories…"
                className="app-input h-10 rounded-full pl-11"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <Package className="h-12 w-12 app-text-muted" />
              <p className="text-base font-semibold text-foreground">No products found</p>
              <p className="text-sm app-text-muted">
                {query ? "Try a different search term." : "Click “Add product” to create your first product."}
              </p>
              {!query && (
                <Button
                  className="mt-2 rounded-full px-5"
                  style={{ background: "var(--color-primary)", color: "#fff" }}
                  onClick={openCreate}
                >
                  <Plus className="mr-2 h-4 w-4" /> Add your first product
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[var(--line-soft)]">
              {/* Table header */}
              <div className="hidden pb-3 lg:grid lg:grid-cols-[1.4fr_0.7fr_0.7fr_0.6fr_0.5fr_auto] lg:items-center lg:gap-4">
                {["Product", "Available", "Reserved", "MOQ", "Status", ""].map((h) => (
                  <p key={h} className="text-xs font-semibold uppercase tracking-wider app-text-muted">{h}</p>
                ))}
              </div>

              {filtered.map((item) => {
                const isLow = item.stock <= item.reservedStock;
                return (
                  <div
                    key={item.id}
                    className="grid gap-4 py-5 lg:grid-cols-[1.4fr_0.7fr_0.7fr_0.6fr_0.5fr_auto] lg:items-center"
                  >
                    {/* Name + meta */}
                    <div>
                      <p className="font-semibold text-foreground">{item.name}</p>
                      <p className="text-sm app-text-muted">
                        {item.category.name} · ${item.price.toFixed(2)} / {item.unit}
                      </p>
                      {item.description && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-1">{item.description}</p>
                      )}
                    </div>

                    {/* Available */}
                    <div>
                      <p className="text-xs uppercase tracking-wider app-text-muted lg:hidden">Available</p>
                      <p className="text-xl font-bold text-foreground">
                        {item.stock}
                        <span className="ml-0.5 text-sm font-normal app-text-muted">{item.unit}</span>
                      </p>
                    </div>

                    {/* Reserved */}
                    <div>
                      <p className="text-xs uppercase tracking-wider app-text-muted lg:hidden">Reserved</p>
                      <p className="text-xl font-bold text-foreground">
                        {item.reservedStock}
                        <span className="ml-0.5 text-sm font-normal app-text-muted">{item.unit}</span>
                      </p>
                    </div>

                    {/* MOQ */}
                    <div>
                      <p className="text-xs uppercase tracking-wider app-text-muted lg:hidden">MOQ</p>
                      <p className="text-xl font-bold text-foreground">{item.moq}</p>
                    </div>

                    {/* Status badge */}
                    <div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          isLow ? "badge-warning" : "badge-success"
                        }`}
                      >
                        {isLow ? "Reorder" : "Healthy"}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEdit(item)}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-bold text-foreground transition hover:bg-[var(--color-primary-soft)]"
                        style={{ transition: "all 0.15s ease" }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setConfirmTarget(item)}
                        className="rounded-xl border border-[var(--line)] px-3.5 py-2 text-xs font-bold transition"
                        style={{ color: "#F59E0B", background: "rgba(245,158,11,0.06)" }}
                      >
                        Deactivate
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-xl border border-[var(--line)] px-3.5 py-2 text-xs font-bold transition"
                        style={{ color: "#EF4444", background: "rgba(239,68,68,0.06)" }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Add / Edit Modal ─────────────────────────────────────────────── */}
      {showForm && (
        <Modal onClose={closeForm}>
          <div className="px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
            {/* Modal header */}
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="font-['Manrope',sans-serif] text-2xl font-extrabold text-foreground">
                  {form.id ? "Edit product" : "Add new product"}
                </h2>
                <p className="mt-1 text-sm app-text-muted">
                  {form.id
                    ? "Update product details, price, or stock levels."
                    : "Fill in the details to add a new product to your inventory."}
                </p>
              </div>
              <button
                onClick={closeForm}
                className="rounded-full border border-[var(--line)] p-2 app-text-muted transition hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form grid */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" error={formErrors.categoryId}>
                <select
                  value={form.categoryId}
                  onChange={(e) => set("categoryId", e.target.value)}
                  className="app-input app-select h-12 w-full rounded-2xl px-4 text-sm"
                >
                  <option value="">Select category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>

              <Field label="Product name" error={formErrors.name}>
                <Input
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="e.g. Green Peppers"
                  className="app-input h-12 rounded-2xl"
                />
              </Field>

              <Field label="Description" error={formErrors.description}>
                <Input
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Brief product note (optional)"
                  className="app-input h-12 rounded-2xl sm:col-span-2"
                />
              </Field>

              <Field label="Price per unit ($)" error={formErrors.price}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => set("price", e.target.value)}
                  placeholder="0.00"
                  className="app-input h-12 rounded-2xl"
                />
              </Field>

              <Field label="Unit" error={formErrors.unit}>
                <select
                  value={form.unit}
                  onChange={(e) => set("unit", e.target.value)}
                  className="app-input app-select h-12 w-full rounded-2xl px-4 text-sm"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </Field>

              <Field label="Stock quantity" error={formErrors.stock}>
                <Input
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => set("stock", e.target.value)}
                  placeholder="0"
                  className="app-input h-12 rounded-2xl"
                />
              </Field>

              <Field label="Min. order qty (MOQ)" error={formErrors.moq}>
                <Input
                  type="number"
                  min="1"
                  value={form.moq}
                  onChange={(e) => set("moq", e.target.value)}
                  placeholder="1"
                  className="app-input h-12 rounded-2xl"
                />
              </Field>
            </div>

            {/* Actions */}
            <div className="mt-6 flex gap-3">
              <Button
                onClick={() => void submitProduct()}
                disabled={submitting}
                className="h-12 flex-1 rounded-2xl font-bold"
                style={{ background: "var(--color-primary)", color: "#fff" }}
              >
                {submitting
                  ? (form.id ? "Saving…" : "Creating…")
                  : (form.id ? "Save changes" : "Create product")}
              </Button>
              <Button
                variant="outline"
                onClick={closeForm}
                className="h-12 rounded-2xl px-6"
              >
                Cancel
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Manage Categories Modal ─────────────────────────────────────── */}
      {showCategories && (
        <ManageCategoriesModal
          categories={categories}
          onClose={() => setShowCategories(false)}
          onRefresh={loadInventory}
          showToast={showToast}
        />
      )}

      {/* ── Deactivate Confirmation Modal ────────────────────────────────── */}
      {confirmTarget && (
        <Modal onClose={() => setConfirmTarget(null)}>
          <div className="px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-[rgba(239,68,68,0.12)] p-3">
                <AlertTriangle className="h-6 w-6 text-red-500" />
              </div>
              <div className="flex-1">
                <h2 className="font-['Manrope',sans-serif] text-xl font-extrabold text-foreground">
                  Deactivate product?
                </h2>
                <p className="mt-2 text-sm app-text-muted">
                  <strong className="text-foreground">{confirmTarget.name}</strong> will no longer
                  be visible to clients or available for new orders. Existing orders are not affected.
                </p>
                <div className="mt-4 rounded-2xl bg-[var(--surface-muted)] px-4 py-3 text-sm">
                  <p className="app-text-muted">
                    Current stock:{" "}
                    <strong className="text-foreground">
                      {confirmTarget.stock} {confirmTarget.unit}
                    </strong>
                    {confirmTarget.reservedStock > 0 && (
                      <> · Reserved: <strong className="text-foreground">{confirmTarget.reservedStock} {confirmTarget.unit}</strong></>
                    )}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => void confirmDeactivate()}
                disabled={deactivating}
                className="h-11 flex-1 rounded-2xl font-bold text-sm transition"
                style={{ background: "#EF4444", color: "#fff", opacity: deactivating ? 0.6 : 1 }}
              >
                {deactivating ? "Deactivating…" : "Yes, deactivate"}
              </button>
              <Button
                variant="outline"
                onClick={() => setConfirmTarget(null)}
                className="h-11 rounded-2xl px-6"
              >
                Cancel
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Delete Confirmation Modal ────────────────────────────────────── */}
      {deleteTarget && (
        <Modal onClose={() => setDeleteTarget(null)}>
          <div className="px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-[rgba(239,68,68,0.12)] p-3">
                <AlertTriangle className="h-6 w-6 text-red-500" />
              </div>
              <div className="flex-1">
                <h2 className="font-['Manrope',sans-serif] text-xl font-extrabold text-foreground">
                  Permanently delete product?
                </h2>
                <p className="mt-2 text-sm app-text-muted">
                  <strong className="text-foreground">{deleteTarget.name}</strong> will be permanently removed from the system. This action cannot be undone. If this product is linked to existing orders, the deletion will fail.
                </p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="h-11 flex-1 rounded-2xl font-bold text-sm transition"
                style={{ background: "#EF4444", color: "#fff", opacity: deleting ? 0.6 : 1 }}
              >
                {deleting ? "Deleting…" : "Yes, delete permanently"}
              </button>
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-2xl px-6"
              >
                Cancel
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
