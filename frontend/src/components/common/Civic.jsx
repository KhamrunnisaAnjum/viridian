import { Link } from "react-router-dom";
import { CircleAlert, Info } from "lucide-react";
export function Action({ to, variant = "primary", ...props }) {
  const Element = to ? Link : "button";
  return (
    <Element
      {...(to ? { to } : {})}
      className={"action action-" + variant}
      {...props}
    />
  );
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Notice({ error = false, children }) {
  const Icon = error ? CircleAlert : Info;
  return (
    <div className={"notice" + (error ? " error" : "")}>
      <Icon aria-hidden="true" size={17} />
      <div>{children}</div>
    </div>
  );
}
export function Status({ value }) {
  return (
    <span className="status" data-state={value}>
      {value}
    </span>
  );
}
export function Surface({ children, className = "" }) {
  return <div className={"surface " + className}>{children}</div>;
}
