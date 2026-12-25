import { Link, Outlet } from "react-router";
import { useAuth } from "../features/auth/AuthContext";
import type { Role } from "../features/auth/types";
import { Button } from "./Button";

const roleLabels: Record<Role, string> = {
  STUDENT: "Student",
  PROFESSOR: "Professor",
  ADMIN: "Administrator",
};

export function AppShell() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only z-50 rounded bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="font-serif text-xl font-bold">
            Joineazy
          </Link>
          <Link to="/" className="font-semibold text-white/80 hover:text-white">
            My courses
          </Link>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <div className="min-w-0 text-right leading-tight">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="text-sm text-white/70">{roleLabels[user.role]}</p>
            </div>
            <Button variant="secondary" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 outline-none">
        <Outlet />
      </main>
    </div>
  );
}
