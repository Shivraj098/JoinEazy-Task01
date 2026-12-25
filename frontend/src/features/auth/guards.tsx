import { Navigate, Outlet } from "react-router";
import { Loading } from "../../components/ui";
import { useAuth } from "./AuthContext";

const Checking = () => (
  <div className="mx-auto max-w-3xl p-6">
    <Loading label="Checking your session" />
  </div>
);

export function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <Checking />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

/** Sign-in and registration are only for signed-out visitors. */
export function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <Checking />;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

/** Keeps students out of authoring screens. The API enforces this independently. */
export function RequireStaff() {
  const { user } = useAuth();
  return user && user.role !== "STUDENT" ? <Outlet /> : <Navigate to="/" replace />;
}
