import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Leaf, Menu, X, UserPlus, Package, UtensilsCrossed,
  CalendarCheck, ShoppingCart, Truck, MapPin, CheckCircle,
  Users, ClipboardList, Phone, Mail, Globe, ArrowDown,
  ChevronDown, ChevronUp, Star,
} from "lucide-react";
import { ThemeToggle } from "../components/ThemeToggle";
import { API_BASE_URL } from "../lib/api";

// ── Keyframes & landing-specific motion — no color overrides, just motion
const MOTION_CSS = `
  /* Reveal — content visible by default; JS arms then fires */
  .lp-rev { transition: opacity .55s cubic-bezier(.16,1,.3,1), transform .55s cubic-bezier(.16,1,.3,1); }
  .lp-rev.arm { opacity: 0; transform: translateY(26px); }
  .lp-rev.in  { opacity: 1; transform: translateY(0); }
  .lp-rev.d1  { transition-delay: .08s; }
  .lp-rev.d2  { transition-delay: .17s; }
  .lp-rev.d3  { transition-delay: .26s; }
  .lp-rev.d4  { transition-delay: .35s; }
  .lp-rev.d5  { transition-delay: .44s; }
  @media (prefers-reduced-motion: reduce) {
    .lp-rev.arm { opacity: 1 !important; transform: none !important; transition: none !important; }
  }

  /* Hero floating orbs */
  @keyframes lp-float {
    0%,100% { transform: translateY(0) scale(1); opacity: .45; }
    50%      { transform: translateY(-20px) scale(1.06); opacity: .75; }
  }
  .lp-orb { position: absolute; border-radius: 50%; pointer-events: none; }
  .lp-orb-1 { width:110px;height:110px; top:12%;  left:5%;   background:rgba(255,87,34,.14);  animation:lp-float 7s ease-in-out infinite; }
  .lp-orb-2 { width: 60px;height: 60px; top:40%;  right:9%;  background:rgba(255,173,71,.12); animation:lp-float 9s ease-in-out infinite 1.3s; }
  .lp-orb-3 { width:150px;height:150px; bottom:16%;left:12%; background:rgba(255,87,34,.08);  animation:lp-float 8s ease-in-out infinite 2s; }
  .lp-orb-4 { width: 50px;height: 50px; top:60%;  right:20%; background:rgba(255,173,71,.10); animation:lp-float 6s ease-in-out infinite .7s; }
  .lp-orb-5 { width: 80px;height: 80px; bottom:30%;right:5%; background:rgba(255,87,34,.07);  animation:lp-float 10s ease-in-out infinite 2s; }
  @media (prefers-reduced-motion: reduce) { .lp-orb { animation: none !important; } }

  /* Scroll arrow */
  @keyframes lp-bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(9px)} }
  .lp-bounce { animation: lp-bounce 2s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .lp-bounce { animation: none; } }

  /* Navbar scroll */
  .lp-nav { transition: transform .28s ease, box-shadow .28s ease; }
  .lp-nav.hidden { transform: translateY(-100%); }

  /* Mobile drawer */
  @keyframes lp-drawer { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
  .lp-drawer { animation: lp-drawer .22s ease forwards; }

  /* Step & card lift */
  .lp-lift { transition: transform .22s ease, box-shadow .22s ease; }
  .lp-lift:hover { transform: translateY(-4px); box-shadow: 0 14px 40px rgba(0,0,0,.10); }

  /* Testimonial track */
  .lp-track { display: flex; transition: transform .45s cubic-bezier(.16,1,.3,1); }
  .lp-slide  { flex-shrink: 0; width: 100%; }

  /* FAQ */
  .lp-faq-body { max-height: 0; overflow: hidden; transition: max-height .36s cubic-bezier(.16,1,.3,1); }
  .lp-faq-body.open { max-height: 220px; }

  /* Supply chain nodes */
  .lp-chain { display:flex; align-items:center; gap:.875rem; flex-wrap:wrap; justify-content:center; }
  .lp-chain-node { flex:1; min-width:110px; max-width:150px; text-align:center;
    padding:1.25rem 1rem; border-radius:1rem;
    border: 1.5px solid var(--line); background: hsl(var(--card)); }
  .lp-chain-arrow { font-size:1.6rem; font-weight:800; color:hsl(var(--primary)); line-height:1; }

  /* Stat counter */
  @keyframes lp-stat { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
  .lp-stat-num { animation: lp-stat .5s ease both; }
  @media (prefers-reduced-motion: reduce) { .lp-stat-num { animation: none; } }
`;

