import { Link } from "react-router-dom";
import { ArrowUp, MapPinned, Search, CircleHelp } from "lucide-react";
import { roles, useAuth } from "../../context/AuthContext";
import hills from "../../assets/images/hills.png";
import "../../styles/shore.css";

const groups = [
  [
    "Report",
    [
      ["Report an issue", "/report"],
      ["Track a complaint", "/track"],
      ["Issue categories", "/#categories"],
    ],
  ],
  [
    "Support",
    [
      ["Help and support", "/help"],
      ["Sign in", "/signin"],
      ["Accessibility", "/accessibility"],
    ],
  ],
  [
    "Legal",
    [
      ["Privacy policy", "/privacy"],
      ["Terms of use", "/terms"],
    ],
  ],
];

export default function Shore({ nav }) {
  const { session } = useAuth();
  function back() {
    document.querySelector("main").focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <footer className="meadow">
      <div className="meadow-links">
        <div className="meadow-brand">
          <Link className="logo" to="/">
            <img width="30" height="30" src="/mark.svg" alt="" />
            Viridian
          </Link>
          <p>
            Report public grievances and civic issues, then track their
            progress.
          </p>
          <div className="meadow-tools">
            <Link
              to="/#explore"
              aria-label="Explore the map"
              title="Explore the map"
            >
              <MapPinned />
            </Link>
            <Link
              to="/track"
              aria-label="Track a complaint"
              title="Track a complaint"
            >
              <Search />
            </Link>
            <Link
              to="/help"
              aria-label="Help and support"
              title="Help and support"
            >
              <CircleHelp />
            </Link>
            <button onClick={back} aria-label="Back to top" title="Back to top">
              <ArrowUp />
            </button>
          </div>
        </div>
        <div>
          <h3>Explore</h3>
          {nav}
        </div>
        {groups.map(([name, links]) => (
          <div key={name}>
            <h3>{name}</h3>
            {links.map(([label, path]) => (
              <Link
                key={path}
                to={
                  session && path === "/signin"
                    ? roles[session.role].path
                    : path
                }
              >
                {session && path === "/signin" ? "My dashboard" : label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="meadow-credit">
        <span>Public grievances &amp; civic issues</span>
        <span>© {new Date().getFullYear()} Viridian</span>
        <span>Preview with fictional reports</span>
      </div>
      <div className="meadow-view" aria-hidden="true">
        <img src={hills} alt="" loading="lazy" />
        <svg viewBox="0 0 800 267" preserveAspectRatio="none">
          <defs>
            <clipPath id="meadow-sky">
              <path d="M0 0H800V180C680 169 590 140 501 142C428 142 339 167 291 169C186 157 137 125 0 153Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#meadow-sky)">
            <text
              x="45"
              y="164"
              textLength="698"
              lengthAdjust="spacingAndGlyphs"
            >
              Viridian
            </text>
          </g>
        </svg>
      </div>
    </footer>
  );
}
