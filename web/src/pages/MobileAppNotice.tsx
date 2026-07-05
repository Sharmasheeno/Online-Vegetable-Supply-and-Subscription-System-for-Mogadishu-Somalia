import { useNavigate } from "react-router-dom";
import { Leaf, Smartphone, ShoppingBag, CalendarClock, Truck, CreditCard, LogOut } from "lucide-react";
import { clearSession, getStoredRole } from "../lib/session";

const roleFeatures: Record<string, { label: string; icon: React.ElementType; features: string[] }> = {
  RESTAURANT: {
    label: "Restaurant Owner",
    icon: ShoppingBag,
    features: [
      "Browse the live produce catalog",
      "Add items to cart and checkout",
      "Pay via EVC Plus or e-Dahab (STK push)",
      "Create daily, weekly, or bi-weekly subscriptions",
      "Pause or resume recurring produce plans",
      "Track order and delivery status in real-time",
      "View invoices and monthly spend reports",
    ],
  },
  DELIVERY_AGENT: {
    label: "Delivery Agent",
    icon: Truck,
    features: [
      "View all assigned delivery routes",
      "Mark orders as picked up, in transit, and delivered",
      "Copy restaurant address and contact phone",
      "Track route progress with visual status steps",
      "Filter active vs completed deliveries",
      "Access delivery history",
    ],
  },
};

export default function MobileAppNotice() {
  const navigate = useNavigate();
  const role = getStoredRole();
  const config = roleFeatures[role ?? ""] ?? roleFeatures.RESTAURANT;
  const RoleIcon = config.icon;

  const handleSignOut = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_60%_0%,rgba(255,87,34,0.06),transparent_45%),linear-gradient(180deg,#F9F8F5_0%,#F5F4F1_100%)] px-6 py-12">
      <div className="w-full max-w-lg">

        {/* Logo */}
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600">
            <Leaf className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="font-['Manrope',sans-serif] text-xl font-extrabold text-slate-900">FreshSupply</p>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Mogadishu</p>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-[32px] border border-white/80 bg-white/90 p-8 shadow-[0_30px_80px_rgba(15,23,42,0.08)] backdrop-blur">

          {/* Role badge */}
          <div className="inline-flex items-center gap-2 rounded-full bg-violet-100 px-4 py-2 text-sm font-bold text-violet-700">
            <Smartphone className="h-4 w-4" />
            Mobile app — {config.label}
          </div>

          {/* Heading */}
          <h1 className="mt-5 font-['Manrope',sans-serif] text-3xl font-extrabold text-slate-900">
            Your workspace lives in the FreshSupply mobile app.
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            The <strong>{config.label}</strong> role is designed for the Flutter mobile app — built for real-time ordering, GPS tracking, and on-the-go route management. This web portal serves <strong>Admin</strong> and <strong>Supplier</strong> users only.
          </p>

          {/* Feature list */}
          <div className="mt-6 rounded-[24px] bg-slate-50 p-5">
            <div className="mb-3 flex items-center gap-2">
              <RoleIcon className="h-4 w-4 text-violet-600" />
              <p className="text-sm font-bold text-slate-800">Your app features</p>
            </div>
            <ul className="space-y-2">
              {config.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-violet-500" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          {/* Payment info for restaurant */}
          {role === "RESTAURANT" ? (
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-emerald-50 px-4 py-3">
              <CreditCard className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-700" />
              <p className="text-sm text-emerald-800">
                Payments are processed via <strong>EVC Plus</strong> and <strong>e-Dahab</strong> — you receive a USSD PIN prompt directly on your phone when checking out.
              </p>
            </div>
          ) : null}

          {/* Subscriptions info for restaurant */}
          {role === "RESTAURANT" ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-blue-50 px-4 py-3">
              <CalendarClock className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-700" />
              <p className="text-sm text-blue-800">
                Set up <strong>Daily</strong>, <strong>Weekly</strong>, or <strong>Bi-weekly</strong> produce subscriptions — produce is reserved in the supplier's warehouse and delivered automatically.
              </p>
            </div>
          ) : null}

          {/* How to get the app */}
          <div className="mt-6 rounded-[24px] border-2 border-dashed border-slate-200 p-5 text-center">
            <Smartphone className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 font-semibold text-slate-800">Open the FreshSupply mobile app</p>
            <p className="mt-1 text-sm text-slate-500">
              Run the Flutter app on your Android or iOS device. Use the same credentials you just logged in with.
            </p>
            <div className="mt-4 rounded-xl bg-slate-100 px-4 py-2 font-mono text-sm text-slate-700">
              flutter run
            </div>
          </div>

          {/* Sign out */}
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out and return to login
          </button>
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-slate-500">
          Web portal is for <strong>Admin</strong> and <strong>Supplier</strong> accounts only ·{" "}
          <span className="text-violet-600">Restaurant</span> and{" "}
          <span className="text-violet-600">Delivery Agent</span> use the Flutter mobile app
        </p>
      </div>
    </div>
  );
}
