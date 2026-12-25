import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Button } from "../../components/Button";
import { Tabs } from "../../components/Tabs";
import { Alert, Loading, PageHeader } from "../../components/ui";
import type { Course } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import { GroupPanel } from "../groups/GroupPanel";
import { CourseFormDialog } from "./CourseFormDialog";
import { StaffCourse } from "./StaffCourse";
import { StudentAssignmentList, type StudentAssignment } from "./StudentAssignmentList";

export default function CoursePage() {
  const { courseId = "" } = useParams();
  const { user } = useAuth();
  const { data, error, reload } = useResource<{ course: Course }>(`/courses/${courseId}`);
  const [editing, setEditing] = useState(false);

  if (error) return <Alert>{error}</Alert>;
  if (!data || !user) return <Loading label="Loading course" />;
  const { course } = data;
  const staff = user.role !== "STUDENT";

  return (
    <div className="space-y-6">
      <Link to="/" className="font-semibold text-brand hover:underline">
        ← {user.role === "ADMIN" ? "All courses" : "My courses"}
      </Link>
      <PageHeader
        title={course.title}
        detail={`${course.code}, taught by ${course.professor.name}`}
      >
        {staff && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit course
          </Button>
        )}
      </PageHeader>
      {course.description && <p className="max-w-3xl whitespace-pre-wrap">{course.description}</p>}

      {staff ? (
        <StaffCourse course={course} onChange={reload} />
      ) : (
        <StudentCourse courseId={courseId} userId={user.id} />
      )}

      {editing && (
        <CourseFormDialog
          course={course}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      )}
    </div>
  );
}

function StudentCourse({ courseId, userId }: { courseId: string; userId: string }) {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "group" ? "group" : "assignments";
  const { data, error } = useResource<{ assignments: StudentAssignment[] }>(
    `/courses/${courseId}/assignments`,
  );

  return (
    <>
      <Tabs
        active={tab}
        tabs={[
          { id: "assignments", label: "Assignments" },
          { id: "group", label: "My group" },
        ]}
      />
      {tab === "group" ? (
        <GroupPanel courseId={courseId} userId={userId} />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data ? (
        <StudentAssignmentList assignments={data.assignments} />
      ) : (
        <Loading label="Loading assignments" />
      )}
    </>
  );
}
