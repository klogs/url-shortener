import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";

export type ButtonVariant = "primary" | "secondary" | "danger" | "dangerSolid" | "inverse";
export type ButtonSize = "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-border-strong bg-surface text-ink hover:bg-surface-muted",
  danger: "border border-danger-border bg-surface text-danger hover:bg-danger-bg",
  dangerSolid: "bg-danger text-surface hover:opacity-90",
  // Sits on the ink-coloured "inverse" surfaces (Current plan card).
  inverse: "bg-on-inverse text-inverse hover:opacity-90",
};

const SIZES: Record<ButtonSize, string> = {
  md: "h-11 text-[15px] rounded-control gap-2",
  sm: "h-9 px-3 text-sm rounded-control-sm gap-1.5",
};

// Filled buttons are a touch wider than outlined ones (18px vs 16px), as in the design.
const FILLED: ButtonVariant[] = ["primary", "dangerSolid", "inverse"];

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className = ""
): string {
  return (
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold no-underline " +
    "cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50 " +
    `${VARIANTS[variant]} ${SIZES[size]} ${
      size === "md" ? (FILLED.includes(variant) ? "px-[18px]" : "px-4") : ""
    } ${className}`
  );
}

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  className?: string;
  children: React.ReactNode;
}

function Content({
  icon,
  iconRight,
  children,
}: Pick<CommonProps, "icon" | "iconRight" | "children">) {
  return (
    <>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {iconRight && <Icon name={iconRight} size={16} />}
    </>
  );
}

export function Button({
  variant,
  size,
  icon,
  iconRight,
  className,
  children,
  type = "button",
  ...rest
}: CommonProps & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...rest}>
      <Content icon={icon} iconRight={iconRight}>
        {children}
      </Content>
    </button>
  );
}

/** Same look as <Button>, for navigation. External targets get a plain <a>. */
export function ButtonLink({
  href,
  variant,
  size,
  icon,
  iconRight,
  className,
  children,
  download,
}: CommonProps & { href: string; download?: string }) {
  const cls = buttonClasses(variant, size, className);
  const content = (
    <Content icon={icon} iconRight={iconRight}>
      {children}
    </Content>
  );
  if (download !== undefined || !href.startsWith("/")) {
    return (
      <a href={href} download={download} className={cls}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {content}
    </Link>
  );
}

/** Icon-only button. `label` is mandatory: it is the control's accessible name. */
export function IconButton({
  icon,
  label,
  size = 36,
  iconSize = 18,
  tone = "default",
  className = "",
  type = "button",
  ...rest
}: {
  icon: IconName;
  label: string;
  /** Visual size in px; touch devices always get at least 44px. */
  size?: 28 | 36;
  iconSize?: number;
  tone?: "default" | "inverse" | "bordered";
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-label">) {
  const tones = {
    default: "text-text-secondary hover:bg-track hover:text-ink",
    bordered: "border border-border-strong bg-surface text-text-secondary hover:bg-surface-muted hover:text-ink",
    inverse: "border border-inverse-border text-on-inverse-soft hover:bg-inverse-border",
  } as const;
  const dims = size === 28 ? "h-7 w-7 rounded-md" : "h-9 w-9 rounded-control-sm";
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={
        "inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors " +
        "pointer-coarse:min-h-11 pointer-coarse:min-w-11 disabled:cursor-not-allowed disabled:opacity-50 " +
        `${dims} ${tones[tone]} ${className}`
      }
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}
