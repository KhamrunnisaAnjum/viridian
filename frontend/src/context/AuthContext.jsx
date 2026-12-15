import { createContext, useContext, useEffect, useState } from "react";
import { AuthError, authService } from "../services/authService";

export const roles = {
  citizen: { label: "Citizen", path: "/citizen/dashboard" },
  admin: { label: "Administrator", path: "/admin/dashboard" },
  officer: { label: "Officer", path: "/officer/dashboard" },
  "field-worker": { label: "Field Worker", path: "/field-worker/dashboard" },
};

export const demoEnabled = false;

const AuthContext = createContext(null);
export function useAuth() {
  return useContext(AuthContext);
}

function userSession(user) {
  if (!user || !Object.hasOwn(roles, user.role))
    throw new AuthError("Your account role is unavailable.");
  return { ...user, demo: false };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [restoring, setRestoring] = useState(
    !session && authService.canRestore,
  );
  useEffect(() => {
    if (!restoring) return;
    const controller = new AbortController();
    authService
      .currentUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted && user) setSession(userSession(user));
      })
      .catch(() => {
        if (!controller.signal.aborted) setSession(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, [restoring]);

  useEffect(() => {
    function clear() {
      setSession(null);
    }
    window.addEventListener("viridian-expired", clear);
    return () => window.removeEventListener("viridian-expired", clear);
  }, []);
  async function login(values, signal) {
    const user = await authService.login(values, signal);
    if (!signal.aborted) setSession(userSession(user));
  }
  async function logout() {
    try {
      await authService.logout();
    } catch {
      window.alert(
        "Signed out on this device. The server could not confirm sign-out.",
      );
    }
    setSession(null);
  }
  return (
    <AuthContext.Provider value={{ session, restoring, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
