"use client";

import { useTheme, type Theme } from "@/components/ThemeProvider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { IconButton } from "@/components/ui/Button";

/** Light / Dark segmented switch (sidebar). */
export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <SegmentedControl<Theme>
      label="Theme"
      stretch
      size="sm"
      className={className}
      value={theme}
      onChange={setTheme}
      options={[
        { value: "light", label: "Light", icon: "sun" },
        { value: "dark", label: "Dark", icon: "moon" },
      ]}
    />
  );
}

/** Single-button theme toggle for tight spots (public header, login card). */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <IconButton
      icon={isDark ? "sun" : "moon"}
      label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      tone="bordered"
      onClick={toggleTheme}
      className={className}
    />
  );
}
