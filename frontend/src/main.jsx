import "@fontsource-variable/dm-sans/wght.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { MotionConfig } from "motion/react";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "leaflet/dist/leaflet.css";
import "./styles/site.css";
import ErrorBoundary from "./components/layout/ErrorBoundary";
import App from "./App";

const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    ),
  },
]);
createRoot(document.getElementById("root")).render(
  <>
    {/* The map search input is URL-controlled. Apply each keystroke synchronously. */}
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} useTransitions={false} />
    </MotionConfig>
  </>,
);

import "./styles/cinema.css";
import "./styles/chapters.css";
import "./styles/experience.css";
import "./styles/garden.css";
import "./styles/public.css";
