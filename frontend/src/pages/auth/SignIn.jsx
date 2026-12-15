import { useState } from "react";
import { AuthLink } from "../../components/auth/AuthLayout";
import AuthForm from "../../components/auth/AuthForm";
import { EmailInput } from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import { useAuth } from "../../context/AuthContext";

export default function SignIn() {
  const [staff, setStaff] = useState(false);
  const { login } = useAuth();
  return (
    <>
      <div className="arrival" aria-hidden="true">
        <svg width="56" height="60" viewBox="0 0 56 60">
          <ellipse cx="28" cy="55" rx="12" ry="2.1" fill="#c2d7b6" />
          <path
            fill="#285738"
            d="M28 52C20 44 6 33 6 23a22 22 0 0 1 44 0c0 10-14 21-22 29Z"
          />
          <path fill="white" d="M14 15h7l7 15 7-15h7L30 37h-4Z" />
          <path fill="#afd299" d="M24 15h8l-4 9Z" />
        </svg>
      </div>
      <h1>
        {staff ? <>Staff <em>sign in</em></> : <>Welcome <em>back</em></>}
      </h1>
      <div className="flex justify-center gap-2 my-4" role="group" aria-label="Account type">
        {["Citizen", "Admin / Officer"].map((label, i) => (
          <button type="button" key={label} aria-pressed={staff === Boolean(i)}
            className="rounded-full border px-4 py-2"
            style={staff === Boolean(i) ? {background:"#245c43", color:"white"} : {}}
            onClick={() => setStaff(Boolean(i))}>{label}</button>
        ))}
      </div>
      {staff && <p>Use the email and password issued by your administrator.</p>}
      <AuthForm key={String(staff)} action={login} label={staff ? "Sign in as staff" : "Sign in"}>
        {(errors) => (
          <>
            <EmailInput errors={errors} />
            <PasswordInput
              current
              errors={errors}
              action={
                <AuthLink to="/forgot-password">Forgot password?</AuthLink>
              }
            />
          </>
        )}
      </AuthForm>
      {!staff && <p className="join">
        New citizen?{" "}
        <AuthLink to="/register">Create a citizen account</AuthLink>
      </p>}
      <p className="join">
        <AuthLink to="/verify-email">Verify email</AuthLink>
      </p>
    </>
  );
}