// ── Scroll-reveal hook
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".lp-rev");
    els.forEach((el) => el.classList.add("arm"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.1 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

// ── Animated counter
function Counter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      let n = 0; const step = Math.ceil(target / 55);
      const t = setInterval(() => { n += step; if (n >= target) { setVal(target); clearInterval(t); } else setVal(n); }, 22);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  return <span ref={ref} className="lp-stat-num">{val.toLocaleString()}{suffix}</span>;
}

// ── Star rating
function Stars({ n }: { n: number }) {
  return (
    <span style={{ display: "flex", gap: 2 }}>
      {[1,2,3,4,5].map((i) => (
        <Star key={i} size={14}
          fill={i <= n ? "#f59e0b" : "none"}
          color={i <= n ? "#f59e0b" : "var(--line)"}
        />
      ))}
    </span>
  );
}

// ── Initial avatar circle using system surface + primary color
function Avatar({ label, size = 48 }: { label: string; size?: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 700, fontSize: size * 0.34,
      fontFamily: "'Manrope',sans-serif", flexShrink: 0,
    }}>{label}</div>
  );
}

// ─────────────────────────────────────────────────────────────
export default function Landing() {
  useReveal();

  // Inject motion keyframes once
  useEffect(() => {
    const id = "lp-motion-css";
    if (!document.getElementById(id)) {
      const s = document.createElement("style"); s.id = id; s.textContent = MOTION_CSS;
      document.head.appendChild(s);
    }
  }, []);

  // Navbar scroll
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    const h = () => {
      const y = window.scrollY;
      setScrolled(y > 60);
      setHidden(y > lastY.current && y > 120);
      lastY.current = y;
    };
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);

  const scrollTo = useCallback((id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Testimonial slider
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % 3), 4500);
    return () => clearInterval(t);
  }, []);

  // FAQ
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Contact form
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sent, setSent] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setSent(true);
    setTimeout(() => setSent(false), 4000);
    setForm({ name: "", email: "", subject: "", message: "" });
  };

  // Platform stats from DB
  const [stats, setStats] = useState({
    activeSuppliers: 0,
    partnerRestaurants: 0,
    ordersProcessed: 0,
    activeSubscriptions: 0,
  });
  useEffect(() => {
    fetch(`${API_BASE_URL}/stats/public`)
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((data) => setStats(data))
      .catch(() => { /* keep zeros – API may be offline */ });
  }, []);

  const navLinks = [
    { label: "About",        id: "about" },
    { label: "How It Works", id: "how" },
    { label: "Statistics",   id: "stats" },
    { label: "Suppliers",    id: "suppliers" },
    { label: "Benefits",     id: "benefits" },
    { label: "Testimonials", id: "testimonials" },
    { label: "Contact",      id: "contact" },
  ];

  const steps = [
    { icon: <UserPlus size={20} />,        title: "Supplier Registration",  desc: "Create your verified supplier account and list your farm or business." },
    { icon: <Package size={20} />,         title: "Product Listing",        desc: "Add vegetables with current prices, quantities, and availability." },
    { icon: <UtensilsCrossed size={20} />, title: "Restaurant Registration",desc: "Sign up, browse verified local suppliers, and build your network." },
    { icon: <CalendarCheck size={20} />,   title: "Subscription Selection", desc: "Choose a weekly or monthly vegetable supply plan for your kitchen." },
    { icon: <ShoppingCart size={20} />,    title: "Order Placement",        desc: "Confirm orders, set delivery dates, and track fulfilment in real time." },
    { icon: <Truck size={20} />,           title: "Delivery & Confirmation",desc: "Receive fresh produce at your door and confirm receipt on the platform." },
  ];

  const suppliers = [
    { initials: "HF", name: "Hassan Farm",             location: "Afgooye",     tags: ["Tomatoes","Onions","Peppers"],    stars: 5 },
    { initials: "BF", name: "Barwaaqo Farms",          location: "Kismayo",     tags: ["Leafy Greens","Herbs"],           stars: 4 },
    { initials: "HA", name: "Hiiraan Agricultural Co.",location: "Beledweyne",  tags: ["Root Vegetables"],               stars: 5 },
    { initials: "JV", name: "Jubba Valley Produce",    location: "Jilib",       tags: ["Cucumbers","Zucchini"],          stars: 4 },
  ];

  const restaurants = [
    { initials: "LR", name: "Laashin Restaurant", location: "Mogadishu, Hodan",   cuisine: "Somali Cuisine",    stars: 5 },
    { initials: "AB", name: "Al-Baraka Dining",   location: "Mogadishu, Wadajir", cuisine: "International",     stars: 4 },
    { initials: "KB", name: "Kulmiye Bites",      location: "Mogadishu, Bondhere",cuisine: "Fast Food",         stars: 4 },
    { initials: "XK", name: "Xoosh Kitchen",      location: "Kismayo",            cuisine: "Traditional Somali",stars: 5 },
  ];

  const testimonials = [
    { quote: "FreshSupply changed how we source vegetables. No more market runs every morning. Reliable, fresh, and always on time.", name: "Faadumo Ali",   role: "Owner, Laashin Restaurant", stars: 5 },
    { quote: "I now have stable restaurant clients who order consistently. Since joining, my revenue has more than doubled.", name: "Abdi Hassan",    role: "Supplier, Hassan Farm",     stars: 5 },
    { quote: "We set the subscription and forget it — vegetables arrive every week without fail. Our planning has never been this smooth.", name: "Mohamed Yusuf", role: "Manager, Kulmiye Bites",    stars: 5 },
  ];

  const faqs = [
    { q: "How do I register as a supplier?",                          a: "Click 'Join as a Supplier', fill in your business details, upload verification documents, and our team approves your account within 24 hours." },
    { q: "Can restaurants try the platform before subscribing?",      a: "Yes — restaurants can browse supplier catalogues and place individual orders before committing to a subscription plan." },
    { q: "How is delivery handled?",                                  a: "Suppliers coordinate deliveries through the platform. You set delivery windows and track status in real time. The system notifies you at each stage." },
    { q: "What vegetables are available?",                            a: "Tomatoes, onions, peppers, leafy greens, herbs, root vegetables, cucumbers, and more — depending on season and supplier availability in your region." },
    { q: "How do I cancel or change my subscription?",               a: "Pause, modify, or cancel your subscription at any time from your restaurant dashboard, with no penalties." },
  ];

  // ── Reusable styled tag pill using system accent color
  const Tag = ({ children }: { children: React.ReactNode }) => (
    <span className="badge-success" style={{ fontSize: ".78rem", fontWeight: 600, padding: ".22rem .65rem", borderRadius: "999px", display: "inline-block" }}>
      {children}
    </span>
  );

  return (
    <div className="app-shell text-foreground" style={{ overflowX: "hidden" }}>

      {/* ══ NAVBAR ══════════════════════════════════════════════ */}
      <nav
        className={`lp-nav app-auth-panel${scrolled ? "" : ""}${hidden ? " hidden" : ""}`}
        style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
          padding: "0 1.5rem",
          // In scrolled state tighten the shadow; auth-panel handles bg
        }}
        aria-label="Main navigation"
      >
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", alignItems: "center", height: 66 }}>

          {/* Logo — identical to AuthShell */}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            style={{ display: "flex", alignItems: "center", gap: ".6rem", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            aria-label="FreshSupply — back to top"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-sm font-semibold text-white"
              style={{ letterSpacing: ".12em", textTransform: "uppercase" }}>
              <Leaf className="h-4 w-4" />
              FreshSupply
            </div>
          </button>

          {/* Desktop links */}
          <div className="hidden lg:flex" style={{ gap: ".1rem", marginLeft: "auto", marginRight: "1.25rem" }}>
            {navLinks.map((l) => (
              <button key={l.id} onClick={() => scrollTo(l.id)}
                className="text-white/80 hover:text-white hover:bg-white/10 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
                style={{ border: "none", background: "none", cursor: "pointer", fontFamily: "inherit" }}>
                {l.label}
              </button>
            ))}
          </div>

          {/* Theme toggle + auth buttons */}
          <div className="hidden lg:flex items-center" style={{ gap: ".75rem" }}>
            <ThemeToggle />
            <Link to="/login"
              className="text-white border border-white/40 hover:border-white hover:bg-white/10 rounded-lg px-4 py-2 text-sm font-semibold transition-all"
              style={{ textDecoration: "none" }}>
              Login
            </Link>
            <Link to="/signup"
              className="btn-primary rounded-lg px-4 py-2 text-sm font-bold"
              style={{ textDecoration: "none", display: "inline-block" }}>
              Register
            </Link>
          </div>

          {/* Mobile: toggle + hamburger */}
          <div className="flex lg:hidden items-center gap-3" style={{ marginLeft: "auto" }}>
            <ThemeToggle />
            <button onClick={() => setMenuOpen(!menuOpen)}
              className="text-white" style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}
              aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <div className="lp-drawer lg:hidden app-auth-panel" style={{ borderTop: "1px solid rgba(255,255,255,.12)", padding: "1rem 1.5rem 1.5rem" }}>
            {navLinks.map((l) => (
              <button key={l.id} onClick={() => scrollTo(l.id)}
                className="text-white/85 hover:text-white w-full text-left py-2.5 text-base font-medium border-b border-white/8"
                style={{ background: "none", border: "none", borderBottom: "1px solid rgba(255,255,255,.07)", cursor: "pointer", fontFamily: "inherit", display: "block" }}>
                {l.label}
              </button>
            ))}
            <div style={{ display: "flex", gap: ".75rem", marginTop: "1.25rem" }}>
              <Link to="/login" className="flex-1 text-center text-white border border-white/40 rounded-lg py-2.5 text-sm font-semibold" style={{ textDecoration: "none" }}>Login</Link>
              <Link to="/signup" className="btn-primary flex-1 text-center rounded-lg py-2.5 text-sm font-bold" style={{ textDecoration: "none", display: "block" }}>Register</Link>
            </div>
          </div>
        )}
      </nav>

      {/* ══ HERO ════════════════════════════════════════════════ */}
      <section id="home" className="app-auth-panel" style={{ minHeight: "100vh", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {/* Background image overlay */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `url('https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1920&q=80')`,
          backgroundSize: "cover", backgroundPosition: "center", opacity: 0.18,
        }} aria-hidden="true" />

        {/* Floating orbs */}
        {[1,2,3,4,5].map((i) => <div key={i} className={`lp-orb lp-orb-${i}`} aria-hidden="true" />)}

        <div style={{ position: "relative", zIndex: 1, textAlign: "center", maxWidth: 740, padding: "0 1.5rem", paddingTop: "5.5rem" }}>
          {/* Brand pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-4 py-2 text-sm font-semibold text-white"
            style={{ marginBottom: "1.75rem", letterSpacing: ".1em", textTransform: "uppercase" }}>
            <Leaf size={14} />
            Somalia&apos;s First Agricultural Supply Platform
          </div>

          <h1 className="text-white font-extrabold"
            style={{ fontSize: "clamp(2.1rem,5.5vw,3.8rem)", lineHeight: 1.13, letterSpacing: "-.025em", marginBottom: "1.5rem" }}>
            Vegetable Supply &amp;{" "}
            <span className="app-text-primary" style={{ color: "hsl(var(--secondary))" }}>Subscription</span>{" "}
            Platform for Somalia
          </h1>

          <p className="text-white/78"
            style={{ fontSize: "clamp(.95rem,2.3vw,1.15rem)", lineHeight: 1.72, maxWidth: 560, margin: "0 auto 2.5rem" }}>
            Connecting fresh vegetable suppliers directly with restaurants across Mogadishu and beyond — reliable supply, simplified ordering, seamless subscriptions.
          </p>

          <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link to="/signup" className="btn-primary rounded-xl font-bold"
              style={{ padding: ".85rem 2rem", fontSize: "1rem", textDecoration: "none", display: "inline-block" }}>
              Start as a Restaurant →
            </Link>
            <Link to="/signup"
              className="rounded-xl font-bold border-2 border-white/55 text-white hover:border-white hover:bg-white/10"
              style={{ padding: ".85rem 2rem", fontSize: "1rem", textDecoration: "none", display: "inline-block", transition: "all .2s" }}>
              Join as a Supplier
            </Link>
          </div>
        </div>

        {/* Scroll indicator */}
        <button onClick={() => scrollTo("about")} className="lp-bounce text-white/55"
          style={{ position: "absolute", bottom: "2.5rem", left: "50%", transform: "translateX(-50%)", background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: ".35rem" }}
          aria-label="Scroll to About section">
          <span style={{ fontSize: ".72rem", letterSpacing: ".1em", textTransform: "uppercase" }}>Scroll</span>
          <ArrowDown size={18} />
        </button>
      </section>

      {/* ══ ABOUT ═══════════════════════════════════════════════ */}
      <section id="about" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3.5rem", alignItems: "center" }}>
          <div>
            <div className="badge-success lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              The Platform
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.55rem)", lineHeight: 1.2, letterSpacing: "-.02em", marginBottom: "1.5rem" }}>
              Transforming Somalia&apos;s Food Supply Chain
            </h2>
            <div className="lp-rev d1" style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
              {[
                { title: "The problem we solve", body: "Mogadishu restaurants spend hours each morning buying from unpredictable street markets at inconsistent prices. Farmers sell to middlemen at low margins, never knowing their end customers." },
                { title: "How we connect suppliers and restaurants", body: "FreshSupply is a direct marketplace. Suppliers list inventory; restaurants subscribe to delivery plans. No middlemen, transparent pricing, direct relationships." },
                { title: "How subscriptions work", body: "Restaurants choose weekly or monthly vegetable plans tailored to their kitchen volume. The platform handles scheduling, order confirmation, and delivery coordination automatically." },
              ].map(({ title, body }) => (
                <div key={title} style={{ display: "flex", gap: ".9rem" }}>
                  <div style={{ marginTop: 3, flexShrink: 0 }}>
                    <CheckCircle size={19} className="text-primary" />
                  </div>
                  <div>
                    <div className="font-bold text-foreground" style={{ fontSize: ".95rem", marginBottom: ".3rem" }}>{title}</div>
                    <div className="app-text-secondary" style={{ lineHeight: 1.65, fontSize: ".92rem" }}>{body}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Supply chain visual */}
          <div className="lp-rev d2">
            <div className="app-surface-strong rounded-[1.25rem] p-8">
              <div className="text-primary font-bold text-center mb-6" style={{ fontSize: ".8rem", letterSpacing: ".05em", textTransform: "uppercase" }}>
                How the Supply Chain Works
              </div>
              <div className="lp-chain">
                <div className="lp-chain-node">
                  <div style={{ fontSize: "2rem", marginBottom: ".5rem" }}>🌾</div>
                  <div className="font-bold text-foreground" style={{ fontSize: ".88rem" }}>Farmer / Supplier</div>
                  <div className="app-text-muted" style={{ fontSize: ".78rem", marginTop: ".25rem" }}>Lists produce &amp; prices</div>
                </div>
                <div className="lp-chain-arrow">→</div>
                <div className="lp-chain-node app-brand-surface" style={{ borderColor: "hsl(var(--primary)/0.3)" }}>
                  <div style={{ fontSize: "2rem", marginBottom: ".5rem" }}>🖥️</div>
                  <div className="font-bold text-primary" style={{ fontSize: ".88rem" }}>FreshSupply</div>
                  <div className="app-text-muted" style={{ fontSize: ".78rem", marginTop: ".25rem" }}>Matches &amp; schedules</div>
                </div>
                <div className="lp-chain-arrow">→</div>
                <div className="lp-chain-node">
                  <div style={{ fontSize: "2rem", marginBottom: ".5rem" }}>🍽️</div>
                  <div className="font-bold text-foreground" style={{ fontSize: ".88rem" }}>Restaurant</div>
                  <div className="app-text-muted" style={{ fontSize: ".78rem", marginTop: ".25rem" }}>Receives fresh produce</div>
                </div>
              </div>
              <div className="app-soft-surface rounded-[.875rem] mt-6 p-4 flex items-center gap-3">
                <div className="btn-primary rounded-lg p-2 flex">
                  <Leaf size={18} />
                </div>
                <div>
                  <div className="font-bold text-foreground" style={{ fontSize: ".9rem" }}>Coverage across Somalia</div>
                  <div className="app-text-muted" style={{ fontSize: ".8rem" }}>Mogadishu · Kismayo · Afgooye · Beledweyne · Jilib</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ HOW IT WORKS ════════════════════════════════════════ */}
      <section id="how" className="app-soft-surface-strong" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem", border: "none" }}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "3rem" }}>
            <div className="badge-info lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              Step by Step
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", lineHeight: 1.2, letterSpacing: "-.02em" }}>
              How It Works
            </h2>
            <p className="lp-rev d1 app-text-secondary" style={{ fontSize: "1.02rem", maxWidth: 500, margin: ".75rem auto 0", lineHeight: 1.65 }}>
              From registration to delivery — a clear, repeatable process for both suppliers and restaurants.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: "1.25rem" }}>
            {steps.map((step, i) => (
              <div key={i} className={`lp-rev lp-lift app-surface-strong rounded-[1rem] p-6 lp-rev d${Math.min(i+1,5)}`} style={{ position: "relative", overflow: "hidden" }}>
                <div className="font-extrabold absolute top-4 right-5 app-text-muted" style={{ fontSize: "2.2rem", opacity: 0.18 }}>
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div className="app-brand-surface rounded-xl p-2.5 inline-flex mb-4 text-primary">
                  {step.icon}
                </div>
                <div className="font-bold text-foreground mb-1.5" style={{ fontSize: ".97rem" }}>{step.title}</div>
                <div className="app-text-secondary" style={{ fontSize: ".88rem", lineHeight: 1.62 }}>{step.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ STATISTICS ══════════════════════════════════════════ */}
      <section id="stats" className="app-auth-panel" style={{ padding: "clamp(4rem,10vw,6rem) 1.5rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", textAlign: "center" }}>
          <h2 className="lp-rev font-extrabold text-white" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em", marginBottom: ".75rem" }}>
            Platform Impact
          </h2>
          <p className="lp-rev d1 text-white/65" style={{ fontSize: "1.02rem", maxWidth: 440, margin: "0 auto 3rem", lineHeight: 1.65 }}>
            Growing every week as more suppliers and restaurants across Somalia join the network.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "1.25rem" }}>
            {[
              { icon: <Users size={22} />,        label: "Active Suppliers",    target: stats.activeSuppliers,    suffix: "+" },
              { icon: <UtensilsCrossed size={22}/>,label: "Partner Restaurants", target: stats.partnerRestaurants,  suffix: "+" },
              { icon: <ClipboardList size={22} />, label: "Orders Processed",   target: stats.ordersProcessed,    suffix: "+" },
              { icon: <Truck size={22} />,         label: "Active Subscriptions",target: stats.activeSubscriptions, suffix: "+" },
            ].map(({ icon, label, target, suffix }, i) => (
              <div key={label} className={`lp-rev d${i+1} app-sidebar-card rounded-[1rem] p-6`} style={{ background: "rgba(255,255,255,.09)", border: "1px solid rgba(255,255,255,.14)" }}>
                <div className="flex justify-center mb-3 text-white/75">{icon}</div>
                <div className="font-extrabold text-white" style={{ fontSize: "clamp(1.9rem,4.5vw,2.6rem)", lineHeight: 1, marginBottom: ".5rem", color: "hsl(var(--secondary))" }}>
                  <Counter target={target} suffix={suffix} />
                </div>
                <div className="text-white/70 font-medium" style={{ fontSize: ".9rem" }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ SUPPLIER SHOWCASE ═══════════════════════════════════ */}
      <section id="suppliers" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "2.75rem" }}>
            <div className="badge-warning lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              Verified Producers
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em" }}>
              Featured Suppliers
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: "1.25rem" }}>
            {suppliers.map((s, i) => (
              <div key={s.name} className={`lp-rev lp-lift app-surface-strong rounded-[1rem] p-5 d${Math.min(i+1,5)}`}>
                <div style={{ display: "flex", alignItems: "center", gap: ".9rem", marginBottom: "1.1rem" }}>
                  <Avatar label={s.initials} size={50} />
                  <div>
                    <div className="font-bold text-foreground" style={{ fontSize: ".95rem" }}>{s.name}</div>
                    <div className="app-text-muted flex items-center gap-1" style={{ fontSize: ".83rem", marginTop: ".15rem" }}>
                      <MapPin size={12} /> {s.location}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: ".35rem", marginBottom: ".9rem" }}>
                  {s.tags.map((t) => <Tag key={t}>{t}</Tag>)}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Stars n={s.stars} />
                  <span className="app-text-muted font-semibold" style={{ fontSize: ".8rem" }}>{s.stars}/5</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ RESTAURANT SHOWCASE ═════════════════════════════════ */}
      <section id="restaurants" className="app-soft-surface-strong" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem", border: "none" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "2.75rem" }}>
            <div className="badge-info lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              Active Clients
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em" }}>
              Restaurants Using FreshSupply
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: "1.25rem" }}>
            {restaurants.map((r, i) => (
              <div key={r.name} className={`lp-rev lp-lift app-surface-strong rounded-[1rem] p-5 d${Math.min(i+1,5)}`}>
                <div style={{ display: "flex", alignItems: "center", gap: ".9rem", marginBottom: "1.1rem" }}>
                  <Avatar label={r.initials} size={50} />
                  <div>
                    <div className="font-bold text-foreground" style={{ fontSize: ".95rem" }}>{r.name}</div>
                    <div className="app-text-muted flex items-center gap-1" style={{ fontSize: ".83rem", marginTop: ".15rem" }}>
                      <MapPin size={12} /> {r.location}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: ".9rem" }}>
                  <span className="badge-info" style={{ fontSize: ".78rem", fontWeight: 600, padding: ".22rem .65rem", borderRadius: "999px" }}>{r.cuisine}</span>
                  <span className="badge-success" style={{ fontSize: ".78rem", fontWeight: 700, padding: ".22rem .65rem", borderRadius: "999px" }}>● Active</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Stars n={r.stars} />
                  <span className="app-text-muted font-semibold" style={{ fontSize: ".8rem" }}>{r.stars}/5</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ BENEFITS ════════════════════════════════════════════ */}
      <section id="benefits" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "3rem" }}>
            <div className="badge-success lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              Why Join
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em" }}>
              Why Choose FreshSupply?
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.75rem" }}>
            {/* For Restaurants */}
            <div className="lp-rev d1 app-hero rounded-[1.25rem] p-8">
              <div style={{ display: "flex", alignItems: "center", gap: ".75rem", marginBottom: "1.75rem" }}>
                <div style={{ background: "rgba(255,255,255,.15)", borderRadius: 12, padding: 10, display: "flex" }}>
                  <UtensilsCrossed size={20} className="text-white" />
                </div>
                <h3 className="font-extrabold text-white m-0" style={{ fontSize: "1.2rem" }}>For Restaurants</h3>
              </div>
              {[
                "Reliable, consistent vegetable supply — no more daily market runs",
                "Easy weekly and monthly subscription management",
                "Reduced ordering complexity with automated scheduling",
                "Better kitchen inventory planning through predictable delivery",
                "Access to verified and rated suppliers across Somalia",
              ].map((b) => (
                <div key={b} style={{ display: "flex", gap: ".75rem", marginBottom: ".9rem", alignItems: "flex-start" }}>
                  <CheckCircle size={17} className="text-white/80" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span className="text-white/85" style={{ fontSize: ".93rem", lineHeight: 1.6 }}>{b}</span>
                </div>
              ))}
              <Link to="/signup"
                className="inline-block mt-4 px-5 py-2.5 rounded-lg font-bold text-sm border-2 border-white/60 text-white hover:border-white hover:bg-white/10"
                style={{ textDecoration: "none", transition: "all .2s" }}>
                Register as Restaurant →
              </Link>
            </div>

            {/* For Suppliers */}
            <div className="lp-rev d2 app-surface-strong rounded-[1.25rem] p-8" style={{ border: "2px solid hsl(var(--primary)/0.3)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: ".75rem", marginBottom: "1.75rem" }}>
                <div className="app-brand-surface rounded-xl p-2.5 flex text-primary">
                  <Package size={20} />
                </div>
                <h3 className="font-extrabold text-foreground m-0" style={{ fontSize: "1.2rem" }}>For Suppliers</h3>
              </div>
              {[
                "Direct access to hundreds of restaurant clients in your region",
                "Automated order management — no manual coordination",
                "Grow your business with stable, recurring revenue streams",
                "Build direct relationships with your restaurant clients",
                "Transparent payment processing with clear payout schedules",
              ].map((b) => (
                <div key={b} style={{ display: "flex", gap: ".75rem", marginBottom: ".9rem", alignItems: "flex-start" }}>
                  <CheckCircle size={17} className="text-primary" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span className="app-text-secondary" style={{ fontSize: ".93rem", lineHeight: 1.6 }}>{b}</span>
                </div>
              ))}
              <Link to="/signup" className="btn-primary inline-block mt-4 px-5 py-2.5 rounded-lg font-bold text-sm"
                style={{ textDecoration: "none" }}>
                Join as Supplier →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══ TESTIMONIALS ════════════════════════════════════════ */}
      <section id="testimonials" className="app-auth-panel" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <h2 className="lp-rev font-extrabold text-white text-center" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em", marginBottom: "2.5rem" }}>
            What Our Users Say
          </h2>
          <div style={{ overflow: "hidden", borderRadius: "1.25rem" }}>
            <div className="lp-track" style={{ transform: `translateX(-${slide * 100}%)` }}>
              {testimonials.map((t, i) => (
                <div key={i} className="lp-slide app-sidebar-card rounded-[1.25rem] p-8"
                  style={{ background: "rgba(255,255,255,.09)", border: "1px solid rgba(255,255,255,.14)" }}>
                  <div className="font-extrabold text-white/80" style={{ fontSize: "3.2rem", lineHeight: 1, marginBottom: ".75rem", fontFamily: "Georgia,serif" }}>&ldquo;</div>
                  <p className="text-white/88 italic" style={{ fontSize: "clamp(.97rem,2.2vw,1.1rem)", lineHeight: 1.72, marginBottom: "1.5rem" }}>
                    {t.quote}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", gap: ".9rem" }}>
                    <Avatar label={t.name.split(" ").map((n) => n[0]).join("")} size={44} />
                    <div>
                      <div className="font-bold text-white" style={{ fontSize: ".93rem" }}>{t.name}</div>
                      <div className="text-white/55" style={{ fontSize: ".83rem" }}>{t.role}</div>
                    </div>
                    <div style={{ marginLeft: "auto" }}><Stars n={t.stars} /></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Dots */}
          <div style={{ display: "flex", justifyContent: "center", gap: ".55rem", marginTop: "1.5rem" }}>
            {[0,1,2].map((i) => (
              <button key={i} onClick={() => setSlide(i)} aria-label={`Testimonial ${i+1}`}
                style={{ width: i === slide ? 28 : 10, height: 10, borderRadius: "999px", border: "none", cursor: "pointer", background: i === slide ? "hsl(var(--secondary))" : "rgba(255,255,255,.3)", transition: "width .3s,background .3s", padding: 0 }} />
            ))}
          </div>
        </div>
      </section>

      {/* ══ CONTACT & FAQ ═══════════════════════════════════════ */}
      <section id="contact" style={{ padding: "clamp(4rem,10vw,7rem) 1.5rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "3rem" }}>
            <div className="badge-info lp-rev" style={{ fontSize: ".8rem", fontWeight: 700, padding: ".28rem .85rem", borderRadius: "999px", marginBottom: ".9rem", display: "inline-block" }}>
              Get in Touch
            </div>
            <h2 className="lp-rev font-extrabold" style={{ fontSize: "clamp(1.7rem,3.8vw,2.5rem)", letterSpacing: "-.02em" }}>
              Contact &amp; Support
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3rem", alignItems: "start" }}>
            {/* Form + info */}
            <div className="lp-rev">
              <form onSubmit={submit} style={{ marginBottom: "2rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".875rem", marginBottom: ".875rem" }}>
                  <input className="app-input rounded-lg" style={{ padding: ".7rem 1rem", fontSize: ".95rem" }}
                    placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required aria-label="Name" />
                  <input className="app-input rounded-lg" type="email" style={{ padding: ".7rem 1rem", fontSize: ".95rem" }}
                    placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required aria-label="Email" />
                </div>
                <input className="app-input rounded-lg" style={{ padding: ".7rem 1rem", fontSize: ".95rem", display: "block", width: "100%", marginBottom: ".875rem" }}
                  placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required aria-label="Subject" />
                <textarea className="app-input rounded-lg" rows={5} style={{ padding: ".7rem 1rem", fontSize: ".95rem", width: "100%", resize: "vertical", marginBottom: "1.1rem", display: "block" }}
                  placeholder="Your message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required aria-label="Message" />
                <button type="submit" className="btn-primary w-full rounded-lg font-bold" style={{ padding: ".75rem 2rem", fontSize: ".97rem" }}>
                  {sent ? "Message sent!" : "Send Message"}
                </button>
              </form>

              {[
                { icon: <Mail size={17} />,  label: "support@freshsupply.so" },
                { icon: <Phone size={17} />, label: "+252 61 123 4567" },
                { icon: <Globe size={17} />, label: "Mogadishu, Somalia" },
              ].map(({ icon, label }) => (
                <div key={label} className="app-soft-surface rounded-[.75rem] flex items-center gap-3 mb-2.5" style={{ padding: ".8rem 1rem" }}>
                  <span className="text-primary">{icon}</span>
                  <span className="text-foreground font-medium" style={{ fontSize: ".92rem" }}>{label}</span>
                </div>
              ))}
            </div>

            {/* FAQ */}
            <div className="lp-rev d1">
              <div className="font-bold text-foreground mb-4" style={{ fontSize: "1.08rem" }}>Frequently Asked Questions</div>
              {faqs.map((faq, i) => (
                <div key={i} className="app-surface-strong rounded-[.875rem] mb-2.5 overflow-hidden" style={{ border: "1.5px solid var(--line)" }}>
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full text-left font-semibold text-foreground flex justify-between items-center gap-3"
                    style={{ padding: "1.05rem 1.2rem", background: openFaq === i ? "hsl(var(--muted))" : "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: ".93rem", transition: "background .18s" }}
                    aria-expanded={openFaq === i}>
                    {faq.q}
                    {openFaq === i
                      ? <ChevronUp size={17} className="text-primary flex-shrink-0" />
                      : <ChevronDown size={17} className="app-text-muted flex-shrink-0" />}
                  </button>
                  <div className={`lp-faq-body${openFaq === i ? " open" : ""}`}>
                    <div className="app-text-secondary" style={{ padding: "0 1.2rem 1.2rem", fontSize: ".88rem", lineHeight: 1.65 }}>{faq.a}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══ FOOTER ══════════════════════════════════════════════ */}
      <footer className="app-auth-panel" style={{ padding: "clamp(3rem,8vw,5rem) 1.5rem 0" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1.5fr", gap: "3rem", paddingBottom: "3rem" }}>
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-sm font-semibold text-white mb-4"
                style={{ letterSpacing: ".12em", textTransform: "uppercase" }}>
                <Leaf size={14} /> FreshSupply
              </div>
              <p className="text-white/55" style={{ fontSize: ".9rem", lineHeight: 1.7, maxWidth: 280 }}>
                Connecting Somalia&apos;s food supply chain, one delivery at a time. Built for Mogadishu, growing across the country.
              </p>
            </div>
            <div>
              <div className="font-bold text-white/55 mb-4" style={{ fontSize: ".8rem", letterSpacing: ".08em", textTransform: "uppercase" }}>Quick Links</div>
              {[
                { label: "About",        id: "about" },
                { label: "How It Works", id: "how" },
                { label: "Suppliers",    id: "suppliers" },
                { label: "Benefits",     id: "benefits" },
                { label: "Contact",      id: "contact" },
              ].map((l) => (
                <button key={l.id} onClick={() => scrollTo(l.id)}
                  className="text-white/60 hover:text-white block py-1.5 text-sm font-medium transition-colors text-left w-full"
                  style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                  {l.label}
                </button>
              ))}
            </div>
            <div>
              <div className="font-bold text-white/55 mb-4" style={{ fontSize: ".8rem", letterSpacing: ".08em", textTransform: "uppercase" }}>Join the Platform</div>
              <p className="text-white/55 mb-4" style={{ fontSize: ".9rem", lineHeight: 1.65 }}>
                Whether you supply vegetables or run a restaurant, FreshSupply has a place for your business.
              </p>
              <Link to="/signup" className="btn-primary rounded-lg font-bold inline-block px-5 py-2.5 text-sm" style={{ textDecoration: "none" }}>
                Create Free Account
              </Link>
            </div>
          </div>
          <div style={{ borderTop: "1px solid rgba(255,255,255,.1)", padding: "1.5rem 0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
            <div className="text-white/40" style={{ fontSize: ".83rem" }}>© 2024 FreshSupply Somalia. All rights reserved.</div>
            <div style={{ display: "flex", gap: "1.5rem" }}>
              {["Privacy Policy","Terms of Service","Support"].map((l) => (
                <span key={l} className="text-white/40 text-sm cursor-pointer hover:text-white/70 transition-colors">{l}</span>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Responsive breakpoints */}
      <style>{`
        @media (max-width: 1023px) {
          .lp-two-col { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 767px) {
          .lp-three-col { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
