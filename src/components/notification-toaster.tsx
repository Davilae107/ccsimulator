"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { markNotificationsReadAction } from "@/app/(app)/notification-actions";

type Notice = { id: string; type: "rank_up" | "badge"; title: string; body: string };

/** Shows rank-up and badge notices once, then marks them as read (RF-25). */
export function NotificationToaster({ notifications }: { notifications: Notice[] }) {
  const shown = useRef(new Set<string>());

  useEffect(() => {
    const fresh = notifications.filter((n) => !shown.current.has(n.id));
    if (fresh.length === 0) return;
    fresh.forEach((n, i) => {
      shown.current.add(n.id);
      setTimeout(() => toast.success(n.title, { description: n.body, duration: 6000 }), i * 400);
    });
    void markNotificationsReadAction(fresh.map((n) => n.id));
  }, [notifications]);

  return null;
}
