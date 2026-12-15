import { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AuthError } from "../../services/authService";
import { readFields, validate } from "../../utils/validation";

export default function AuthForm({ children, action, label, notice, disabled }) {
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  function check(event) {
    const field = event.target.name;
    if (!field || !event.currentTarget.elements.namedItem(field)) return;
    const issues = validate(readFields(event.currentTarget));
    const blur = event.type === "blur";
    if (!blur) setFailure("");
    setErrors((old) => {
      const next = { ...old };
      if (blur || field in old) next[field] = issues[field];
      if (field === "password" && "confirm" in old)
        next.confirm = issues.confirm;
      return next;
    });
  }
  async function submit(event) {
    event.preventDefault();
    if (disabled||request.current) return;
    const form = event.currentTarget;
    const values = readFields(form);
    const issues = validate(values);
    setErrors(issues);
    setFailure("");
    const first = Object.keys(issues)[0];
    if (first) {
      form.elements.namedItem(first).focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      await action(values, controller.signal);
    } catch (error) {
      if(error.fields&&!controller.signal.aborted){setErrors(error.fields);form.elements.namedItem(Object.keys(error.fields)[0])?.focus()}
 if (!controller.signal.aborted)
        setFailure(
          error instanceof AuthError
            ? error.message
            : "We couldn’t complete your request. Please try again.",
        );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <form
      className="auth-form"
      noValidate
      onBlur={check}
      onChange={check}
      onSubmit={submit}
      aria-busy={busy}
    >
      {children(errors)}
      {(failure || notice) && (
        <p role="alert" className="auth-error">
          {failure || notice}
        </p>
      )}
      <button
        type="submit"
        className="action action-primary auth-submit"
        disabled={busy||disabled}
      >
        {label}
        {busy ? (
          <LoaderCircle aria-label="Loading" className="animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" />
        )}
      </button>
    </form>
  );
}
