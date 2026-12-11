interface KlogsMarkProps {
  size?: number;
  className?: string;
}

/** The Klogs "k" icon on its own (from klogs-branding/Logo Final Files/Icon/k.svg). */
export function KlogsMark({ size = 18, className }: KlogsMarkProps) {
  return (
    <svg
      viewBox="0 0 279.55 344.8"
      height={size}
      width={(size * 279.55) / 344.8}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <g transform="translate(-7.45 -4.83)">
        <path fill="#0D4DFF" d="M205.69,178.14l-95.83,95.72-.61-.61A130,130,0,0,1,110,89.6l4-3.9,49.23,49.56Z" />
        <path fill="#3E6EFF" d="M110,89.6a130,130,0,0,0-.78,183.65l.61.61L39.58,344.08C27.67,355.94,7.4,347.53,7.45,330.72l.78-306C8.29,8,28.61-.39,40.42,11.52L114,85.7Z" />
        <path fill="#20D2FF" d="M275.34,275l-69.5,68.88a18.76,18.76,0,0,1-26.61-.11l-69.37-69.88,95.83-95.72,43.16,43.43,26.6,26.78A18.88,18.88,0,0,1,275.34,275Z" />
        <path fill="#20D2FF" d="M281.46,102.35l-75.77,75.79-42.48-42.88L114,85.7,190,10.31a18.76,18.76,0,0,1,26.61.11l64.88,65.37A18.75,18.75,0,0,1,281.46,102.35Z" />
      </g>
    </svg>
  );
}
