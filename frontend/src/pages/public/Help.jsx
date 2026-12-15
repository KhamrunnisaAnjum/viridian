import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { Field } from "../../components/common/Civic";
import PublicPage from "./PublicPage";

const questions = [
  [
    "Reporting",
    "How do I submit a complaint?",
    "Sign in as a citizen and choose a category under Report an issue. Use Other Issues for a public service delay. Add details, optional evidence and the location. Review before submitting. Demo submissions stay in this browser. To file a real complaint, use your service provider’s own reporting channel.",
    "/report",
    "Choose a category",
  ],
  [
    "Reporting",
    "Can I upload a photo or document?",
    "On Evidence, drop a JPG, PNG, WEBP or PDF, browse your files or take a photo. Use sample files only in the local demo. If preparing evidence, keep the original and make a copy that shows the issue clearly. Remove private details such as faces or account numbers from the copy.",
    "/privacy#evidence",
    "Read about evidence",
  ],
  [
    "Tracking",
    "How do I track a complaint?",
    "Open Track a complaint, enter your full CIV reference while signed in, or a public example such as VIR-1001 and choose Track complaint. You can find more references in the issue list next to the map.",
    "/track",
    "Track a complaint",
  ],
  [
    "Tracking",
    "What does each status mean?",
    "Reported means the issue has been recorded. In progress means work is underway. Resolved means the work has been marked complete. In this preview, all three statuses describe fictional reports.",
  ],
  [
    "Tracking",
    "How do I reopen a resolved complaint?",
    "In My complaints, open an eligible report, select Reopen complaint and enter your reason. For a real issue that persists, contact the service that handled the original report. Include the reference, what is still wrong and when you last checked.",
  ],
  [
    "Troubleshooting",
    "Why isn’t my reference recognised?",
    "Copy the full CIV reference from your receipt and sign in with the account that filed it. Check for an extra space inside the number or a missing hyphen. Use VIR-1001 through VIR-1010 for samples. For a local demo, copy the whole VIR-DEMO reference including hyphens.",
  ],
  [
    "Troubleshooting",
    "What if the map is blank or no issues appear?",
    "Choose Clear filters and then Fit all matching reports on map. If street images still don’t load, check your connection or use the issue list. The list works without the background map.",
    "/#explore",
    "Open the issue list",
  ],
  [
    "Account",
    "Do I need to sign in or reset a password?",
    "You can browse and track samples without an account. Reporting requires citizen access. Sign in with the email and password you registered.",
    "/signin",
    "Go to sign in",
  ],
  [
    "Accessibility",
    "Can I use the site without a mouse?",
    "Use Tab to move through links and controls. On a map marker, press Enter or Space for details. You can also choose the matching report from the list.",
    "/accessibility",
    "Keyboard and motion settings",
  ],
];

export default function Help() {
  const [query, setQuery] = useState("");
  const search = useRef(null);
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = questions.filter((row) =>
    terms.every((term) =>
      row.slice(0, 3).join(" ").toLowerCase().includes(term),
    ),
  );
  return (
    <PublicPage
      title="Help and"
      accent="support"
      intro="Find out how to choose a category, follow a complaint or solve a problem with the preview."
    >
      <div className="reading">
        <div className="faq-search">
          <Field label="Search questions">
            <input
              type="search"
              ref={search}
              value={query}
              placeholder="Try status or photo"
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
          <p role="status">
            {results.length === 0
              ? "No matches. Try a shorter search."
              : results.length +
                (results.length === 1 ? " question" : " questions")}
          </p>
          {query && (
            <button
              type="button"
              className="inline-link"
              onClick={() => {
                search.current.focus();
                setQuery("");
              }}
            >
              Clear search
            </button>
          )}
        </div>
        <div className="chapters">
          {Array.from(new Set(results.map((row) => row[0]))).map((group) => (
            <section key={group}>
              <h2>{group}</h2>
              {results
                .filter((row) => row[0] === group)
                .map(([, question, answer, url, label]) => (
                  <details key={question}>
                    <summary>
                      {question}
                      <Plus aria-hidden="true" size={20} />
                    </summary>
                    <p>
                      {answer}
                      {url && (
                        <>
                          {" "}
                          <Link to={url}>{label}</Link>
                        </>
                      )}
                    </p>
                  </details>
                ))}
            </section>
          ))}
        </div>
      </div>
    </PublicPage>
  );
}
