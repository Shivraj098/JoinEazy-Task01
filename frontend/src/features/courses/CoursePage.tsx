import { Link, useParams, useSearchParams } from "react-router";
import { Tabs } from "../../components/Tabs";
import { Alert, Loading, PageHeader } from "../../components/ui";
import type { Course } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import { GroupPanel } from "../groups/GroupPanel";
import { StudentAssignmentList, type StudentAssignment } from "./StudentAssignmentList";

export default function CoursePage() {
  const { courseId = "" } = useParams();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const course = useResource<{ course: Course }>(`/courses/${courseId}`);
  const assignments = useResource<{ assignments: StudentAssignment[] }>(
    `/courses/${courseId}/assignments`,
  );
  const tab = params.get("tab") === "group" ? "group" : "assignments";

  if (course.error) return <Alert>{course.error}</Alert>;
  if (!course.data || !user) return <Loading label="Loading course" />;
  const { code, title, description, professor } = course.data.course;

  return (
    <div className="space-y-6">
      <Link to="/" className="font-semibold text-brand hover:underline">
        ← My courses
      </Link>
      <PageHeader title={title} detail={`${code}, taught by ${professor.name}`} />
      {description && <p className="max-w-3xl whitespace-pre-wrap">{description}</p>}
      <Tabs
        active={tab}
        tabs={[
          { id: "assignments", label: "Assignments" },
          { id: "group", label: "My group" },
        ]}
      />
      {tab === "group" ? (
        <GroupPanel courseId={courseId} userId={user.id} />
      ) : assignments.error ? (
        <Alert>{assignments.error}</Alert>
      ) : assignments.data ? (
        <StudentAssignmentList assignments={assignments.data.assignments} />
      ) : (
        <Loading label="Loading assignments" />
      )}
    </div>
  );
}
