import { useEffect, useRef } from "react";
import { getRealtimeStreamUrl } from "./api";

const DEFAULT_EVENTS = [
  "connected",
  "product.created",
  "product.updated",
  "product.deleted",
  "category.updated",
  "subscription.created",
  "subscription.updated",
  "subscription.paused",
  "subscription.resumed",
  "order.created",
  "order.updated",
  "payment.updated",
  "delivery.assigned",
  "delivery.updated",
] as const;

type UseRealtimeRefreshOptions = {
  enabled?: boolean;
  events?: string[];
  debounceMs?: number;
};

export function useRealtimeRefresh(
  onRefresh: () => void | Promise<void>,
  options: UseRealtimeRefreshOptions = {},
) {
  const { enabled = true, events = [...DEFAULT_EVENTS], debounceMs = 700 } = options;
  const eventSignature = events.join("|");
  const refreshTimeoutRef = useRef<number | null>(null);
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const streamUrl = getRealtimeStreamUrl();
    if (!streamUrl) {
      return;
    }

    const eventSource = new EventSource(streamUrl);
    const queueRefresh = () => {
      if (refreshTimeoutRef.current !== null) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        void onRefreshRef.current();
      }, debounceMs);
    };

    const listeners = events.map((eventName) => {
      const listener = () => queueRefresh();
      eventSource.addEventListener(eventName, listener);
      return { eventName, listener };
    });

    return () => {
      listeners.forEach(({ eventName, listener }) => {
        eventSource.removeEventListener(eventName, listener);
      });
      eventSource.close();
      if (refreshTimeoutRef.current !== null) {
        window.clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [debounceMs, enabled, eventSignature]);
}
