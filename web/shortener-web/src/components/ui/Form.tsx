/** Label + control + optional hint. `htmlFor` must match the control's id. */
export function Field({
  label,
  htmlFor,
  hint,
  className = "",
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && <span className="text-[13px] text-text-secondary">{hint}</span>}
    </div>
  );
}

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> & {
  className?: string;
};

/** 46px text input in the body font. */
export function Input({ className = "", ...rest }: InputProps) {
  return <input className={`field h-[46px] px-3.5 ${className}`} {...rest} />;
}

/** Same as <Input>, in JetBrains Mono — URLs, short codes, keys, DNS values. */
export function MonoInput({ className = "", ...rest }: InputProps) {
  return <input className={`field h-[46px] px-3.5 font-mono text-sm ${className}`} {...rest} />;
}

export function Textarea({
  className = "",
  mono = false,
  ...rest
}: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & {
  className?: string;
  mono?: boolean;
}) {
  return (
    <textarea
      className={`field resize-y px-3.5 py-3 ${mono ? "font-mono text-sm" : ""} ${className}`}
      {...rest}
    />
  );
}

/** Inline form/section feedback. Errors are announced to assistive tech. */
export function Notice({
  tone,
  children,
  className = "",
}: {
  tone: "danger" | "success" | "warning";
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    danger: "bg-danger-bg text-danger",
    success: "bg-success-bg text-success",
    warning: "bg-warning-bg text-warning",
  } as const;
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={`m-0 rounded-control-sm px-3 py-2 text-[13px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </p>
  );
}
