import type { ReactNode } from "react";

/** Brand panel beside the form on wide screens; a compact header on phones. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[2fr_3fr]">
      <aside className="flex flex-col justify-between gap-6 bg-ink px-6 py-6 text-white lg:p-12">
        <p className="font-serif text-2xl font-bold">Joineazy</p>
        <div className="hidden lg:block">
          <p className="max-w-sm font-serif text-4xl leading-tight font-semibold">
            Coursework, groups and submissions in one place.
          </p>
          <ul className="mt-8 space-y-3 text-white/80">
            <li>Students see every course and what is due next.</li>
            <li>Group leaders acknowledge once for the whole team.</li>
            <li>Professors see who has submitted and who has not.</li>
          </ul>
        </div>
        <p className="hidden text-sm text-white/60 lg:block">
          Files are uploaded to your professor’s OneDrive link.
        </p>
      </aside>
      <main className="flex items-start justify-center px-4 py-10 lg:items-center">
        <div className="w-full max-w-sm animate-rise">{children}</div>
      </main>
    </div>
  );
}
