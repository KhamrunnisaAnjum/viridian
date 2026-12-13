import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Shore from "./Shore";
import Report from "../common/Report";
const links = [
  ["Home", "/"],
  ["Explore issues", "/#explore"],
  ["How it works", "/#how"],
  ["About", "/about"],
];
function Logo() {
  return (
    <Link className="logo" to="/">
      <img width="36" height="36" src="/mark.svg" alt="" />
      Viridian
    </Link>
  );
}
export default function Shell({ children }) {
  const [open, set] = useState(false),
    toggle = useRef(),
    loc = useLocation();
  useEffect(() => {
    const scroll = () =>
      document
        .querySelector("header")
        .classList.toggle("raised", window.scrollY > 8);
    scroll();
    window.addEventListener("scroll", scroll);
    return () => window.removeEventListener("scroll", scroll);
  }, [loc.pathname]);
  useEffect(() => {
    set(false);

    const target =
      document.getElementById(loc.hash.slice(1)) ||
      document.querySelector("main");
    target.focus({ preventScroll: true });
    if (loc.hash) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [loc]);

  const nav = links.map(([name, path]) => (
    <Link
      key={path}
      aria-current={loc.pathname + loc.hash === path ? "page" : undefined}
      to={path}
    >
      {name}
    </Link>
  ));
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            set(false);
            toggle.current.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) set(false);
        }}
      >
        <div className="wrap bar">
          <Logo />
          <button
            className="toggle"
            ref={toggle}
            aria-controls="nav"
            aria-expanded={open}
            aria-label="Navigation"
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav id="nav" className={open ? "open" : ""}>
            {nav}
            <Link to="/signin">Sign in</Link>
            <Report />
          </nav>
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      {loc.pathname === "/" ? (
        <Shore nav={nav} />
      ) : (
        <footer className="wrap">
          <div>
            <Logo />
            <p>Public grievances and civic issues</p>
            <p>Preview with fictional reports.</p>
          </div>
          <div>{nav}</div>
          <div>
            {[
              ["Track a complaint", "track"],
              ["Help and Support", "help"],
              ["Privacy Policy", "privacy"],
              ["Terms of Use", "terms"],
              ["Accessibility", "accessibility"],
            ].map(([label, url]) => (
              <Link key={url} to={"/" + url}>
                {label}
              </Link>
            ))}
          </div>
        </footer>
      )}
    </>
  );
}
