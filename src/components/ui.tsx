"use client";

import Link from "@/lib/Link";
import { useRouter } from "@/lib/router";
import {
  createPortal,
} from "react-dom";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ArrowLeft, BadgeCheck, Loader2, X } from "lucide-react";
import type { Profile } from "@/lib/types";
import { avatarHue, cn, safeImageUrl } from "@/lib/utils";

/* ------------------------------------------------------------------ Button */

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive" | "link";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

export function buttonStyles(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string): string {
  const base =
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary-hover",
    outline: "border border-input bg-card text-foreground hover:bg-muted",
    ghost: "text-foreground hover:bg-muted",
    destructive: "bg-destructive text-destructive-foreground hover:opacity-90",
    link: "text-link underline-offset-4 hover:underline rounded-sm px-0",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "h-8 px-3.5 text-[13px]",
    md: "h-10 px-5 text-sm",
    lg: "h-12 px-7 text-base",
    icon: "h-10 w-10",
    "icon-sm": "h-8 w-8",
  };
  return cn(base, variants[variant], variant === "link" ? "" : sizes[size], extra);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonStyles(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonStyles(variant, size, className)}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ Brand */

export function LimeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9", className)} aria-hidden>
      <defs>
        <linearGradient id="lime-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="hsl(86 92% 62%)" />
          <stop offset="1" stopColor="hsl(140 72% 48%)" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="url(#lime-grad)" />
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="hsl(150 25% 7%)" strokeWidth="1.8" />
      <path d="M20 5.5v29M7.4 12.8l25.2 14.4M7.4 27.2l25.2-14.4" stroke="hsl(150 25% 7%)" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function Brand({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LimeMark />
      {showName ? <span className="text-[22px] font-extrabold tracking-tight">Lime2</span> : <span className="sr-only">Lime2</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ Avatar */

const avatarSizes = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-sm",
  md: "h-11 w-11 text-base",
  lg: "h-[4.5rem] w-[4.5rem] text-2xl",
  xl: "h-28 w-28 text-4xl",
} as const;

export function Avatar({ user, size = "md", className }: { user?: Pick<Profile, "id" | "name" | "avatarUrl"> | null; size?: keyof typeof avatarSizes; className?: string }) {
  const url = safeImageUrl(user?.avatarUrl);
  const name = user?.name || "Lime2";
  const hue = avatarHue(user?.id || "lime2");
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white", avatarSizes[size], className)}
      style={{ background: `hsl(${hue} 38% 38%)` }}
      aria-hidden
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 text-link", className)} title="認証済み">
      <BadgeCheck className="h-[1.05em] w-[1.05em]" aria-hidden />
      <span className="sr-only">認証済み</span>
    </span>
  );
}

/* ------------------------------------------------------------------ Form */

export const inputClass =
  "w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[15px] text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60 aria-[invalid=true]:border-destructive";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...rest} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputClass, "min-h-24 resize-y", className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(inputClass, "pr-8", className)} {...rest} />;
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-semibold text-foreground">
        {label}
      </label>
      {children(id)}
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Feedback */

export function Spinner({ className, label = "読み込み中" }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center justify-center", className)}>
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PostSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="読み込み中">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-3 border-b px-4 py-4">
          <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-3.5 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-11/12 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex max-w-sm flex-col items-center px-6 py-14 text-center", className)}>
      {icon ? <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">{icon}</div> : null}
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {description ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      title="読み込めませんでした"
      description={message || "通信状態を確認して、もう一度お試しください。"}
      action={onRetry ? <Button onClick={onRetry}>再読み込み</Button> : undefined}
    />
  );
}

/* ------------------------------------------------------------------ Tabs */

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b bg-background/80">
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative flex-1 px-3 py-3.5 text-sm font-semibold transition-colors hover:bg-muted/70",
              active ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {t.label}
            {active ? <span className="absolute inset-x-6 bottom-0 h-1 rounded-full bg-primary" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Page header */

export function PageHeader({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean | string; right?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-xl sm:px-4">
      {back ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label="戻る"
          onClick={() => {
            if (typeof back === "string") router.push(back);
            else if (window.history.length > 1) router.back();
            else router.push("/");
          }}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Button>
      ) : null}
      <div className="min-w-0 flex-1 py-2">
        <h1 className="truncate text-lg font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {right}
    </header>
  );
}

/* ------------------------------------------------------------------ Dialog */

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  hideTitle,
  headerRight,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  hideTitle?: boolean;
  headerRight?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    const node = ref.current;
    const target = node?.querySelector<HTMLElement>("[data-autofocus]") || node?.querySelector<HTMLElement>(FOCUSABLE);
    (target || node)?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.isComposing) {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
      previous?.focus?.();
    };
  }, [open]);

  if (!open || !mounted) return null;
  const widths = { sm: "sm:max-w-sm", md: "sm:max-w-xl", lg: "sm:max-w-2xl" };
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:px-4 sm:pt-[8vh]" role="presentation">
      <div className="animate-fade-in absolute inset-0 bg-overlay/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "animate-sheet-in sm:animate-pop-in relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-popover text-popover-foreground shadow-pop outline-none sm:max-h-[84vh] sm:rounded-2xl",
          widths[size],
        )}
      >
        <div className={cn("flex items-center gap-2 px-3 pt-3", hideTitle ? "" : "border-b pb-3")}>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="閉じる">
            <X className="h-5 w-5" aria-hidden />
          </Button>
          <h2 id={titleId} className={cn("flex-1 truncate text-base font-bold", hideTitle && "sr-only")}>
            {title}
          </h2>
          {headerRight}
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="safe-bottom border-t bg-popover px-4 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ Misc */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("overflow-hidden rounded-2xl border bg-card", className)}>{children}</section>;
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" | "success" | "warning" }) {
  const tones = {
    muted: "bg-muted text-muted-foreground",
    primary: "bg-accent text-accent-foreground",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", tones[tone])}>{children}</span>;
}
