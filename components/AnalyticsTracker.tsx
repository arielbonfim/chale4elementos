"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export default function AnalyticsTracker() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/painel")) return;

    const sendEvent = (name: string, params: Record<string, unknown>) => {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, params);
      }
    };

    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest("a, button");
      if (!target) return;
      const href = target.getAttribute("href") || "";
      const label = (
        target.getAttribute("aria-label") ||
        target.textContent ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);
      if (!label && !href) return;

      const isWhatsapp =
        href.includes("wa.me") ||
        href.toLowerCase().includes("whatsapp") ||
        label.toLowerCase().includes("whatsapp");

      sendEvent(isWhatsapp ? "whatsapp_click" : "cta_click", {
        cta_label: label || href,
        cta_href: href || "(button)",
      });
    };

    document.addEventListener("click", onClick, { passive: true });

    const seen = new Set<string>();
    const enteredAt = new Map<string, number>();

    const getSectionId = (el: Element, idx: number) =>
      el.getAttribute("id") ||
      el.getAttribute("data-section") ||
      `section-${idx + 1}`;

    const sections = Array.from(document.querySelectorAll("section"));
    const observer = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const entry of entries) {
          const idx = sections.indexOf(entry.target as HTMLElement);
          const id = getSectionId(entry.target, idx);
          if (entry.isIntersecting) {
            if (!seen.has(id)) {
              seen.add(id);
              sendEvent("section_view", { section_id: id });
            }
            enteredAt.set(id, now);
          } else if (enteredAt.has(id)) {
            const ms = now - (enteredAt.get(id) ?? now);
            enteredAt.delete(id);
            if (ms >= 1000) {
              sendEvent("section_engagement", {
                section_id: id,
                engagement_time_msec: ms,
              });
            }
          }
        }
      },
      { threshold: 0.4 }
    );

    sections.forEach((sec) => observer.observe(sec));

    const onHide = () => {
      if (document.visibilityState === "hidden") {
        const now = Date.now();
        enteredAt.forEach((start, id) => {
          const ms = now - start;
          if (ms >= 1000) {
            sendEvent("section_engagement", {
              section_id: id,
              engagement_time_msec: ms,
            });
          }
        });
        enteredAt.clear();
      }
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onHide);
      observer.disconnect();
    };
  }, []);

  return null;
}
