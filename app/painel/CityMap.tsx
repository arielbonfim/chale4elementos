"use client";

import { useEffect, useRef } from "react";

interface CityItem {
  city: string;
  users: number;
}

interface LeafletLayerGroup {
  clearLayers: () => void;
  addTo: (map: unknown) => LeafletLayerGroup;
}

interface LeafletMap {
  setView: (coords: [number, number], zoom: number) => void;
  remove: () => void;
}

declare global {
  interface Window {
    L?: {
      map: (el: HTMLElement, opts: Record<string, unknown>) => LeafletMap;
      tileLayer: (
        url: string,
        opts: Record<string, unknown>
      ) => { addTo: (map: unknown) => void };
      layerGroup: () => LeafletLayerGroup;
      circleMarker: (
        coords: [number, number],
        opts: Record<string, unknown>
      ) => {
        bindTooltip: (text: string) => { addTo: (layer: unknown) => void };
      };
    };
  }
}

const geoCache = new Map<string, [number, number] | null>();

const CITY_COORDS: Record<string, [number, number]> = {
  teresopolis: [-22.4123, -42.9653], // Várzea (Centro urbano)
  "teresópolis": [-22.4123, -42.9653],
};

async function geocodeCity(city: string): Promise<[number, number] | null> {
  if (!city || city === "(not set)" || city === "(não definida)") return null;
  const normalized = city.trim().toLowerCase();
  if (CITY_COORDS[normalized]) return CITY_COORDS[normalized];
  if (geoCache.has(city)) return geoCache.get(city) ?? null;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&city=${encodeURIComponent(
        city
      )}&country=Brazil`
    );
    let data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      const fallback = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          city
        )}`
      );
      data = await fallback.json();
    }
    if (Array.isArray(data) && data.length > 0) {
      const coords: [number, number] = [
        parseFloat(data[0].lat),
        parseFloat(data[0].lon),
      ];
      geoCache.set(city, coords);
      return coords;
    }
  } catch {
    // ignore geocoding errors
  }
  geoCache.set(city, null);
  return null;
}

export default function CityMap({
  cities,
  accentColor = "#c5a880",
}: {
  cities: CityItem[];
  accentColor?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersLayerRef = useRef<LeafletLayerGroup | null>(null);
  const hasCenteredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function updateMap() {
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      if (!window.L) {
        await new Promise<void>((resolve) => {
          const existing = document.getElementById("leaflet-js");
          if (existing) {
            existing.addEventListener("load", () => resolve());
            return;
          }
          const script = document.createElement("script");
          script.id = "leaflet-js";
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.onload = () => resolve();
          document.body.appendChild(script);
        });
      }

      if (cancelled || !containerRef.current || !window.L) return;

      if (!mapRef.current) {
        const map = window.L.map(containerRef.current, {
          center: [-22.41, -42.96],
          zoom: 4,
          zoomControl: true,
          attributionControl: false,
        });
        mapRef.current = map;

        window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
        }).addTo(map);

        markersLayerRef.current = window.L.layerGroup().addTo(map);
      }

      const resolved: { coords: [number, number]; item: CityItem }[] = [];
      for (const item of cities.slice(0, 10)) {
        const coords = await geocodeCity(item.city);
        if (coords && !cancelled) {
          resolved.push({ coords, item });
        }
      }

      if (cancelled || !window.L || !markersLayerRef.current) return;

      markersLayerRef.current.clearLayers();
      for (const { coords, item } of resolved) {
        window.L.circleMarker(coords, {
          radius: Math.min(16, 6 + item.users * 2),
          color: accentColor,
          fillColor: accentColor,
          fillOpacity: 0.65,
          weight: 2,
        })
          .bindTooltip(`${item.city}: ${item.users} visitante(s)`)
          .addTo(markersLayerRef.current);
      }

      if (!hasCenteredRef.current && resolved.length > 0 && mapRef.current) {
        mapRef.current.setView(resolved[0].coords, 6);
        hasCenteredRef.current = true;
      }
    }

    updateMap();

    return () => {
      cancelled = true;
    };
  }, [cities, accentColor]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
        hasCenteredRef.current = false;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-64 w-full rounded-xl overflow-hidden border border-white/10 bg-[#0b0d0b] [&_.leaflet-tile-pane]:invert [&_.leaflet-tile-pane]:hue-rotate-180 [&_.leaflet-tile-pane]:brightness-95 [&_.leaflet-tile-pane]:contrast-90"
    />
  );
}
