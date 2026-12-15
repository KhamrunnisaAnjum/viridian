import { Navigate } from "react-router-dom";
import { useAuth, roles } from "../context/AuthContext";

export default function RoleBasedRoute({ role, children }) {
  const { session } = useAuth();
  return session.role === role ? (
    children
  ) : (
    <Navigate replace to={roles[session.role].path} />
  );
}
