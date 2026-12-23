"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts/core";
import { MapChart } from "echarts/charts";
import { TooltipComponent, VisualMapComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { useTheme } from "@/components/ThemeProvider";
import { readChartTheme } from "@/lib/chartTheme";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Icon } from "@/components/ui/Icon";

echarts.use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer]);

const MAP_NAME = "world";

interface WorldFeature {
  properties: { iso2: string; name: string };
}

/** iso2 → English country name, built from the GeoJSON we register. */
type NameLookup = Record<string, string>;

let mapPromise: Promise<NameLookup> | null = null;

/**
 * Registers the world map with ECharts exactly once per page load.
 * The GeoJSON is Natural Earth 110m, slimmed to `iso2` + `name` (see
 * public/maps/world.json) so region names are ISO-3166 alpha-2 codes —
 * exactly what the analytics API returns.
 */
function loadWorldMap(): Promise<NameLookup> {
  mapPromise ??= fetch("/maps/world.json")
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load world map (${res.status})`);
      return res.json() as Promise<{ features: WorldFeature[] }>;
    })
    .then((geo) => {
      echarts.registerMap(MAP_NAME, geo as never);
      const lookup: NameLookup = {};
      for (const f of geo.features) {
        lookup[f.properties.iso2] = f.properties.name;
      }
      return lookup;
    })
    .catch((err) => {
      mapPromise = null; // let a remount retry
      throw err;
    });
  return mapPromise;
}

export interface CountryDatum {
  label: string; // ISO alpha-2, or "Unknown"
  count: number;
}

/** iso2 → country name, for labelling outside the chart. Null until loaded. */
export function useCountryNames(): NameLookup | null {
  const [names, setNames] = useState<NameLookup | null>(null);
  useEffect(() => {
    let alive = true;
    loadWorldMap()
      .then((lookup) => alive && setNames(lookup))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return names;
}

export function WorldMapChart({ items, height = 260 }: { items: CountryDatum[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [names, setNames] = useState<NameLookup | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadWorldMap()
      .then((lookup) => alive && setNames(lookup))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ref.current || !names) return;

    const colors = readChartTheme();
    // "Unknown" has no shape on the map; it is surfaced in the list beside it.
    const mapped = items.filter((i) => i.label !== "Unknown" && names[i.label]);
    const max = Math.max(1, ...mapped.map((i) => i.count));

    const chart = echarts.init(ref.current, null, { renderer: "canvas" });
    chart.setOption({
      backgroundColor: "transparent",
      textStyle: { fontFamily: colors.fontFamily },
      tooltip: {
        trigger: "item",
        backgroundColor: colors.surface,
        borderColor: colors.border,
        textStyle: { color: colors.ink, fontSize: 12 },
        formatter: (p: unknown) => {
          const { name, value } = p as { name: string; value?: number };
          const label = names[name] ?? name;
          return Number.isFinite(value)
            ? `${label}<br/><b>${(value as number).toLocaleString()}</b> clicks`
            : `${label}<br/><span style="opacity:.6">No clicks</span>`;
        },
      },
      visualMap: {
        min: 0,
        max,
        left: 0,
        bottom: 0,
        orient: "horizontal",
        itemWidth: 10,
        itemHeight: 60,
        calculable: false,
        text: [max.toLocaleString(), "0"],
        textStyle: { color: colors.axis, fontSize: 10 },
        inRange: { color: [colors.accentSoft, colors.accent] },
      },
      series: [
        {
          type: "map",
          map: MAP_NAME,
          // Our GeoJSON keys regions by ISO alpha-2 instead of the default `name`.
          nameProperty: "iso2",
          roam: false,
          // Crop Antarctica so the populated world fills the card.
          boundingCoords: [
            [-180, 83],
            [180, -56],
          ],
          itemStyle: {
            areaColor: colors.track,
            borderColor: colors.surface,
            borderWidth: 0.5,
          },
          emphasis: {
            label: { show: false },
            itemStyle: { areaColor: colors.accentHover },
          },
          select: { disabled: true },
          data: mapped.map((i) => ({ name: i.label, value: i.count })),
        },
      ],
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      chart.dispose();
      ro.disconnect();
    };
  }, [items, names, theme]);

  if (failed) {
    return (
      <div className="flex h-24 items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-bg text-sm text-text-secondary">
        <Icon name="globe" size={16} />
        Map data unavailable
      </div>
    );
  }
  if (!names) {
    return <div className="animate-pulse rounded-xl bg-track" style={{ width: "100%", height }} />;
  }
  return <div ref={ref} role="img" aria-label="World map of clicks by country" style={{ width: "100%", height }} />;
}

/** Ranked list shown beneath the map, including "Unknown". */
export function CountryList({ items, names }: { items: CountryDatum[]; names?: NameLookup }) {
  const total = items.reduce((s, i) => s + i.count, 0);
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {items.slice(0, 6).map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        const name = names?.[item.label] ?? item.label;
        return (
          <li key={item.label} className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-3 text-sm">
              <span className="truncate font-medium">{name}</span>
              <span className="shrink-0 tabular-nums text-text-secondary">
                {item.count.toLocaleString()} · {pct}%
              </span>
            </div>
            <ProgressBar label={`${name} share of clicks`} value={pct} />
          </li>
        );
      })}
    </ul>
  );
}
