import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthLink } from "../../components/auth/AuthLayout";
import AuthForm from "../../components/auth/AuthForm";
import AuthInput, { EmailInput } from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import { authService, AuthError } from "../../services/authService";

function extractToken(value) {
  const raw = value.trim();
  return raw.match(/"token"\s*:\s*"([^"]+)"/)?.[1] || raw;
}

export default function Recovery({ mode }) {
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const forgot = mode === "forgot";
  const reset = mode === "reset";
  const title = forgot ? "Forgot password?" : reset ? "Reset password" : "Verify email";
  async function send(values, signal) {
    try {
      if (forgot) await authService.forgot(values.email, signal);
      else {
        const token = extractToken(values.token);
        if (!token || /\s/.test(token) || token.length > 2048)
          throw new AuthError("Paste the token from your email.");
        if (reset) await authService.reset(token, values.password, signal);
        else await authService.confirmEmail(token, signal);
      }
      if (!signal.aborted) setDone(true);
    } catch (error) {
      if (error.fields?.new_password) error.fields.password = error.fields.new_password;
      if (error.fields?.token) error.message = error.fields.token;
      throw error;
    }
  }
  return (
    <>
      <h1>{title}</h1>
      {done ? (
        <p role="status">{forgot ? "If your account exists, check your inbox and spam folder for reset instructions." :
          reset ? "Password updated. Sign in with your new password." : "Email verified. You can now sign in."}</p>
      ) : (
        <>
          {!forgot && <p>Paste the token or the JSON snippet from your email below.</p>}
          <AuthForm action={send} label={forgot ? "Request reset email" : reset ? "Save new password" : "Verify email"}>
            {(errors) => forgot ? <EmailInput errors={errors} /> : (
              <>
                <AuthInput name="token" label={reset ? "Reset token" : "Verification token"}
                  autoComplete="off" spellCheck={false} defaultValue={params.get("token") || ""}
                  error={errors.token} />
                {reset && <>
                  <PasswordInput errors={errors} newPassword showStrength />
                  <PasswordInput errors={errors} confirm />
                </>}
              </>
            )}
          </AuthForm>
        </>
      )}
      {forgot && <p className="join"><AuthLink to="/reset-password">Enter reset token</AuthLink></p>}
      {reset && !done && <p className="join"><AuthLink to="/forgot-password">Request a new reset email</AuthLink></p>}
      <p className="join"><AuthLink to="/signin">Back to sign in</AuthLink></p>
    </>
  );
}
