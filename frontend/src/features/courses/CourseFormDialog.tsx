import { useState, type SyntheticEvent } from "react";
import { Button } from "../../components/Button";
import { FormField } from "../../components/FormField";
import { Alert, Dialog } from "../../components/ui";
import { api, getFieldErrors } from "../../lib/api";
import type { Course } from "../../lib/types";
import { errorMessage } from "../../lib/useResource";

export function CourseFormDialog({
  course,
  onClose,
  onSaved,
}: {
  course?: Course;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState({
    code: course?.code ?? "",
    title: course?.title ?? "",
    description: course?.description ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const bind = (name: keyof typeof values) => ({
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    setErrors({});
    try {
      if (course) await api.patch(`/courses/${course.id}`, values);
      else await api.post("/courses", values);
      onSaved();
    } catch (cause) {
      const fields = getFieldErrors(cause);
      setErrors(fields);
      if (Object.keys(fields).length === 0) setProblem(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Dialog title={course ? "Edit course" : "New course"} onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
        {problem && <Alert>{problem}</Alert>}
        <FormField
          label="Course code"
          hint="For example, CS301."
          maxLength={20}
          {...bind("code")}
        />
        <FormField label="Course title" maxLength={120} {...bind("title")} />
        <FormField label="Short description (optional)" maxLength={2000} {...bind("description")} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {course ? "Save changes" : "Create course"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
