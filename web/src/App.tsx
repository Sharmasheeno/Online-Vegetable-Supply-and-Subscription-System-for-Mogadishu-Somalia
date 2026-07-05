import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Users,
  UtensilsCrossed,
} from "lucide-react";

import { DashboardLayout } from "./layouts/DashboardLayout";
import Landing from "./pages/Landing";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import ForgotPassword from "./pages/auth/ForgotPassword";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminFinancials from "./pages/admin/AdminFinancials";
import AdminSettings from "./pages/admin/AdminSettings";
import SupplierDashboard from "./pages/supplier/SupplierDashboard";
import SupplierInventory from "./pages/supplier/SupplierInventory";
import SupplierOrders from "./pages/supplier/SupplierOrders";
import SupplierSubscribers from "./pages/supplier/SupplierSubscribers";
import SupplierRestaurants from "./pages/supplier/SupplierRestaurants";
import RestaurantDashboard from "./pages/restaurant/RestaurantDashboard";
import RestaurantCatalog from "./pages/restaurant/RestaurantCatalog";
import RestaurantCart from "./pages/restaurant/RestaurantCart";
import RestaurantOrders from "./pages/restaurant/RestaurantOrders";
import RestaurantSubscriptions from "./pages/restaurant/RestaurantSubscriptions";
import MobileAppNotice from "./pages/MobileAppNotice";
import { getDashboardPath, getStoredRole, type UserRole } from "./lib/session";

type SidebarItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  description: string;
};

const adminMenu: SidebarItem[] = [
  { name: "Overview", href: "/admin/dashboard", icon: LayoutDashboard, description: "Marketplace pulse" },
  { name: "Users", href: "/admin/users", icon: Users, description: "Approvals and roles" },
  { name: "Financials", href: "/admin/financials", icon: Activity, description: "Revenue and payouts" },
  { name: "Settings", href: "/admin/settings", icon: Settings, description: "Platform controls" },
];

const supplierMenu: SidebarItem[] = [
  { name: "Dashboard", href: "/supplier/dashboard", icon: LayoutDashboard, description: "Operations overview" },
  { name: "Inventory", href: "/supplier/inventory", icon: Package, description: "Stock and reserves" },
  { name: "Orders", href: "/supplier/orders", icon: ClipboardList, description: "Packing and dispatch" },
  { name: "Subscribers", href: "/supplier/subscribers", icon: BarChart3, description: "Client health" },
  { name: "Business Clients", href: "/supplier/restaurants", icon: UtensilsCrossed, description: "Manage client accounts" },
];

const restaurantMenu: SidebarItem[] = [
  { name: "Dashboard", href: "/restaurant/dashboard", icon: LayoutDashboard, description: "Your operations" },
  { name: "Catalog", href: "/restaurant/catalog", icon: Package, description: "Browse fresh produce" },
  { name: "Cart", href: "/restaurant/cart", icon: ShoppingCart, description: "Checkout & payment" },
  { name: "Orders", href: "/restaurant/orders", icon: ClipboardList, description: "Order history & invoices" },
  { name: "Subscriptions", href: "/restaurant/subscriptions", icon: CalendarClock, description: "Recurring plans" },
];

function ProtectedRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const role = getStoredRole();
  if (!role) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(role)) return <Navigate to={getDashboardPath(role)} replace />;
  return <Outlet />;
}

function App() {
  const defaultPath = getDashboardPath(getStoredRole());

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Admin */}
        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
          <Route path="/admin" element={<DashboardLayout role="ADMIN" menu={adminMenu} />}>
            <Route path="dashboard" element={<AdminOverview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="financials" element={<AdminFinancials />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        {/* Supplier */}
        <Route element={<ProtectedRoute allowedRoles={["SUPPLIER"]} />}>
          <Route path="/supplier" element={<DashboardLayout role="SUPPLIER" menu={supplierMenu} />}>
            <Route path="dashboard" element={<SupplierDashboard />} />
            <Route path="inventory" element={<SupplierInventory />} />
            <Route path="orders" element={<SupplierOrders />} />
            <Route path="subscribers" element={<SupplierSubscribers />} />
            <Route path="restaurants" element={<SupplierRestaurants />} />
          </Route>
        </Route>

        {/* Restaurant — now fully on web */}
        <Route element={<ProtectedRoute allowedRoles={["RESTAURANT"]} />}>
          <Route path="/restaurant" element={<DashboardLayout role="RESTAURANT" menu={restaurantMenu} />}>
            <Route path="dashboard" element={<RestaurantDashboard />} />
            <Route path="catalog" element={<RestaurantCatalog />} />
            <Route path="cart" element={<RestaurantCart />} />
            <Route path="orders" element={<RestaurantOrders />} />
            <Route path="subscriptions" element={<RestaurantSubscriptions />} />
          </Route>
        </Route>

        {/* Delivery Agent: still mobile-only */}
        <Route element={<ProtectedRoute allowedRoles={["DELIVERY_AGENT"]} />}>
          <Route path="/mobile-notice" element={<MobileAppNotice />} />
        </Route>

        <Route path="*" element={<Navigate to={defaultPath} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
