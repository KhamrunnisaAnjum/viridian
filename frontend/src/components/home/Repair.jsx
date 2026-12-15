import { useRef, useEffect } from "react";
import {
  motion as Motion,
  animate,
  useMotionValue,
  useTransform,
  useReducedMotion,
} from "motion/react";
import { MoveHorizontal } from "lucide-react";
import damaged from "../../assets/images/damaged.webp";
import repaired from "../../assets/images/repaired.webp";

export default function Repair() {
  const reduced = useReducedMotion();
  const slider = useRef(null);
  const animation = useRef(null);
  const position = useMotionValue(50);
  const left = useTransform(position, (x) => x + "%");
  const showBefore = useTransform(position, [18, 30], [0, 1]);
  const showProposal = useTransform(position, [56, 67], [1, 0]);
  const crop = useTransform(left, (x) => "inset(0 0 0 " + x + ")");
  useEffect(() => {
    if (reduced) return;
    // A single sweep demonstrates the control. The user's first input owns it thereafter.
    animation.current = animate(position, [50, 61, 50], {
      duration: 1.65,
      delay: 0.4,
      ease: "easeInOut",
      onUpdate(value) {
        if (slider.current) slider.current.value = String(Math.round(value));
      },
    });
    return () => animation.current?.stop();
  }, [position, reduced]);
  function stop() {
    animation.current?.stop();
  }
  function compare(event) {
    stop();
    position.set(event.currentTarget.valueAsNumber);
  }
  return (
    <section className="repair" id="repair" tabIndex={-1}>
      <div className="wrap repair-copy">
        <div>
          <p className="eyebrow">
            Illustrated example &nbsp; / &nbsp; Road repair
          </p>
          <h2>
            One street. <em>Two futures.</em>
          </h2>
        </div>
        <p id="compare-help">
          Drag the divider to see how resurfacing could change this street.
        </p>
      </div>
      <div className="repair-scene">
        <img
          src={damaged}
          loading="lazy"
          className="repair-side"
          alt="Illustration of a street with water-filled potholes"
        />
        <Motion.img
          src={repaired}
          loading="lazy"
          className="repair-side"
          alt="Proposed repair of the same street with new asphalt"
          style={{ clipPath: crop }}
        />
        <div className="repair-labels" aria-hidden="true">
          <Motion.span style={{ opacity: showBefore }}>Before</Motion.span>
          <Motion.span style={{ opacity: showProposal }}>
            Proposed repair
          </Motion.span>
        </div>
        <Motion.div className="divider" style={{ left }} aria-hidden="true">
          <MoveHorizontal size={26} />
        </Motion.div>
        <input
          type="range"
          ref={slider}
          min="0"
          max="100"
          defaultValue="50"
          aria-label="Percentage of damaged road visible"
          aria-describedby="compare-help"
          onPointerDown={stop}
          onFocus={stop}
          onChange={compare}
        />
      </div>
    </section>
  );
}
