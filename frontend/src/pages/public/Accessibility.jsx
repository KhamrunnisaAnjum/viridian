import { Link } from "react-router-dom";
import PublicPage, { Chapters } from "./PublicPage";

const sections = [
  [
    "keyboard",
    "Using a keyboard",
    <>
      <p>
        Press Tab to reach Skip to content, then Enter to move past the
        navigation. Use Tab and Shift + Tab to move between controls. Press
        Enter to follow a link or Space to activate a focused button. Escape
        closes the mobile menu.
      </p>
      <p>
        On the <Link to="/#repair">road comparison</Link>, focus the slider and
        use the left and right arrow keys to adjust the view.
      </p>
    </>,
  ],
  [
    "list",
    "Reading the map as a list",
    <p>
      Each marker on the <Link to="/#explore">issue map</Link> has a matching
      entry in the list. Use Enter or Space on either to read a report. Status
      labels use words as well as colour. Choose All results to return to the
      list.
    </p>,
  ],
  [
    "motion",
    "Reducing motion",
    <p>
      Turn on Reduce Motion in your device’s accessibility settings to limit
      scrolling effects and animations. You can also pause the illustration
      using the motion button on the <Link to="/">home page</Link>.
    </p>,
  ],
  [
    "reading",
    "Making text easier to read",
    <p>
      Increase page zoom in your browser menu or use Ctrl and + on Windows, or
      Command and + on Mac. At narrow widths, open Navigation to find the main
      links.
    </p>,
  ],
  [
    "feedback",
    "Reporting a barrier",
    <p>
      If a control is hard to use, note the page, the action you tried and your
      browser or assistive technology. Share those details with the person who
      gave you this preview. There is no dedicated feedback inbox yet.{" "}
      <Link to="/help">Help and support</Link> covers common navigation
      problems.
    </p>,
  ],
];
export default function Accessibility() {
  return (
    <PublicPage
      accent="Accessibility"
      intro="Find a report without using the map, navigate with a keyboard or adjust motion and text size."
    >
      <Chapters sections={sections} />
    </PublicPage>
  );
}
