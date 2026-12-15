import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { session, restoring } = useAuth();
  const { pathname,search } = useLocation();
  if (restoring)
    return (
      <p role="status" className="public-page wrap">
        Checking your session…
      </p>
    );
  if (!session)
    return (
      <Navigate
        replace
        to={pathname.startsWith("/citizen/complaints")||pathname==="/report"?"/signin?next="+encodeURIComponent(pathname+search):"/signin"}
      />
    );
  return children ?? <Outlet />;
}
