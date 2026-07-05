import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { apiRequest } from "../../lib/api";

type CartItem = {
  id: string;
  quantity: number;
  product: { id: string; name: string; price: number; unit: string; category: { name: string } };
};

type CartResponse = {
  id: string;
  items: CartItem[];
};

type OrderResponse = {
  id: string;
  referenceCode: string;
  totalAmount: number;
  payments: Array<{ id: string; amount: number; gateway: string; status: string }>;
};

export default function RestaurantCart() {
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [gateway, setGateway] = useState<"EVC_PLUS" | "EDAHAB">("EVC_PLUS");
  const [phone, setPhone] = useState("");
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);
  const navigate = useNavigate();

  const loadCart = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<CartResponse>("/cart/me");
      setCart(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cart.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCart(); }, [loadCart]);

  const total = cart?.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) ?? 0;

  const updateQty = async (itemId: string, qty: number) => {
    setError("");
    try {
      if (qty <= 0) {
        await apiRequest(`/cart/items/${itemId}`, { method: "DELETE" });
      } else {
        await apiRequest(`/cart/items/${itemId}`, {
          method: "PUT",
          body: JSON.stringify({ quantity: qty }),
        });
      }
      await loadCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update cart.");
    }
  };

  const clearCart = async () => {
    if (!window.confirm("Clear all items from your cart?")) return;
    setError("");
    try {
      await apiRequest("/cart/me", { method: "DELETE" });
      await loadCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear cart.");
    }
  };

  const checkout = async () => {
    if (!cart || cart.items.length === 0) return;
    if (!phone.trim()) {
      setError("Enter the mobile number to receive the payment prompt.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const items = cart.items.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      }));

      const order = await apiRequest<OrderResponse>("/orders", {
        method: "POST",
        body: JSON.stringify({ gateway, phoneUsed: phone, items }),
      });

      let paymentMsg = `An STK push has been sent to ${phone}. Enter your PIN to complete payment.`;
      const paymentId = order.payments[0]?.id;
      
      let finalOrder = order;

      if (paymentId) {
        try {
          await apiRequest("/payments/request", {
            method: "POST",
            body: JSON.stringify({ paymentId }),
          });
        } catch (paymentErr) {
          console.error("Payment request failed:", paymentErr);
          paymentMsg = paymentErr instanceof Error ? paymentErr.message : "Payment request failed.";
        }
        
        try {
          const ordersList = await apiRequest<OrderResponse[]>("/orders/me");
          const updatedOrder = ordersList.find((o) => o.id === order.id);
          if (updatedOrder) {
            finalOrder = updatedOrder;
          }
        } catch (e) {}
      }

      setPlacedOrder(finalOrder);
      setSuccess(`Order ${finalOrder.referenceCode} placed! ${paymentMsg}`);

      await apiRequest("/cart/me", { method: "DELETE" }).catch(() => {});
      await loadCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="space-y-6">
        <Card className="app-surface border-0">
          <CardContent className="p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-700">
              <ShoppingCart className="h-8 w-8" />
            </div>
            <h2 className="mt-6 font-['Manrope',sans-serif] text-2xl font-extrabold text-foreground">Order placed!</h2>
            <p className="mt-3 text-sm leading-7 app-text-muted max-w-md mx-auto">{success}</p>
            <div className="mt-6 rounded-2xl bg-emerald-50 px-6 py-4 text-left">
              <p className="text-sm font-semibold text-foreground">Reference: {placedOrder.referenceCode}</p>
              <p className="mt-1 text-sm app-text-muted">Total: ${placedOrder.totalAmount.toFixed(2)} via {gateway.replace("_", " ")}</p>
              <p className="mt-1 text-sm app-text-muted">
                Payment status:{" "}
                <Badge className="ml-1 bg-amber-100 text-amber-700">
                  {placedOrder.payments[0]?.status ?? "PENDING"}
                </Badge>
              </p>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/restaurant/orders">
                <Button className="rounded-full px-5">View my orders</Button>
              </Link>
              <Link to="/restaurant/catalog">
                <Button variant="outline" className="rounded-full px-5">Continue shopping</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-['Manrope',sans-serif] text-3xl font-extrabold text-foreground">Your cart</h1>
          <p className="mt-2 text-sm app-text-muted">Review items, choose your mobile payment method, and checkout.</p>
        </div>
        <Link to="/restaurant/catalog">
          <Button variant="outline" className="rounded-full px-5">Continue shopping</Button>
        </Link>
      </div>

      {loading ? <div className="text-sm app-text-muted">Loading cart...</div> : null}
      {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      {!loading && cart ? (
        cart.items.length === 0 ? (
          <Card className="app-surface border-0">
            <CardContent className="px-6 py-16 text-center">
              <ShoppingCart className="mx-auto h-12 w-12 app-text-muted" />
              <p className="mt-4 font-semibold text-foreground">Your cart is empty</p>
              <p className="mt-2 text-sm app-text-muted">Go to the catalog to add fresh produce.</p>
              <Link to="/restaurant/catalog">
                <Button className="mt-6 rounded-full px-5">Browse catalog</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1fr_0.45fr]">
            <Card className="app-surface border-0">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl">Cart items ({cart.items.length})</CardTitle>
                <button
                  type="button"
                  onClick={() => void clearCart()}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-rose-600 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" /> Clear all
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                {cart.items.map((item) => (
                  <div key={item.id} className="app-soft-surface rounded-[28px] px-5 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">{item.product.name}</p>
                        <p className="text-sm app-text-muted">{item.product.category.name} · ${item.product.price.toFixed(2)} / {item.product.unit}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void updateQty(item.id, item.quantity - 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] transition hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-bold text-foreground">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => void updateQty(item.id, item.quantity + 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#205f3b] text-white transition hover:bg-[#173429]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="w-20 text-right font-semibold text-foreground">
                        ${(item.product.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card className="app-surface border-0">
                <CardHeader>
                  <CardTitle className="text-xl">Order summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {cart.items.map((item) => (
                      <div key={item.id} className="flex justify-between text-sm">
                        <span className="app-text-muted">{item.product.name} × {item.quantity}</span>
                        <span className="text-foreground">${(item.product.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[var(--line)] pt-3">
                    <div className="flex justify-between font-bold text-foreground">
                      <span>Total</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="app-surface border-0">
                <CardHeader>
                  <CardTitle className="text-xl">Payment method</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {(["EVC_PLUS", "EDAHAB"] as const).map((gw) => (
                      <button
                        key={gw}
                        type="button"
                        onClick={() => setGateway(gw)}
                        className={`rounded-2xl border-2 px-4 py-3 text-sm font-semibold transition ${
                          gateway === gw
                            ? "border-[#205f3b] bg-emerald-50 text-[#205f3b]"
                            : "border-[var(--line)] text-foreground hover:border-emerald-300"
                        }`}
                      >
                        {gw === "EVC_PLUS" ? "EVC Plus" : "e-Dahab"}
                      </button>
                    ))}
                  </div>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-foreground">Mobile number for PIN prompt</span>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0610000003"
                      className="app-input h-12 rounded-2xl"
                    />
                    <p className="text-xs app-text-muted">
                      You will receive a USSD push notification — enter your PIN to confirm ${total.toFixed(2)}.
                    </p>
                  </label>

                  <Button
                    onClick={() => void checkout()}
                    disabled={submitting || cart.items.length === 0}
                    className="h-12 w-full rounded-2xl text-base"
                  >
                    {submitting ? "Placing order..." : `Pay $${total.toFixed(2)} via ${gateway === "EVC_PLUS" ? "EVC Plus" : "e-Dahab"}`}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
