export type Variant = "primary" | "secondary";

const base =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-line bg-white text-ink hover:bg-paper",
};

/** Shared with links that should look like buttons. */
export const buttonClass = (variant: Variant = "primary") => `${base} ${variants[variant]}`;
