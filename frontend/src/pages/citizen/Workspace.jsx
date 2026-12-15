import { useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { roles, useAuth } from "../../context/AuthContext";
import town from "../../assets/images/town.png";
import "../../styles/grievances.css";

export default function Workspace({ children }) {
  const { session } = useAuth();
  const { key } = useLocation();
  const main = useRef(null);
  useLayoutEffect(() => {
    const node = main.current;
    document.title =
      (node.querySelector("h1")?.textContent || "Complaints") + " | Viridian";
    window.scrollTo({ top: 0, behavior: "instant" });
    node.focus({ preventScroll: true });
  }, [key]);
  return (
    <div className="civic-work">
      <div className="civic-scenery" aria-hidden="true">
        <div className="townscape">
          <img src={town} alt="" />
        </div>
      </div>
      <header>
        <div className="bar auth-top">
          <Link className="logo" to="/">
            <img width="27" height="27" src="/mark.svg" alt="" />
            Viridian
          </Link>
          <Link
            className="auth-home action action-secondary"
            to={session ? roles[session.role].path : "/"}
          >
            <ArrowLeft aria-hidden="true" />
            {session ? "Dashboard" : "Back to home"}
          </Link>
        </div>
      </header>
      <main className="civic-main" ref={main} tabIndex={-1} key={key}>
        {children}
      </main>
    </div>
  );
}
