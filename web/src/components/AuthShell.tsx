import type { ReactNode } from "react";
import { Leaf, ShieldCheck, Truck, Warehouse } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

type AuthShellProps = {
  title: string;
  subtitle: string;
  eyebrow: string;
  children: ReactNode;
};

const highlights = [
  {
    title: "Cold-chain ready",
    description: "Dispatch planning built for early-morning produce routes across Mogadishu.",
    icon: Truck,
  },
  {
    title: "Supplier controls",
    description: "Track reserved stock, packing waves, and subscriber churn in one place.",
    icon: Warehouse,
  },
  {
    title: "Secure account flows",
    description: "Role-aware access, password recovery, and seeded local test credentials.",
    icon: ShieldCheck,
  },
];

export function AuthShell({ title, subtitle, eyebrow, children }: AuthShellProps) {
  return (
    <div className="app-shell relative min-h-screen overflow-hidden px-4 py-8 text-foreground">
      <div className="relative mx-auto flex max-w-7xl justify-end pb-4">
        <ThemeToggle />
      </div>
      <div className="relative mx-auto grid min-h-[calc(100vh-6rem)] max-w-7xl gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="app-auth-panel flex flex-col justify-between rounded-[32px] px-8 py-8 sm:px-10">
          <div>
            <div className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/12 px-4 py-2 text-sm font-semibold uppercase tracking-[0.18em] text-white">
              <Leaf className="h-4 w-4" />
              FreshSupply
            </div>
            <div className="mt-10 max-w-xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-white/70">{eyebrow}</p>
              <h1 className="mt-4 font-['Manrope',sans-serif] text-4xl font-extrabold leading-tight text-white sm:text-5xl">{title}</h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-white/75">{subtitle}</p>
            </div>
          </div>

          <div className="mt-12 grid gap-4">
            {highlights.map((item) => (
              <div key={item.title} className="app-sidebar-card rounded-3xl px-5 py-4 backdrop-blur">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-white/12 p-3">
                    <item.icon className="h-5 w-5 text-white/90" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-sm leading-6 text-white/70">{item.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex items-center">
          <div className="app-auth-form-card w-full rounded-[32px] p-6 sm:p-8">{children}</div>
        </section>
      </div>
    </div>
  );
}
