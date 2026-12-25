import { useParams } from "react-router";
import { Alert, Loading } from "../../components/ui";
import type { Assignment, StudentState, Summary } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import { StaffAssignment } from "./StaffAssignment";
import StudentAssignmentDetail from "./StudentAssignmentDetailPage";

type AssignmentResponse =
  | { assignment: Assignment; state: StudentState }
  | { assignment: Assignment; summary: Summary; locked: boolean };

export default function AssignmentPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { data, error, reload } = useResource<AssignmentResponse>(`/assignments/${assignmentId}`);

  if (error) return <Alert>{error}</Alert>;
  if (!data || !user) return <Loading label="Loading assignment" />;
  if ("summary" in data) return <StaffAssignment assignment={data.assignment} />;
  return <StudentAssignmentDetail {...data} userId={user.id} onChange={reload} />;
}
