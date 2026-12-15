import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthLink } from "../../components/auth/AuthLayout";
import AuthForm from "../../components/auth/AuthForm";
import { EmailInput } from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import { available, request } from "../../services/extensions";
import { AuthError } from "../../services/authService";

export default function Recovery({ mode }) {
  const [params] = useSearchParams();
  const token = params.get("token")?.trim();
  const [result, set] = useState("");
  const reset = mode === "reset",
    verify = mode === "verify";
  const invalid =
    (reset || verify) &&
    (!token || token.length > 2048 || /\s/.test(token) || result === "invalid");
  const expired = result === "expired";
  const email = mode === "forgot" || mode === "resend";
  const title = {
    reset: "Reset password",
    forgot: "Forgot password?",
    verify: "Verify email",
    resend: "Resend verification",
  }[mode];
  const label = {
    reset: "Save new password",
    forgot: "Send reset link",
    verify: "Verify email",
    resend: "Send verification link",
  }[mode];
  async function send(values, signal) {
    if (!available(mode))
      throw new AuthError("Service unavailable. Nothing was sent or changed.");
    try {
      await request(
        mode,
        email
          ? { email: values.email }
          : reset
            ? { token, password: values.password }
            : { token },
        { signal },
      );
      if (!signal.aborted) set("done");
    } catch (e) {
      if (["expired", "invalid"].includes(e.code) && !email) set(e.code);
      else
        throw new AuthError(
          "Could not complete the request. Check your details and try again.",
        );
    }
  }
  return (
    <>
      <h1>{title}</h1>
      {result === "done" ? (
        <p role="status">
          {email
            ? "If the account is eligible, check your email."
            : reset
              ? "Password updated."
              : "Email verified."}
        </p>
      ) : (
        <>
          {invalid || expired ? (
            <p role="alert">
              {expired
                ? "This link has expired."
                : "This link is invalid or incomplete."}{" "}
              <AuthLink
                to={reset ? "/forgot-password" : "/resend-verification"}
              >
                Request a new link
              </AuthLink>
            </p>
          ) : null}
          {!available(mode) && (
            <p role="status">
              This service is currently unavailable.{" "}
              {email
                ? "No email will be sent."
                : "Your account will stay unchanged."}
            </p>
          )}
          {!(invalid || expired) && (
            <AuthForm action={send} label={label} disabled={invalid || expired}>
              {(errors) =>
                email ? (
                  <EmailInput errors={errors} />
                ) : reset ? (
                  <>
                    <PasswordInput errors={errors} newPassword showStrength />
                    <PasswordInput errors={errors} confirm />
                  </>
                ) : (
                  <p>Confirm the email linked to your account.</p>
                )
              }
            </AuthForm>
          )}
        </>
      )}
      <p className="join">
        <AuthLink to="/signin">Back to sign in</AuthLink>
        {verify && (
          <>
            {" "}
            · <AuthLink to="/resend-verification">Resend verification</AuthLink>
          </>
        )}
      </p>
    </>
  );
}
