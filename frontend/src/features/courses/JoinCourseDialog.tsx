import { useState, type SyntheticEvent } from "react";
import { Button } from "../../components/Button";
import { FormField } from "../../components/FormField";
import { Dialog } from "../../components/ui";
import { api, getFieldErrors } from "../../lib/api";
import { errorMessage } from "../../lib/useResource";

export function JoinCourseDialog({
  onClose,
  onJoined,
}: {
  onClose: () => void;
  onJoined: () => void;
}) {
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api.post("/courses/join", { joinCode });
      onJoined();
    } catch (cause) {
      setError(getFieldErrors(cause).joinCode ?? errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Join a course" onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
        <FormField
          label="Course code from your professor"
          value={joinCode}
          onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
          error={error}
          autoComplete="off"
          maxLength={12}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy} disabled={joinCode.trim().length < 6}>
            Join course
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
