/** `host/` in a quieter tone followed by the short code, in JetBrains Mono. */
export function ShortLinkText({
  host,
  code,
  className = "",
}: {
  /** Omit when the host is unknown: only the code is shown. */
  host?: string | null;
  code: string;
  className?: string;
}) {
  return (
    <span className={`font-mono font-medium ${className}`}>
      {host && <span className="text-text-tertiary">{host}/</span>}
      {code}
    </span>
  );
}

/**
 * One-line, ellipsised destination URL in monospace.
 * Inside a table, give the cell `max-w-0` plus a width so the column can shrink
 * and the text truncates instead of stretching the table.
 */
export function DestinationText({
  url,
  title,
}: {
  url: string;
  /** Link title, when the user set one; shown instead of the raw URL. */
  title?: string | null;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      className={`block truncate text-[13px] text-text-nav no-underline hover:text-accent hover:underline ${
        title ? "font-sans font-medium" : "font-mono"
      }`}
    >
      {title ?? url}
    </a>
  );
}
