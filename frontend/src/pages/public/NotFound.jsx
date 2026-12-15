import PublicPage from "./PublicPage";
import { Action } from "../../components/common/Civic";

export default function NotFound() {
  return (
    <PublicPage
      title="404"
      accent="Page not found"
      intro="The address may be incomplete or the page may have moved."
    >
      <div className="actions">
        <Action to="/">Return home</Action>
        <Action variant="secondary" to="/help">
          Help and support
        </Action>
      </div>
    </PublicPage>
  );
}
