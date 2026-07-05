import { useMemo, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Leaf, LogOut, Menu, Monitor, X } from "lucide-react";
import { clearSession } from "../lib/session";
import { ThemeToggle } from "../components/ThemeToggle";
import { NotificationPanel } from "../components/NotificationPanel";

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ElementType;
  description: string;
}

type Role = "ADMIN" | "SUPPLIER" | "RESTAURANT";

const roleLabel: Record<Role, string> = {
  ADMIN: "Admin control room",
  SUPPLIER: "Supplier operations",
  RESTAURANT: "Restaurant portal",
};

const roleDescription: Record<Role, string> = {
  ADMIN: "Manage all users, platform revenue, supplier approvals, and system-wide settings.",
  SUPPLIER: "Control inventory, fulfill orders, assign delivery agents, and track subscriber health.",
  RESTAURANT: "Browse fresh produce, manage subscriptions, track orders, and handle payments.",
};

export function DashboardLayout({ role, menu }: { role: Role; menu: SidebarItem[] }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pageMeta = useMemo(
    () => menu.find((item) => location.pathname.startsWith(item.href)) ?? menu[0],
    [location.pathname, menu],
  );

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <div className="app-shell min-h-screen text-foreground">
      <div className="flex min-h-screen">
        {/* Mobile overlay */}
        <div
          className={`fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-sm transition md:hidden ${
            sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          onClick={() => setSidebarOpen(false)}
        />

        {/* Sidebar */}
        <aside
          className={`app-sidebar fixed inset-y-0 left-0 z-50 flex w-[290px] flex-col px-5 py-6 shadow-[0_24px_70px_rgba(5,12,24,0.34)] transition-transform md:static md:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Logo */}
          <div className="flex items-center justify-between">
            <Link to={menu[0].href} className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--soft-accent)]">
                <Leaf className="h-6 w-6 text-[var(--sidebar-active-text)]" />
              </div>
              <div>
                <p className="font-['Manrope',sans-serif] text-xl font-extrabold">FreshSupply</p>
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--sidebar-muted)]">Mogadishu</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-full border border-[var(--sidebar-border)] p-2 text-[var(--sidebar-text)] md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Workspace card */}
          <div className="app-sidebar-card mt-8 rounded-[28px] p-4">
            {/* Web platform badge */}
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.15em] sidebar-badge-web">
              <Monitor className="h-3 w-3" />
              Web portal
            </div>
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--sidebar-muted)]">Workspace</p>
            <p className="mt-2 text-xl font-semibold text-[var(--sidebar-text)]">{roleLabel[role]}</p>
            <p className="mt-2 text-sm leading-6 text-[var(--sidebar-muted)]">
              {roleDescription[role]}
            </p>
          </div>

          {/* Nav links */}
          <nav className="mt-8 space-y-2">
            {menu.map((item) => {
              const isActive = location.pathname.startsWith(item.href);
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`group flex items-center gap-3 rounded-2xl px-4 py-3 transition ${
                    isActive
                      ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)]"
                      : "hover:bg-[var(--sidebar-card-hover)]"
                  }`}
                >
                  <div className={`rounded-xl p-2 ${isActive ? "nav-icon-active" : "nav-icon-inactive"}`}>
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className={`text-xs ${isActive ? "text-[var(--text-muted)]" : "text-[var(--sidebar-muted)]"}`}>
                      {item.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Sign out */}
          <div className="mt-auto pt-8">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-2xl border border-[var(--sidebar-border)] px-4 py-3 text-left text-[var(--sidebar-text)] transition hover:bg-[var(--sidebar-card-hover)]"
            >
              <LogOut className="h-4 w-4" />
              <span className="font-semibold">Sign out</span>
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 px-4 pt-4 sm:px-6 lg:px-8">
            <div className="app-surface rounded-[28px] px-5 py-3.5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    className="app-surface-strong rounded-full p-2 text-foreground md:hidden"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] app-text-muted">
                      {roleLabel[role]}
                    </p>
                    <h1 className="font-['Manrope',sans-serif] text-xl font-extrabold text-foreground leading-tight">
                      {pageMeta.name}
                    </h1>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <ThemeToggle />
                  <NotificationPanel />
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
