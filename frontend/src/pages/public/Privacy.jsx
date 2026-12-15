import { Link } from "react-router-dom";
import PublicPage, { Chapters } from "./PublicPage";

const sections = [
  [
    "collection",
    "What the preview uses",
    <p>
      The category you choose is stored in this tab’s session storage when
      available. The tracking form checks your reference against sample reports
      in the browser. There is no live account or complaint database connected
      to these forms. Local demo sessions store the selected role in this tab
      until you sign out or close the tab.
    </p>,
  ],
  [
    "location",
    "Location and maps",
    <p>
      The <Link to="/#explore">map</Link> opens at a demonstration location. It
      does not request your device location. Your browser requests map images
      from OpenStreetMap, which receives your IP address and the map areas
      requested as you pan or zoom. In the reporting form, Use my current
      location asks for permission. You can enter a location manually. If
      address search is configured, searching sends the query to that provider.
    </p>,
  ],
  [
    "history",
    "Searches and shared links",
    <p>
      Area filters and selected report numbers appear in the page address so you
      can revisit a view. They can appear in browser history, shared links and
      server logs when you load a URL. Search by a public area name. Avoid
      personal addresses or identifying information.
    </p>,
  ],
  [
    "evidence",
    "Images and documents",
    <p>
      Demo drafts, locations, reports and attachments are saved in IndexedDB in
      this browser. They can remain after closing the tab or signing out. Use
      sample data only and clear site data to remove all local records. For any
      future report, check photos for faces, registration plates and location
      metadata. Remove personal identifiers from documents before sharing them.
      Storage, access and retention rules for evidence have yet to be defined.
    </p>,
  ],
  [
    "choices",
    "Your choices and rights",
    <>
      <p>
        Reset your category by choosing Choose a category on the{" "}
        <Link to="/report">report page</Link>. Clear filters on the map to reset
        its current view. You can remove earlier addresses through your browser
        history.
      </p>
      <p>
        Questions about access, correction or deletion depend on the operator
        and applicable rules. No process for handling rights requests has been
        established for this project. This draft will need review before live
        data is collected.
      </p>
    </>,
  ],
];
export default function Privacy() {
  return (
    <PublicPage
      title="Privacy"
      accent="Policy"
      intro="This project draft explains what happens to information you enter while exploring the Viridian preview."
    >
      <Chapters sections={sections} />
    </PublicPage>
  );
}
