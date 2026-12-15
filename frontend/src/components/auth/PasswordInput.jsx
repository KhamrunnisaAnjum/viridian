import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { strength, passwordHint } from "../../utils/validation";
import AuthInput from "./AuthInput";
import PasswordStrength from "./PasswordStrength";

export default function PasswordInput({
  errors,
  confirm = false,
  current = false,
  action,
  showStrength = false,
  newPassword = false,
}) {
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState("");
  const name = confirm ? "confirm" : "password";
  const label = confirm
    ? "Confirm password"
    : newPassword
      ? "New password"
      : "Password";
  const Icon = visible ? EyeOff : Eye;
  return (
    <AuthInput
      name={name}
      label={label}
      error={errors[name]}
      action={action}
      type={visible ? "text" : "password"}
      placeholder="••••••••"
      autoComplete={current ? "current-password" : "new-password"}
      onChange={
        showStrength
          ? (event) => setRating(strength(event.target.value))
          : undefined
      }
      hint={
        showStrength ? (
          <PasswordStrength rating={rating} />
        ) : newPassword ? (
          passwordHint
        ) : null
      }
      control={
        <button
          className="password-eye"
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
        >
          <Icon size={22} aria-hidden="true" />
        </button>
      }
    />
  );
}
