import Recovery from "../pages/auth/Recovery";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Home from "../pages/public/Home";
import { lazy, Suspense, useState } from "react";
const Entry = lazy(() => import("../pages/public/Entry"));
import About from "../pages/public/About";
import Help from "../pages/public/Help";
import Accessibility from "../pages/public/Accessibility";
import Privacy from "../pages/public/Privacy";
import Terms from "../pages/public/Terms";
import NotFound from "../pages/public/NotFound";
import Shell from "../components/layout/Shell";
import AuthLayout from "../components/auth/AuthLayout";
import SignIn from "../pages/auth/SignIn";
import Register from "../pages/auth/Register";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";
const CitizenHome = lazy(() => import("../pages/citizen/CitizenHome"));
const Dashboard = lazy(() => import("../pages/auth/Dashboard"));
import { roles } from "../context/AuthContext";
import ProtectedRoute from "./ProtectedRoute";
import RoleBasedRoute from "./RoleBasedRoute";

export default function AppRoutes() {
  const { pathname, hash, search } = useLocation();
  // Keep unfinished details in memory only during the report → account handoff.
  const [pending, setPending] = useState(null);
  const continuing = pathname === "/report" && !search ||
    (["/signin", "/register", "/verify-email"].includes(pathname) &&
      new URLSearchParams(search).get("next") === "/report");
  if (pending && !continuing) setPending(null);
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/signin" element={<SignIn />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          path="/verify-email"
          element={<Recovery key="verify" mode="verify" />}
        />
        <Route
          path="/resend-verification"
          element={<Navigate to="/verify-email" replace />}
        />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>
      {[
        "/track",
        "/report",
        "/report/success",
        "/citizen/complaints",
        "/citizen/complaints/:id",
      ].map((path) => (
        <Route
          key={path}
          path={path}
          element={
            <Suspense
              fallback={
                <p role="status" className="wrap public-page">
                  Loading…
                </p>
              }
            >
              <Entry pending={pending} setPending={setPending} />
            </Suspense>
          }
        />
      ))}
      <Route element={<ProtectedRoute />}>
        <Route
          path="/account"
          element={
            <Suspense fallback={<p>Loading account…</p>}>
              <Dashboard />
            </Suspense>
          }
        />
        {Object.entries(roles).map(([role, { path }]) => (
          <Route
            key={role}
            path={path}
            element={
              <RoleBasedRoute role={role}>
                <Suspense fallback={<p role="status">Loading dashboard…</p>}>
                  {role === "citizen" ? <CitizenHome /> : <Dashboard />}
                </Suspense>
              </RoleBasedRoute>
            }
          />
        ))}
      </Route>
      <Route element={<Shell />}>
        <Route path="/" element={<Home />} />
        <Route
          path="/explore"
          element={
            <Navigate
              replace
              to={{ pathname: "/", search, hash: hash || "#explore" }}
            />
          }
        />

        <Route path="/about" element={<About />} />
        <Route path="/help" element={<Help />} />
        <Route path="/accessibility" element={<Accessibility />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
