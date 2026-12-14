"use client";

import React, { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

interface WardFeature {
  type: "Feature";
  properties: {
    ward_no: number;
    pass_count: number;
    tonnage_mt: number;
    revenue_npr: number;
  };
  geometry: {
    type: "Polygon";
    coordinates: number[][][];
  };
}

export function WardHeatmap({
  geojson,
}: {
  geojson: { type: "FeatureCollection"; features: WardFeature[] } | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);

  useEffect(() => {
    let active = true;
    async function initMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current).setView([27.16, 87.44], 12);
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap | Koshi PostGIS",
      }).addTo(map);

      if (geojson && geojson.features.length > 0) {
        const layer = L.geoJSON(geojson as GeoJSON.GeoJsonObject, {
          style: (feature) => {
            const rev = feature?.properties?.revenue_npr || 0;
            const fillColor =
              rev > 5000 ? "#14532D" : rev > 1000 ? "#15803D" : "#D97706";
            return {
              color: "#B91C1C",
              weight: 2,
              fillColor,
              fillOpacity: 0.45,
            };
          },
          onEachFeature: (feature, lyr) => {
            const p = feature.properties;
            lyr.bindPopup(
              `<strong>Ward ${p.ward_no}</strong><br/>Passes: ${p.pass_count}<br/>Dispatch: ${p.tonnage_mt} MT<br/>Revenue: NPR ${p.revenue_npr}`
            );
          },
        }).addTo(map);
        map.fitBounds(layer.getBounds(), { padding: [24, 24] });
      }
    }
    void initMap();
    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [geojson]);

  return (
    <div
      ref={containerRef}
      className="h-[340px] w-full rounded-xl border border-slate-200 z-0"
    />
  );
}
