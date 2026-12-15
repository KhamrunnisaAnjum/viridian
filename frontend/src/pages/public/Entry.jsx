import { useLocation, useMatch } from "react-router-dom";
import ProtectedRoute from "../../routes/ProtectedRoute";
import RoleBasedRoute from "../../routes/RoleBasedRoute";
import Workspace from "../citizen/Workspace";
import { StartReport, Report, Success } from "../citizen/Report";
import { Complaint, Complaints, Track } from "../citizen/Complaints";

import { useAuth } from "../../context/AuthContext";

export default function Entry({ pending, setPending }) {
  const { session, restoring } = useAuth();
  const { state, search } = useLocation();
  const params = new URLSearchParams(search);
  const detail = useMatch("/citizen/complaints/:id");
  const report = useMatch("/report"),
    success = useMatch("/report/success"),
    track = useMatch("/track");
  const page = report ? (
    <Report pending={pending} setPending={setPending} />
  ) : success ? (
    <Success receipt={state?.receipt} />
  ) : detail ? (
    <Complaint />
  ) : (
    <Complaints />
  );
  return (
    <Workspace>
      {track ? (
        <Track />
      ) : report && !params.has("edit") && !params.has("draft") && !restoring && !session ? (
        <StartReport pending={pending} setPending={setPending} />
      ) : (
        <ProtectedRoute>
          <RoleBasedRoute role="citizen">{page}</RoleBasedRoute>
        </ProtectedRoute>
      )}
    </Workspace>
  );
}
