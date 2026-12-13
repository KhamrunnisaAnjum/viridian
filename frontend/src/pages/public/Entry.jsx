import { Link, useLocation } from "react-router-dom";
import { useState, useContext, useRef } from "react";
import { Category } from "../../context/Category";
import { issues, categories } from "../../data/demo";
import {
  Action,
  Surface,
  Notice,
  Status,
  Field,
} from "../../components/common/Civic";
const info = {
  "/signin": [
    "Sign In",
    "Account access is coming soon. You can explore sample issues without signing in.",
  ],
  "/report": [
    "Report an Issue",
    "Choose a category for your civic issue or public grievance. For a public service delay, choose Other Issues. Your choice stays in this tab. The preview cannot submit a complaint.",
  ],
  "/track": [
    "Track a Complaint",
    "Try a demonstration reference from VIR-1001 to VIR-1010.",
  ],
  "/about": [
    "About Viridian",
    "Viridian is a public grievance and civic issue reporting system. You can choose a category and track fictional complaints in this preview.",
  ],
  "/help": [
    "Help and Support",
    "Explore the map or list to find a sample complaint. Enter its reference under Track Complaint to check the status. Live support is not connected.",
  ],
  "/privacy": [
    "Privacy Policy",
    "This preview stores your category in this tab. Map tiles load from OpenStreetMap, which receives your IP address and the map area you view. No reports are submitted.",
  ],
  "/terms": [
    "Terms of Use",
    "This demonstration cannot notify civic services. All issues and resolution times are fictional.",
  ],
  "/accessibility": [
    "Accessibility",
    "Use Tab to reach controls and Escape to close the menu. The issue list offers the same information as the map. Motion follows your device settings.",
  ],
};
export default function Entry() {
  const { pathname } = useLocation();
  const { category, choose } = useContext(Category);
  const [result, setResult] = useState(null);
  const reference = useRef(null);
  const [title, copy] = info[pathname] || [
    "Page not found",
    "Return home to continue.",
  ];
  function check(e) {
    e.preventDefault();
    const found = issues.find(
      (i) => i.id === reference.current.value.trim().toUpperCase(),
    );
    setResult(found || false);
    if (!found) reference.current.focus();
  }
  return (
    <section className="wrap section entry">
      <p className="eyebrow">Viridian / Preview</p>
      <h1>{title}</h1>
      <p>{copy}</p>
      {pathname === "/report" && (
        <Surface>
          <Field label="Issue category">
            <select value={category} onChange={(e) => choose(e.target.value)}>
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div role="status">
            {category && (
              <Notice>Saved in this tab. No report has been sent.</Notice>
            )}
          </div>
        </Surface>
      )}
      {pathname === "/track" && (
        <Surface>
          <form onSubmit={check} noValidate>
            <Field label="Complaint reference">
              <input
                name="refId"
                ref={reference}
                placeholder="VIR-1001"
                required
                aria-invalid={result === false}
                aria-describedby="outcome"
                onChange={() => setResult(null)}
              />
            </Field>
            <Action type="submit">Check status</Action>
          </form>
          <div role="status" id="outcome">
            {result === false ? (
              <Notice error>
                Reference not found. Enter a sample number such as VIR-1001.
              </Notice>
            ) : (
              result && (
                <div className="outcome">
                  <strong>{result.title}</strong>
                  <span>
                    {result.area} &middot; {result.id}
                  </span>
                  <Status value={result.status} />
                </div>
              )
            )}
          </div>
        </Surface>
      )}
      <Link className="inline-link" to="/#explore">
        Explore sample issues
      </Link>
    </section>
  );
}
