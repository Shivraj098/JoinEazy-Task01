import { Link, Route, Routes } from "react-router";
import { AppShell } from "./components/AppShell";
import { EmptyState } from "./components/ui";
import AssignmentFormPage from "./features/assignments/AssignmentFormPage";
import AssignmentPage from "./features/assignments/AssignmentPage";
import AuthPage from "./features/auth/AuthPage";
import { GuestOnly, RequireAuth, RequireStaff } from "./features/auth/guards";
import CoursePage from "./features/courses/CoursePage";
import DashboardPage from "./features/dashboard/DashboardPage";

function NotFoundPage() {
  return (
    <div className="p-6">
      <EmptyState title="Page not found">
        <Link to="/" className="font-semibold text-brand underline">
          Go to the home page
        </Link>
      </EmptyState>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<AuthPage key="sl" portal="STUDENT" mode="login" />} />
        <Route path="/register" element={<AuthPage key="sr" portal="STUDENT" mode="register" />} />
        <Route
          path="/professor/login"
          element={<AuthPage key="pl" portal="PROFESSOR" mode="login" />}
        />
        <Route
          path="/professor/register"
          element={<AuthPage key="pr" portal="PROFESSOR" mode="register" />}
        />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/courses/:courseId" element={<CoursePage />} />
          <Route path="/assignments/:assignmentId" element={<AssignmentPage />} />
          <Route element={<RequireStaff />}>
            <Route path="/courses/:courseId/assignments/new" element={<AssignmentFormPage />} />
            <Route path="/assignments/:assignmentId/edit" element={<AssignmentFormPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
