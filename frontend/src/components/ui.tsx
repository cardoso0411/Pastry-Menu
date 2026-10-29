import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertCircle, ShoppingBag, Star } from "lucide-react";
export const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50";
export function Button({
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`${buttonClass} ${className}`} {...props} />;
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-line bg-paper p-5 md:p-7 ${className}`}
    >
      {children}
    </section>
  );
}
export function ErrorBox({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="my-5 flex flex-wrap items-center gap-3 rounded-2xl border border-brand/20 bg-brand/5 p-5 text-sm text-brand"
    >
      <AlertCircle size={20} />
      <span className="flex-1">{message}</span>
      {retry && (
        <button className="font-bold underline" onClick={retry}>
          Tentar novamente
        </button>
      )}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <Panel className="my-8 flex flex-col items-center gap-4 py-14 text-center">
      <ShoppingBag className="text-brand" size={36} />
      <div className="text-muted">{children}</div>
    </Panel>
  );
}
export function Loading() {
  return (
    <p role="status" className="py-12 text-center text-muted">
      Carregando…
    </p>
  );
}
export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-full bg-brand text-gold">
        <Star fill="currentColor" size={23} />
      </span>
      <span className="leading-tight">
        <strong className="block font-display text-lg">PASTELARIA</strong>
        <span className="block text-xs font-bold tracking-[.35em] text-brand">
          ESTRELA
        </span>
      </span>
    </span>
  );
}
export function Title({
  eyebrow,
  children,
}: {
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-8">
      {eyebrow && (
        <p className="mb-3 text-xs font-bold uppercase tracking-[.18em] text-brand">
          {eyebrow}
        </p>
      )}
      <h1 className="text-4xl md:text-5xl">{children}</h1>
    </div>
  );
}
