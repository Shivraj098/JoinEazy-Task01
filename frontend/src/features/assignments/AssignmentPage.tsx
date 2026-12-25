import { useParams } from "react-router";
import { Alert, Loading } from "../../components/ui";
import type { Assignment, StudentState } from "../../lib/types";
import { useResource } from "../../lib/useResource";
import { useAuth } from "../auth/AuthContext";
import StudentAssignmentDetail from "./StudentAssignmentDetailPage";

export default function AssignmentPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { data, error, reload } = useResource<{ assignment: Assignment; state: StudentState }>(
    `/assignments/${assignmentId}`,
  );

  if (error) return <Alert>{error}</Alert>;
  if (!data || !user) return <Loading label="Loading assignment" />;
  return <StudentAssignmentDetail {...data} userId={user.id} onChange={reload} />;
}
