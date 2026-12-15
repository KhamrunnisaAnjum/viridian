import { Link } from "react-router-dom";
import PublicPage, { Chapters } from "./PublicPage";

const sections = [
  [
    "use",
    "Acceptable use",
    <p>
      Use Viridian to explore civic concerns and public service grievances.
      Treat other residents and service teams with respect. Avoid harassment,
      advertising, attempts to disrupt the site or attempts to access someone
      else’s information.
    </p>,
  ],
  [
    "accuracy",
    "Accurate reporting",
    <p>
      Report only what you have reason to believe is true. Separate what you
      observed from what you heard. Check for an existing issue before making
      another report. Do not invent an incident, impersonate another person or
      submit deliberately misleading details.
    </p>,
  ],
  [
    "content",
    "Responsibility for evidence",
    <p>
      Use only sample attachments in the local demo. If preparing photos or
      documents for a future report, use material you have permission to share.
      Keep the evidence accurate, protect other people’s privacy and avoid
      including sensitive documents. Read the{" "}
      <Link to="/privacy">Privacy Policy draft</Link> for more guidance.
    </p>,
  ],
  [
    "limits",
    "Platform limitations",
    <>
      <p>
        Map entries, statuses and resolution times are examples. Choosing a
        category does not file a grievance, notify a service team or create a
        deadline for action. Use the relevant service provider’s established
        channel for real requests.
      </p>
      <p>
        Viridian cannot respond to emergencies. For immediate danger, contact
        local emergency services directly.
      </p>
    </>,
  ],
];
export default function Terms() {
  return (
    <PublicPage
      title="Terms"
      accent="of Use"
      intro="This project draft describes responsible use of Viridian. It will need review before live reporting begins."
    >
      <Chapters sections={sections} />
    </PublicPage>
  );
}
