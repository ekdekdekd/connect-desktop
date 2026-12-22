import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Btn({
  children,
  onClick,
  variant = "secondary",
  className = "",
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === "primary"
      ? "bg-ekd-gold text-ekd-charcoal hover:bg-ekd-light-gold"
      : variant === "danger"
        ? "bg-ekd-maroon text-ekd-ivory border border-ekd-ivory/55"
        : variant === "ghost"
          ? "border border-ekd-ivory/25 text-ekd-ivory"
          : "border border-ekd-navy/35 text-ekd-navy";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 font-semibold transition hover:-translate-y-px disabled:opacity-60 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`grid gap-3 rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold" htmlFor={id}>
      {label}
      {children}
    </label>
  );
}

export const inputClass =
  "rounded-md border border-ekd-brown/20 bg-white px-3 py-2.5 font-normal";
