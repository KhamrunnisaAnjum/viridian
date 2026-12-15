import { useContext, useRef, useState, useSyncExternalStore } from "react";
import {
  motion as Motion,
  useScroll,
  useTransform,
  useMotionValueEvent,
} from "motion/react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowUp, ArrowDown } from "lucide-react";
import { Category } from "../../context/Category";
import { categories } from "../../data/demo";
import "../../styles/issues.css";
const sources = import.meta.glob("../../assets/images/topic-*.webp", {
  eager: true,
  import: "default",
});
const colors = [
  "#336b60",
  "#d6bea1",
  "#a6bbae",
  "#f6dda6",
  "#507973",
  "#9e906c",
  "#93aa86",
  "#41665e",
];
const desktop = window.matchMedia(
  "(min-width: 850px) and (min-height: 570px) and (prefers-reduced-motion: no-preference)",
);
function subscribe(onChange) {
  desktop.addEventListener("change", onChange);
  return () => desktop.removeEventListener("change", onChange);
}
function Card({ index, title, progress, active, layered }) {
  const { choose } = useContext(Category);
  const depth = useTransform(progress, (p) =>
    Math.max(-1, Math.min(4, index - p)),
  );
  const y = useTransform(
    depth,
    [-1, -0.5, 0, 4],
    ["115%", "48%", "0%", "-20%"],
  );
  const scale = useTransform(depth, [-1, 0, 4], [1.06, 1, 0.8]);
  const rotateX = useTransform(depth, [-1, -0.5, 0], [50, 24, 0]);
  const opacity = useTransform(depth, [-1, -0.66, 4], [0, 1, 1]);
  return (
    <Motion.div
      className="issue-card"
      inert={layered && active !== index}
      style={{
        background: colors[index],
        ...(layered
          ? { y, scale, rotateX, opacity, zIndex: categories.length - index }
          : {}),
      }}
    >
      <Link to="/report" onClick={() => choose(title)}>
        <img
          src={sources["../../assets/images/topic-" + index + ".webp"]}
          alt=""
          loading="lazy"
        />
        <span>{title}</span>
        <ArrowUpRight />
      </Link>
    </Motion.div>
  );
}
export default function LocalIssues() {
  const layered = useSyncExternalStore(subscribe, () => desktop.matches);
  const ref = useRef(null);
  const [active, setActive] = useState(0);
  const last = categories.length - 1;
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  // Ease each peel independently, keeping the card centres at the same scroll positions.
  const progress = useTransform(scrollYProgress, (p) => {
    const position = p * last;
    const t = position - Math.floor(position);
    return position + 0.65 * t * (1 - t) * (2 * t - 1);
  });
  const category = useTransform(progress, Math.round);
  useMotionValueEvent(category, "change", setActive);
  function move(i) {
    const box = ref.current.getBoundingClientRect();
    window.scrollTo({
      top: scrollY + box.top + ((box.height - innerHeight) * i) / last,
      behavior: "smooth",
    });
  }
  return (
    <section
      id="categories"
      tabIndex={-1}
      ref={ref}
      className={"issue-gallery" + (layered ? " layered" : "")}
    >
      <div className="wrap issue-layout">
        <div className="issue-copy">
          <p className="eyebrow">Report an issue</p>
          <h2>
            Local <em>issues</em>
          </h2>
          <p>
            From potholes to broken lights, choose a category to start a sample
            report.
          </p>
          {layered && (
            <div className="issue-controls">
              <button
                aria-label="Previous category"
                disabled={!active}
                onClick={() => move(active - 1)}
              >
                <ArrowUp />
              </button>
              <button
                aria-label="Next category"
                disabled={active === last}
                onClick={() => move(active + 1)}
              >
                <ArrowDown />
              </button>
              <span aria-live="polite">
                0{active + 1} / 0{categories.length}
              </span>
            </div>
          )}
          <Link className="issue-skip" to="/#how">
            How reporting works <ArrowDown size={16} />
          </Link>
        </div>
        <div className="issue-perspective">
          <div className="issue-pile">
            {categories.map((title, index) => (
              <Card
                key={title}
                {...{ index, title, active, progress, layered }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
