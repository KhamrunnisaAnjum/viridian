import "@fontsource-variable/dm-sans/wght.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "motion/react";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "leaflet/dist/leaflet.css";
import "./styles/site.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </BrowserRouter>,
);

import "./styles/cinema.css";
import "./styles/chapters.css";
import "./styles/experience.css";
import "./styles/garden.css";
