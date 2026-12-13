import { useEffect } from "react";
import Lenis from "lenis";
import { useLocation } from "react-router-dom";
import Hero from "../../components/home/Hero";
import LocalIssues from "../../components/home/LocalIssues";
import Journey, { Progress } from "../../components/home/Journey";
import Explore from "../../components/home/Explore";
import "../../styles/landing.css";
export default function Home() {
  const location = useLocation();
  const reference = new URLSearchParams(location.search).get("issue");
  useEffect(() => {
    const media = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let wheel;
    function configure() {
      wheel?.destroy();
      wheel = media.matches
        ? new Lenis({
            autoRaf: true,
            lerp: 0.16,
            prevent: (node) =>
              node.matches(
                ".leaflet-container, .explorer ul, .sheet-body, select, input",
              ),
          })
        : null;
    }
    // Relinquish any remaining momentum before a link, key or slider takes over.
    function interrupt() {
      if (wheel?.isScrolling === "smooth") {
        wheel.scrollTo(window.scrollY, { immediate: true });
      }
    }
    configure();
    media.addEventListener("change", configure);
    window.addEventListener("pointerdown", interrupt, true);
    window.addEventListener("keydown", interrupt, true);
    return () => {
      media.removeEventListener("change", configure);
      window.removeEventListener("pointerdown", interrupt, true);
      window.removeEventListener("keydown", interrupt, true);
      wheel?.destroy();
    };
  }, []);
  return (
    <>
      <Hero />
      <Progress />
      <Explore key={reference ? location.key : "map"} reference={reference} />
      <LocalIssues />
      <Journey />
    </>
  );
}
