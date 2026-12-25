import { useState, type SyntheticEvent } from "react";
import { Link } from "react-router";
import { AuthLayout } from "../../components/AuthLayout";
import { Button } from "../../components/Button";
import { FormField } from "../../components/FormField";
import { Alert } from "../../components/ui";
import { getFieldErrors } from "../../lib/api";
import { errorMessage } from "../../lib/useResource";
import { useAuth } from "./AuthContext";
import type { Portal } from "./types";

type Mode = "login" | "register";

export const authPath = (portal: Portal, mode: Mode) =>
  portal === "STUDENT" ? `/${mode}` : `/professor/${mode}`;

interface FieldSpec {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
}

function fieldsFor(portal: Portal, mode: Mode): FieldSpec[] {
  const email = { name: "email", label: "Email", type: "email", autoComplete: "email" };
  const password = {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: mode === "login" ? "current-password" : "new-password",
    ...(mode === "register" ? { hint: "At least 8 characters." } : {}),
  };
  if (mode === "login") return [email, password];

  const extra: FieldSpec =
    portal === "STUDENT"
      ? { name: "studentId", label: "Student ID", hint: "The ID issued by your institution." }
      : {
          name: "accessCode",
          label: "Professor access code",
          type: "password",
          autoComplete: "off",
          hint: "Ask your Joineazy administrator for this code.",
        };
  return [{ name: "name", label: "Full name", autoComplete: "name" }, email, extra, password];
}

export default function AuthPage({ portal, mode }: { portal: Portal; mode: Mode }) {
  const { login, register } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fields = fieldsFor(portal, mode);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const input = Object.fromEntries(fields.map(({ name }) => [name, values[name] ?? ""]));
    const missing = fields.filter(({ name }) => !input[name]?.trim());
    if (missing.length > 0) {
      setFieldErrors(
        Object.fromEntries(missing.map(({ name, label }) => [name, `${label} is required.`])),
      );
      return;
    }

    setBusy(true);
    try {
      // On success the route guard moves to the dashboard.
      if (mode === "login") await login(input.email ?? "", input.password ?? "", portal);
      else await register(portal, input);
    } catch (error) {
      const serverFields = getFieldErrors(error);
      setFieldErrors(serverFields);
      if (Object.keys(serverFields).length === 0) setFormError(errorMessage(error));
      setBusy(false);
    }
  }

  const who = portal === "STUDENT" ? "Student" : "Professor";

  return (
    <AuthLayout>
      <nav aria-label="Account type" className="mb-8 grid grid-cols-2 rounded-md bg-line/60 p-1">
        {(["STUDENT", "PROFESSOR"] as const).map((option) => (
          <Link
            key={option}
            to={authPath(option, mode)}
            replace
            aria-current={option === portal ? "page" : undefined}
            className={`rounded px-3 py-2 text-center text-sm font-semibold ${
              option === portal ? "bg-white shadow-sm" : "text-muted"
            }`}
          >
            {option === "STUDENT" ? "Student" : "Professor"}
          </Link>
        ))}
      </nav>

      <h1 className="font-serif text-3xl font-bold">
        {mode === "login" ? `${who} sign in` : `Create ${who.toLowerCase()} account`}
      </h1>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-6 space-y-4">
        {formError && <Alert>{formError}</Alert>}
        {fields.map(({ name, ...field }) => (
          <FormField
            key={`${portal}-${name}`}
            {...field}
            value={values[name] ?? ""}
            onChange={(event) =>
              setValues((current) => ({ ...current, [name]: event.target.value }))
            }
            error={fieldErrors[name]}
            required
          />
        ))}
        <Button type="submit" busy={busy} className="w-full">
          {mode === "login" ? "Sign in" : "Create account"}
        </Button>
        {busy && (
          <p className="text-center text-sm text-muted">
            The first request after a quiet period can take a few seconds.
          </p>
        )}
      </form>

      <p className="mt-6 text-center text-muted">
        {mode === "login" ? "No account yet? " : "Already registered? "}
        <Link
          to={authPath(portal, mode === "login" ? "register" : "login")}
          className="font-semibold text-brand hover:underline"
        >
          {mode === "login" ? "Create one" : "Sign in"}
        </Link>
      </p>
    </AuthLayout>
  );
}
