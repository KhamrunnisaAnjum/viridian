import { passwordHint } from "../../utils/validation";

export default function PasswordStrength({ rating }) {
  return (
    <div className="strength" aria-live="polite">
      {rating ? (
        <>
          <meter
            min="0"
            max="4"
            value={["", "Too short", "Weak", "Fair", "Strong"].indexOf(rating)}
            aria-label="Password strength"
          />{" "}
          {rating === "Too short"
            ? "Use at least 8 characters."
            : "Strength: " + rating}
        </>
      ) : (
        passwordHint
      )}
    </div>
  );
}
