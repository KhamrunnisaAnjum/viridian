export default function AuthInput({
  name,
  label,
  error,
  action,
  control,
  hint,
  ...props
}) {
  return (
    <div className="auth-field">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={name}>{label}</label>
        {action}
      </div>
      <div className="auth-control">
        <input
          required
          id={name}
          name={name}
          aria-invalid={!!error}
          aria-describedby={error || hint ? name + "-help" : undefined}
          {...props}
        />
        {control}
      </div>
      {(error || hint) && (
        <div id={name + "-help"} className={error ? "auth-error" : "auth-hint"}>
          {error || hint}
        </div>
      )}
    </div>
  );
}
export function EmailInput({ errors }) {
  return (
    <AuthInput
      name="email"
      label="Email address"
      placeholder="you@example.com"
      autoComplete="email"
      type="email"
      error={errors.email}
    />
  );
}
