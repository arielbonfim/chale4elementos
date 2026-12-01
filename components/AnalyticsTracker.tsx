"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function toSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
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

    const getSectionSlug = (el: Element, idx: number) => {
      const raw =
        el.getAttribute("id") ||
        el.getAttribute("data-section") ||
        el.querySelector("h1, h2, h3")?.textContent?.trim() ||
        `secao_${idx + 1}`;
      return toSlug(raw) || `secao_${idx + 1}`;
    };

    const sections = Array.from(document.querySelectorAll("section"));
    const observer = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const entry of entries) {
          const idx = sections.indexOf(entry.target as HTMLElement);
          const slug = getSectionSlug(entry.target, idx);
          if (entry.isIntersecting) {
            if (!seen.has(slug)) {
              seen.add(slug);
              sendEvent(`secao_${slug}`, { section_id: slug });
            }
            enteredAt.set(slug, now);
          } else if (enteredAt.has(slug)) {
            const ms = now - (enteredAt.get(slug) ?? now);
            enteredAt.delete(slug);
            if (ms >= 1000) {
              sendEvent("section_engagement", {
                section_id: slug,
                engagement_time_msec: ms,
              });
            }
          }
        }
      },
      { threshold: 0.35 }
    );

    sections.forEach((sec) => observer.observe(sec));

    const onHide = () => {
      if (document.visibilityState === "hidden") {
        const now = Date.now();
        enteredAt.forEach((start, slug) => {
          const ms = now - start;
          if (ms >= 1000) {
            sendEvent("section_engagement", {
              section_id: slug,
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
