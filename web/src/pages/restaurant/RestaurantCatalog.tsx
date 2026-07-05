import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Search, ShoppingCart } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";

type CategoryRecord = {
  id: string;
  name: string;
};

type ProductRecord = {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  unit: string;
  stock: number;
  reservedStock: number;
  moq: number;
  isActive: boolean;
  category: { id: string; name: string };
  supplier: { businessName: string };
};

type CartItem = {
  id: string;
  quantity: number;
  product: { id: string; name: string; price: number; unit: string };
};

type CartResponse = {
  id: string;
  items: CartItem[];
};

export default function RestaurantCatalog() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [catData, prodData, cartData] = await Promise.all([
        apiRequest<CategoryRecord[]>("/products/categories"),
        apiRequest<ProductRecord[]>("/products?activeOnly=true"),
        apiRequest<CartResponse>("/cart/me").catch(() => ({ id: "", items: [] })),
      ]);
      setCategories(catData);
      setProducts(prodData);
      setCart(cartData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const filtered = useMemo(() => {
    return products.filter((product) => {
      const matchesQuery = `${product.name} ${product.category.name} ${product.description ?? ""}`.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = !selectedCategory || product.category.id === selectedCategory;
      return matchesQuery && matchesCategory;
    });
  }, [products, query, selectedCategory]);

  const cartQty = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart?.items ?? []) {
      map[item.product.id] = item.quantity;
    }
    return map;
  }, [cart]);

  const cartItemMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of cart?.items ?? []) {
      map[item.product.id] = item.id;
    }
    return map;
  }, [cart]);

  const cartCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  const addToCart = async (productId: string, currentQty: number) => {
    setCartLoading((prev) => ({ ...prev, [productId]: true }));
    setError("");
    setSuccess("");
    try {
      const itemId = cartItemMap[productId];
      if (itemId) {
        await apiRequest(`/cart/items/${itemId}`, {
          method: "PUT",
          body: JSON.stringify({ quantity: currentQty + 1 }),
        });
      } else {
        await apiRequest("/cart/items", {
          method: "POST",
          body: JSON.stringify({ productId, quantity: 1 }),
        });
      }
      const updated = await apiRequest<CartResponse>("/cart/me");
      setCart(updated);
      setSuccess("Added to cart.");
      setTimeout(() => setSuccess(""), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update cart.");
    } finally {
      setCartLoading((prev) => ({ ...prev, [productId]: false }));
    }
  };

  const removeFromCart = async (productId: string, currentQty: number) => {
    setCartLoading((prev) => ({ ...prev, [productId]: true }));
    setError("");
    try {
      const itemId = cartItemMap[productId];
      if (!itemId) return;
      if (currentQty <= 1) {
        await apiRequest(`/cart/items/${itemId}`, { method: "DELETE" });
      } else {
        await apiRequest(`/cart/items/${itemId}`, {
          method: "PUT",
          body: JSON.stringify({ quantity: currentQty - 1 }),
        });
      }
      const updated = await apiRequest<CartResponse>("/cart/me");
      setCart(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update cart.");
    } finally {
      setCartLoading((prev) => ({ ...prev, [productId]: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Produce catalog</h1>
          <p className="mt-2 text-sm app-text-muted">Browse fresh vegetables from verified suppliers. Add to cart, then checkout.</p>
        </div>
        <Link to="/restaurant/cart">
          <Button className="rounded-full px-5">
            <ShoppingCart className="mr-2 h-4 w-4" />
            View cart {cartCount > 0 ? `(${cartCount})` : ""}
          </Button>
        </Link>
      </div>

      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {success ? <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div> : null}

      <Card className="app-surface border-0">
        <CardHeader>
          <CardTitle className="text-xl">Filter & search</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 app-text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tomatoes, onions, herbs..."
              className="app-input h-12 rounded-full pl-11"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="app-input h-12 rounded-full px-4 text-sm md:w-56"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {loading ? <div className="text-sm app-text-muted">Loading products...</div> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((product) => {
          const qty = cartQty[product.id] ?? 0;
          const available = product.stock - product.reservedStock;
          const busy = cartLoading[product.id];

          return (
            <Card key={product.id} className="app-surface border-0">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">{product.name}</p>
                    <p className="mt-1 text-sm app-text-muted">{product.category.name} · {product.supplier.businessName}</p>
                    {product.description ? (
                      <p className="mt-2 text-sm text-foreground">{product.description}</p>
                    ) : null}
                  </div>
                  <Badge className={available > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}>
                    {available > 0 ? `${available} ${product.unit} left` : "Out of stock"}
                  </Badge>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-foreground">${product.price.toFixed(2)}</p>
                    <p className="text-xs app-text-muted">per {product.unit} · MOQ: {product.moq}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void removeFromCart(product.id, qty)}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-transparent text-foreground transition hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center font-bold text-foreground">{qty}</span>
                      </>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy || available <= 0}
                      onClick={() => void addToCart(product.id, qty)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#205f3b] text-white transition hover:bg-[#173429] disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {!loading && filtered.length === 0 ? (
        <div className="rounded-2xl bg-slate-50 px-6 py-10 text-center">
          <p className="text-base font-semibold text-foreground">No products found</p>
          <p className="mt-2 text-sm app-text-muted">Try a different search or category filter.</p>
        </div>
      ) : null}
    </div>
  );
}
