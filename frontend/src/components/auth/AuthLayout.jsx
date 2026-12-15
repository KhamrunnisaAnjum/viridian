import { useLayoutEffect, useRef } from "react";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useOutletContext,
} from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { roles, useAuth } from "../../context/AuthContext";
import town from "../../assets/images/town.png";
import "../../styles/auth.css";

export function AuthLink({ to, ...props }) {
  const next = useOutletContext();
  return <Link to={to + next} {...props} />;
}
export default function AuthLayout() {
  const { pathname, search, key } = useLocation();
  const { session, restoring } = useAuth();
  const main = useRef(null);
  const route = pathname.toLowerCase().split("/")[1];
  const destination = new URLSearchParams(search).get("next");
  const allowedDestination = /^\/(report(\?(draft|edit)=[A-Za-z0-9-]+)?|citizen\/complaints(\/[A-Za-z0-9-]+)?|track\?ref=CIV-\d{8}-[0-9A-F]{32})$/;
  const next = allowedDestination.test(destination)
    ? "?next=" + encodeURIComponent(destination)
    : "";
  useLayoutEffect(() => {
    if (!main.current) return;
    document.title =
      (main.current.querySelector("h1")?.textContent || "Account") +
      " | Viridian";
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current.focus({ preventScroll: true });
  }, [key, restoring]);
  if (session && !["verify-email","resend-verification","reset-password"].includes(route))
    return (
      <Navigate
        replace
        to={
          session.role === "citizen" && next
            ? destination
            : roles[session.role].path
        }
      />
    );
  return (
    <div className={"auth-page auth-" + route}>
      <div className="auth-landscape" aria-hidden="true">
        <div className="townscape">
          <img alt="" src={town} fetchPriority="high" />
        </div>
        {route === "signin" && (
          <svg className="seabirds" viewBox="0 0 140 60">
            <path d="M5 37q8 -3 15 3q1 -7 13 -9M51 15q10 -2 17 6q4 -11 19 -12M84 42q8 0 12 5q3 -6 12 -5M114 20q5 -2 9 2q2 -5 9 -6" />
          </svg>
        )}
        <i />
        <i />
        <i />
      </div>
      <header>
        <div className="bar auth-top">
          <Link className="logo auth-brand" to="/">
            <img width="27" height="27" src="/mark.svg" alt="" />
            Viridian
          </Link>
          <Link className="auth-home action action-secondary" to="/">
            <ArrowLeft aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </header>
      <main className="auth-content" ref={main} tabIndex={-1} key={key}>
        {restoring ? (
          <p role="status">Checking your session…</p>
        ) : (
          <Outlet context={next} />
        )}
      </main>
    </div>
  );
}
