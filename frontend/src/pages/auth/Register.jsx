import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthLink } from "../../components/auth/AuthLayout";
import AuthForm from "../../components/auth/AuthForm";
import AuthInput, { EmailInput } from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import { authService } from "../../services/authService";

export default function Register() {
  const [done, setDone] = useState(false);
  async function register(values, signal) {
    await authService.register(values, signal);
    if (!signal.aborted) setDone(true);
  }
  return (
    <>
      <h1>
        Create a <em>citizen account</em>
      </h1>
      <p>
        Already have an account? <AuthLink to="/signin">Sign in</AuthLink>
      </p>
      {done ? (
        <p role="status">
          Check your inbox for your verification token.{" "}
          <AuthLink to="/verify-email">Verify email</AuthLink>
        </p>
      ) : (
        <AuthForm action={register} label="Create account">
          {(errors) => (
            <>
              <AuthInput
                name="fullName"
                autoComplete="name"
                label="Full name"
                error={errors.fullName}
              />
              <EmailInput errors={errors} />

              <PasswordInput errors={errors} showStrength />
              <PasswordInput errors={errors} confirm />
              <div>
                <label className="agreement">
                  <input
                    type="checkbox"
                    name="agreement"
                    required
                    aria-invalid={!!errors.agreement}
                    aria-describedby={
                      errors.agreement ? "terms-error" : undefined
                    }
                  />
                  <span>
                    I agree to the{" "}
                    <Link to="/terms" target="_blank" rel="noopener">
                      Terms of Use
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" target="_blank" rel="noopener">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.agreement && (
                  <p id="terms-error" className="auth-error">
                    {errors.agreement}
                  </p>
                )}
              </div>
            </>
          )}
        </AuthForm>
      )}
    </>
  );
}
