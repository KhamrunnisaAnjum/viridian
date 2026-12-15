export const passwordHint = "Use at least 8 characters.";

export function strength(value) {
  if (!value) return "";
  if (value.length < 8) return "Too short";
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((test) =>
    test.test(value),
  ).length;
  return value.length >= 14 && variety >= 3
    ? "Strong"
    : value.length >= 10 && variety >= 2
      ? "Fair"
      : "Weak";
}
export function readFields(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const key of ["fullName", "email", "mobile"])
    if (key in values) values[key] = values[key].trim();
  if (form.elements.namedItem("agreement"))
    values.agreement = values.agreement === "on";
  return values;
}
export function validate(values) {
  const errors = {};
  if ("fullName" in values && !values.fullName)
    errors.fullName = "Enter your full name.";
  if ("email" in values && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
    errors.email = "Enter a valid email address.";
  if (
    "mobile" in values &&
    !/^\+?\d{7,15}$/.test(values.mobile.replace(/[ ()-]/g, ""))
  )
    errors.mobile = "Enter a mobile number with 7 to 15 digits.";
  if ("password" in values && !values.password)
    errors.password = "Enter your password.";
  if ("confirm" in values) {
    if (values.password.length < 8)
      errors.password = "Use at least 8 characters.";
    if (!values.confirm || values.password !== values.confirm)
      errors.confirm = "Enter the same password in both fields.";
  }
  if (values.agreement === false)
    errors.agreement = "Accept the terms and privacy policy to register.";
  return errors;
}
