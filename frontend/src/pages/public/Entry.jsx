import { useLocation, useMatch } from "react-router-dom";
import ProtectedRoute from "../../routes/ProtectedRoute";
import RoleBasedRoute from "../../routes/RoleBasedRoute";
import Workspace from "../citizen/Workspace";
import { Report, Success } from "../citizen/Report";
import { Complaint, Complaints, Track } from "../citizen/Complaints";

export default function Entry() {
  const { state } = useLocation();
  const detail = useMatch("/citizen/complaints/:id");
  const report = useMatch("/report"),
    success = useMatch("/report/success"),
    track = useMatch("/track");
  const page = report ? (
    <Report />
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
      ) : (
        <ProtectedRoute>
          <RoleBasedRoute role="citizen">{page}</RoleBasedRoute>
        </ProtectedRoute>
      )}
    </Workspace>
  );
}
