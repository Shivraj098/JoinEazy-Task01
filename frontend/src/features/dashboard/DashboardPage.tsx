import { useState } from "react";
import { Button } from "../../components/Button";
import { Alert, EmptyState, Loading, PageHeader } from "../../components/ui";
import { plural } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import { CourseFormDialog } from "../courses/CourseFormDialog";
import { CourseGrid } from "../courses/CourseGrid";
import { JoinCourseDialog } from "../courses/JoinCourseDialog";

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, reload } = useResource<Dashboard>("/dashboard");
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const staff = user?.role !== "STUDENT";

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading your courses" />;

  const { summary, courseCount, studentCount, assignmentCount } = data.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === "ADMIN" ? "All courses" : "My courses"}
        detail={
          summary.total > 0 &&
          `${plural(summary.pending, "submission")} pending, ${summary.overdue} overdue`
        }
      >
        {staff ? (
          <Button onClick={() => setCreating(true)}>New course</Button>
        ) : (
          <Button onClick={() => setJoining(true)}>Join course</Button>
        )}
      </PageHeader>

      {staff && courseCount > 0 && (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
          {[
            ["Courses", courseCount],
            ["Students", studentCount ?? 0],
            ["Assignments", assignmentCount],
            ["Submission rate", `${summary.completionPercentage}%`],
          ].map(([label, value]) => (
            <div key={label} className="bg-white p-4">
              <dt className="text-muted">{label}</dt>
              <dd className="font-serif text-3xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {data.courses.length === 0 ? (
        <EmptyState title="No courses yet">
          {staff
            ? "Create a course, then share its join code with your students."
            : "Choose “Join course” and enter the code your professor shared."}
        </EmptyState>
      ) : (
        <CourseGrid courses={data.courses} staff={staff} />
      )}

      {creating && (
        <CourseFormDialog
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            reload();
          }}
        />
      )}

      {joining && (
        <JoinCourseDialog
          onClose={() => setJoining(false)}
          onJoined={() => {
            setJoining(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
