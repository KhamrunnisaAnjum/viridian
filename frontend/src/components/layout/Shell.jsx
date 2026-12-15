import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { roles, useAuth } from "../../context/AuthContext";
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
const siteTitle = document.title;

// Store positions by history entry, including multiple entries on the same page.
function usePageNavigation(location) {
  const navigation = useNavigationType();
  const previous = useRef(null);
  const positions = useRef(new Map());
  useLayoutEffect(() => {
    const original = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = original;
    };
  }, []);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = location;
    const main = document.getElementById("content");
    const title = main.querySelector("h1")?.textContent;
    document.title =
      location.pathname === "/" || !title ? siteTitle : title + " | Viridian";
    const saved = positions.current.get(location.key);
    const restoring = navigation === "POP" && saved !== undefined;
    const mapChange =
      from?.pathname === "/" &&
      location.pathname === "/" &&
      (navigation === "POP"
        ? restoring &&
          from.hash === location.hash &&
          (from.state?.mapUpdate || location.state?.mapUpdate)
        : location.state?.mapUpdate);
    if (!mapChange) {
      const issueLink =
        location.pathname === "/" &&
        new URLSearchParams(location.search).has("issue");
      const anchor = document.getElementById(
        location.hash.slice(1) || (issueLink ? "explore" : ""),
      );
      const target =
        anchor && main.contains(anchor) && anchor.hasAttribute("tabindex")
          ? anchor
          : main;
      // A fresh visit starts before the skip link in the tab order.
      if (from || anchor) target.focus({ preventScroll: true });
      if (restoring || target === main)
        window.scrollTo({ top: restoring ? saved : 0, behavior: "instant" });
      else target.scrollIntoView({ block: "start" });
    } else if (restoring) {
      window.scrollTo({ top: saved, behavior: "instant" });
    }
    if (navigation === "REPLACE" && from) positions.current.delete(from.key);
    function remember() {
      positions.current.set(location.key, window.scrollY);
    }
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [location, navigation]);
}

export default function Shell() {
  const { session } = useAuth();
  const [open, set] = useState(false),
    toggle = useRef(),
    loc = useLocation();
  useEffect(() => {
    const scroll = () =>
      document
        .querySelector("header")
        ?.classList.toggle("raised", window.scrollY > 8);
    scroll();
    window.addEventListener("scroll", scroll);
    return () => window.removeEventListener("scroll", scroll);
  }, [loc.pathname]);
  usePageNavigation(loc);
  useEffect(() => {
    set(false);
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
      <Link className="skip" to={{ search: loc.search, hash: "#content" }}>
        Skip to content
      </Link>
      <header
        onKeyDown={(e) => {
          if (open && e.key === "Escape") {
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
            {session ? (
              <Link to={roles[session.role].path}>
                {session.demo ? "Demo dashboard" : "My dashboard"}
              </Link>
            ) : (
              <Link to="/signin">Sign in</Link>
            )}
            <Report />
          </nav>
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <Shore nav={nav} />
    </>
  );
}
