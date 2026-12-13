import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Home from "../pages/public/Home";
import Entry from "../pages/public/Entry";
export default function AppRoutes() {
  const { hash } = useLocation();
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/explore"
        element={<Navigate replace to={"/" + (hash || "#explore")} />}
      />
      <Route path="*" element={<Entry />} />
    </Routes>
  );
}
