import { Fragment, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion as Motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from "motion/react";
import {
  Megaphone,
  Pause,
  Play,
  Search,
  Lightbulb,
  Construction,
  Trash2,
} from "lucide-react";
import { issues } from "../../data/demo";
import Report from "../common/Report";
import city from "../../assets/images/town.png";

export default function Hero() {
  const ref = useRef(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const landscape = useTransform(scrollYProgress, [0, 1], ["0%", "24%"]);
  const text = useTransform(scrollYProgress, [0, 1], ["0%", "-24%"]);
  const still = paused || reduced;
  return (
    <section className={"morning" + (still ? " calm" : "")} ref={ref}>
      <Motion.div className="townscape" style={{ y: still ? 0 : landscape }}>
        <img
          src={city}
          fetchPriority="high"
          alt="A flowering street overlooking a coastal town"
        />
        {[Trash2, Construction, Lightbulb].map((Icon, i) => {
          const issue = issues[[1, 0, 2][i]];
          return (
            <Link
              key={issue.id}
              className={"town-pin pin-" + i}
              to={"/?issue=" + issue.id + "#explore"}
              aria-label={"Explore sample report: " + issue.title}
            >
              <Icon size={21} />
              <span>{issue.title}</span>
            </Link>
          );
        })}
      </Motion.div>
      <div className="breeze" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              animationDuration: 9 + (i % 6) * 1.4 + "s",
              animationDelay: -i * 3.74 + "s",
            }}
          />
        ))}
      </div>
      <Motion.div className="welcome" style={{ y: still ? 0 : text }}>
        <p className="eyebrow">
          <Megaphone size={14} />
          Public grievances &amp; civic issues
        </p>
        <h1>
          {["Better", "places", "start", "with", "you."].map((word, i) => (
            <Fragment key={word}>
              <span style={{ animationDelay: 0.1 + i * 0.065 + "s" }}>
                {word}
              </span>
              {i === 1 ? <br /> : " "}
            </Fragment>
          ))}
        </h1>
        <p>
          From damaged roads to delayed public services, <br />
          report a problem and track your complaint.
        </p>
        <div className="actions">
          <Report />
          <Link to="/track" className="action action-secondary">
            <Search size={17} />
            Track a complaint
          </Link>
        </div>
      </Motion.div>
      {!reduced && (
        <button
          className="wind-control"
          aria-label={paused ? "Resume animation" : "Pause animation"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
      )}
    </section>
  );
}
