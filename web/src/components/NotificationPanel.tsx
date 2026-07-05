import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Check, CheckCheck, Loader2, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { getRealtimeStreamUrl } from "../lib/api";

type Notification = {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // ── Fetch notifications from backend ──────────────────────
  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiRequest<Notification[]>("/notifications/me");
      setNotifications(data);
    } catch {
      // silently ignore — user may not be authenticated yet
    }
  }, []);

  // Fetch on mount
  useEffect(() => {
    setLoading(true);
    fetchNotifications().finally(() => setLoading(false));
  }, [fetchNotifications]);

  // ── SSE: re-fetch when any relevant event fires ────────────
  useEffect(() => {
    const streamUrl = getRealtimeStreamUrl();
    if (!streamUrl) return;

    const es = new EventSource(streamUrl);
    const refreshEvents = [
      "order.created", "order.updated", "payment.updated",
      "subscription.created", "subscription.updated",
      "delivery.assigned", "delivery.updated",
      "user.created",
    ];
    const handler = () => void fetchNotifications();
    refreshEvents.forEach((ev) => es.addEventListener(ev, handler));

    return () => {
      refreshEvents.forEach((ev) => es.removeEventListener(ev, handler));
      es.close();
    };
  }, [fetchNotifications]);

  // ── Close panel when clicking outside ─────────────────────
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // ── Mark single notification as read ──────────────────────
  const markRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "PATCH" });
    } catch {
      // optimistic — revert on failure
      void fetchNotifications();
    }
  };

  // ── Mark all as read ──────────────────────────────────────
  const markAllRead = async () => {
    setMarkingAll(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await apiRequest("/notifications/read-all", { method: "PATCH" });
    } catch {
      void fetchNotifications();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div ref={panelRef} style={{ position: "relative" }}>
      {/* Bell button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 38,
          height: 38,
          borderRadius: "50%",
          border: "1px solid var(--line)",
          background: open ? "var(--soft-accent)" : "var(--surface-strong)",
          color: open ? "var(--color-primary)" : "var(--text-muted)",
          cursor: "pointer",
          transition: "background 0.15s, color 0.15s",
        }}
      >
        <Bell style={{ width: 16, height: 16 }} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: -2,
              right: -2,
              minWidth: 14,
              height: 14,
              padding: "0 4px",
              borderRadius: 10,
              background: "#EF4444",
              color: "#ffffff",
              fontSize: "9px",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "2px solid var(--surface-strong)",
              lineHeight: 1,
            }}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 10px)",
            right: 0,
            width: 360,
            maxHeight: 480,
            borderRadius: 20,
            background: "var(--surface-modal)",
            border: "1px solid var(--line)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.14)",
            display: "flex",
            flexDirection: "column",
            zIndex: 999,
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 18px",
              borderBottom: "1px solid var(--line)",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Bell style={{ width: 15, height: 15, color: "var(--color-primary)" }} />
              <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--foreground)" }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    background: "var(--color-primary)",
                    color: "#fff",
                    borderRadius: 999,
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    padding: "1px 7px",
                    lineHeight: 1.6,
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={markingAll}
                  title="Mark all as read"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    color: "var(--color-primary)",
                    background: "var(--color-primary-soft)",
                    border: "none",
                    borderRadius: 999,
                    padding: "4px 10px",
                    cursor: "pointer",
                  }}
                >
                  {markingAll ? (
                    <Loader2 style={{ width: 12, height: 12, animation: "spin 1s linear infinite" }} />
                  ) : (
                    <CheckCheck style={{ width: 12, height: 12 }} />
                  )}
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  padding: 4,
                  borderRadius: 8,
                }}
              >
                <X style={{ width: 15, height: 15 }} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div style={{ overflowY: "auto", flex: 1 }}>
            {loading ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                <Loader2
                  style={{ width: 22, height: 22, margin: "0 auto 8px", animation: "spin 1s linear infinite" }}
                />
                <p style={{ fontSize: "0.85rem" }}>Loading notifications…</p>
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: "40px 24px", textAlign: "center" }}>
                <BellOff style={{ width: 32, height: 32, margin: "0 auto 10px", color: "var(--text-muted)", opacity: 0.5 }} />
                <p style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--foreground)", marginBottom: 4 }}>
                  All caught up!
                </p>
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  No notifications yet. Activity will appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    padding: "13px 18px",
                    borderBottom: "1px solid var(--line-soft)",
                    background: n.isRead ? "transparent" : "var(--soft-accent)",
                    transition: "background 0.15s",
                    cursor: n.isRead ? "default" : "pointer",
                  }}
                  onClick={() => { if (!n.isRead) void markRead(n.id); }}
                >
                  {/* Unread dot */}
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: n.isRead ? "transparent" : "var(--color-primary)",
                      flexShrink: 0,
                      marginTop: 5,
                      transition: "background 0.2s",
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontWeight: n.isRead ? 500 : 700,
                      fontSize: "0.875rem",
                      color: "var(--foreground)",
                      marginBottom: 2,
                      lineHeight: 1.4,
                    }}>
                      {n.title}
                    </p>
                    <p style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                      marginBottom: 4,
                    }}>
                      {n.message}
                    </p>
                    <p style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      {timeAgo(n.createdAt)}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); void markRead(n.id); }}
                      title="Mark as read"
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--color-primary)",
                        flexShrink: 0,
                        padding: 2,
                      }}
                    >
                      <Check style={{ width: 14, height: 14 }} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div
              style={{
                padding: "10px 18px",
                borderTop: "1px solid var(--line)",
                textAlign: "center",
                fontSize: "0.78rem",
                color: "var(--text-muted)",
                flexShrink: 0,
              }}
            >
              {notifications.length} notification{notifications.length !== 1 ? "s" : ""} total
            </div>
          )}
        </div>
      )}

      {/* Spin keyframe */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
