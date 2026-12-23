/**
 * Chart colours, read from the design tokens at draw time.
 * ECharts paints to a canvas and cannot use CSS variables itself, so charts call
 * this inside their effect and redraw when the theme changes.
 */
export interface ChartTheme {
  accent: string;
  accentHover: string;
  accentSoft: string;
  ink: string;
  axis: string;
  grid: string;
  surface: string;
  border: string;
  track: string;
  fontFamily: string;
}

export function readChartTheme(): ChartTheme {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  return {
    accent: token("--color-accent"),
    accentHover: token("--color-accent-hover"),
    accentSoft: token("--color-accent-soft"),
    ink: token("--color-ink"),
    axis: token("--color-text-tertiary"),
    grid: token("--color-border-subtle"),
    surface: token("--color-surface"),
    border: token("--color-border"),
    track: token("--color-track"),
    fontFamily: getComputedStyle(document.body).fontFamily,
  };
}
