import { useState } from "react";
import { Button } from "../../components/Button";
import { Alert, EmptyState, Loading, PageHeader } from "../../components/ui";
import { plural } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import { CourseGrid } from "../courses/CourseGrid";
import { JoinCourseDialog } from "../courses/JoinCourseDialog";

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, reload } = useResource<Dashboard>("/dashboard");
  const [joining, setJoining] = useState(false);
  const staff = user?.role !== "STUDENT";

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading your courses" />;

  const { summary } = data.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My courses"
        detail={
          summary.total > 0 &&
          `${plural(summary.pending, "submission")} pending, ${summary.overdue} overdue`
        }
      >
        {!staff && <Button onClick={() => setJoining(true)}>Join course</Button>}
      </PageHeader>

      {data.courses.length === 0 ? (
        <EmptyState title="No courses yet">
          {staff
            ? "Courses you teach will appear here."
            : "Choose “Join course” and enter the code your professor shared."}
        </EmptyState>
      ) : (
        <CourseGrid courses={data.courses} staff={staff} />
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
