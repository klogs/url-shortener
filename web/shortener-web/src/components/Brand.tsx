import Link from "next/link";
import { KlogsLogo } from "@/components/KlogsLogo";

/**
 * Klogs logo with the product name beside it.
 * The wordmark follows the text colour, so it works in both themes; the "K"
 * mark keeps its brand colours.
 */
export function Brand({
  size = "md",
  href = "/",
  className = "",
}: {
  size?: "md" | "lg";
  href?: string;
  className?: string;
}) {
  const lg = size === "lg";
  return (
    <Link
      href={href}
      aria-label="klo.gs by klogs — home"
      className={`flex items-center gap-2.5 text-ink no-underline ${className}`}
    >
      <KlogsLogo height={lg ? 24 : 21} />
      <span
        aria-hidden="true"
        className={`whitespace-nowrap border-l border-border-strong pl-2.5 font-display font-bold text-text-secondary ${
          lg ? "text-[15px]" : "text-sm"
        }`}
      >
        klo.gs
      </span>
    </Link>
  );
}
