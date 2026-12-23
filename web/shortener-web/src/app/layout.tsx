import type { Metadata } from "next";
import { Inter, Manrope, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SessionGuard } from "@/components/SessionGuard";

// Self-hosted at build time, so the strict `font-src 'self'` CSP keeps holding.
// latin-ext covers Turkish (ğ, ş, ı, İ).
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "klo.gs — Link Shortener by klogs",
  description: "Fast, reliable link shortening. Shorten any URL instantly — no sign-up needed.",
};

/**
 * Runs before first paint so the correct theme class is on <html> already —
 * without it the page flashes the default theme during hydration.
 */
const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem("klogs-theme");
    var dark = stored
      ? stored === "dark"
      : !window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.classList.toggle("dark", dark);
  } catch (e) {
    document.documentElement.classList.add("dark");
  }
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`h-full ${inter.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-bg text-ink font-sans antialiased">
        <ThemeProvider>
          <AuthProvider>
            <SessionGuard />
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
