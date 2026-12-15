import { createElement, useState, useRef } from "react";
import {
  motion as Motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from "motion/react";
import { Link } from "react-router-dom";
import {
  MapPinned,
  Route,
  CheckCheck,
  ArrowUpRight,
  ClipboardList,
  CircleCheck,
  Clock3,
  Timer,
} from "lucide-react";
import { issues } from "../../data/demo";
import Repair from "./Repair";

const steps = [
  [
    MapPinned,
    "Mark the spot",
    "Choose a category, pinpoint the location and add a photo or description so the team knows what needs fixing.",
    "Start a report",
    "/report",
  ],
  [
    Route,
    "Follow the repair",
    "Use your complaint reference to follow status updates. Try the tracker with sample reference VIR-1001.",
    "Track a complaint",
    "/track",
  ],
  [
    CheckCheck,
    "Check the result",
    "Compare the street before and after a proposed repair. Drag the divider to see what changes.",
    "See the example",
    "/#repair",
  ],
];
const resolved = issues.filter((issue) => issue.status === "Resolved");
const metrics = [
  [ClipboardList, "Reports received", issues.length],
  [CircleCheck, "Issues resolved", resolved.length],
  [
    Clock3,
    "In progress",
    issues.filter((issue) => issue.status === "In progress").length,
  ],
  [
    Timer,
    "Average resolution",
    resolved.reduce((sum, issue) => sum + issue.days, 0) / resolved.length,
    "days",
  ],
];

function Metric({ metric, progress }) {
  const [Icon, label, value, unit] = metric;
  const count = useTransform(progress, (p) =>
    (p * value).toFixed(unit ? 1 : 0),
  );
  return (
    <div>
      <dt>
        <Icon size={22} />
        {label}
      </dt>
      <dd aria-label={value + " " + (unit || "")}>
        <Motion.span aria-hidden="true">{count}</Motion.span>{" "}
        {unit && <small>{unit}</small>}
      </dd>
    </div>
  );
}
export function Progress() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 80%", "end 70%"],
  });
  const amount = useTransform(
    scrollYProgress,
    [0, 0.66],
    reduced ? [1, 1] : [0, 1],
  );
  const rise = useTransform(amount, [0, 1], ["65%", "0%"]);
  return (
    <section ref={ref} className="town-record">
      <div className="record-frame">
        <div className="wrap">
          <p className="eyebrow">Community progress · Sample data</p>
          <h2>
            From reports <em>to resolutions</em>
          </h2>
          <dl>
            {metrics.map((metric) => (
              <Metric key={metric[1]} metric={metric} progress={amount} />
            ))}
          </dl>
          <Link className="inline-link" to="/#explore">
            Explore the issue map <ArrowUpRight size={16} />
          </Link>
        </div>
        <Motion.div className="record-hills" style={{ y: rise }} />
      </div>
    </section>
  );
}

export default function Journey() {
  const [active, setActive] = useState(0);
  return (
    <>
      <section className="walkthrough" id="how" tabIndex={-1}>
        <div className="wrap section">
          <p className="eyebrow">How it works</p>
          <h2>
            From your report <em>to a repair.</em>
          </h2>
          <div className="steps">
            {steps.map(([Icon, title, body, label, path], i) => (
              <article
                key={title}
                className={active === i ? "current" : ""}
                onPointerEnter={(e) => {
                  if (
                    e.pointerType === "mouse" &&
                    !e.currentTarget.parentNode.matches(":focus-within")
                  )
                    setActive(i);
                }}
                onFocus={() => setActive(i)}
              >
                <button
                  aria-expanded={active === i}
                  aria-controls={"details-" + i}
                  onClick={() => setActive(i)}
                >
                  {createElement(Icon)}
                  <span aria-hidden="true">0{i + 1}</span>
                  {title}
                </button>
                <div id={"details-" + i} inert={active !== i}>
                  <p>{body}</p>
                  <Link to={path}>
                    {label} <ArrowUpRight size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Repair />
    </>
  );
}
