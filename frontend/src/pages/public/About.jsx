import { Link } from "react-router-dom";
import Report from "../../components/common/Report";
import PublicPage, { Chapters } from "./PublicPage";

const sections = [
  [
    "mission",
    "Our mission",
    <>
      <p>
        A broken streetlight is easy to spot. Finding out whether anyone has
        reported it, who is looking into it and when it works again can take
        much longer.
      </p>
      <p>
        Our goal is to give residents one place to describe a problem and follow
        it through to a visible outcome. We want that process to work across
        communities, from a single street to an entire town.
      </p>
    </>,
  ],
  [
    "issues",
    "What belongs here?",
    <p>
      Think of a leaking water main, a missed waste collection or a public
      service request that has stalled. Explore the{" "}
      <Link to="/#categories">issue categories</Link> to see where your concern
      fits. The map uses one town for demonstration. Viridian is designed for
      communities everywhere.
    </p>,
  ],
  [
    "resolution",
    "From report to resolution",
    <>
      <p>
        In the intended process, a resident records what happened and where. A
        reviewer checks the details and directs the report to the team
        responsible. That team records progress and describes the work done
        before marking the issue resolved.
      </p>
      <p>
        Try <Link to="/track">tracking VIR-1003</Link> to see a resolved
        example. All reports here are fictional. This preview cannot send a
        grievance to a service provider.
      </p>
    </>,
  ],
  [
    "participation",
    "How you can take part",
    <p>
      Check the <Link to="/#explore">issue map</Link> for similar reports first.
      When describing a problem, include a public landmark, the date you noticed
      it and who is affected. Leave out private details about neighbours.
    </p>,
  ],
  [
    "accountability",
    "Transparency and accountability",
    <>
      <p>
        A reference number connects an issue to its location and status. For
        resolved examples you can also see how long the work took. These details
        help residents compare a reported outcome with what they see on their
        street.
      </p>
      <p>Start by choosing a category. Your selection stays in this tab.</p>
      <Report />
    </>,
  ],
];
export default function About() {
  return (
    <PublicPage
      title="About"
      accent="Viridian"
      intro="Viridian helps residents report civic issues and public grievances, then follow what happens next."
    >
      <Chapters sections={sections} />
    </PublicPage>
  );
}
