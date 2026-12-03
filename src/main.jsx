import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./app/app.css";
import { Root } from "./app/Root.jsx";
import { modeForPath, normalizePath } from "./app/router.js";
import "./app/tokens.css";
import { useAppStore } from "./store/useAppStore.js";
import { STATION } from "./data/station.js";

// The tab title names the station shown
document.title = `${STATION.en} Railway Station`;

// Open straight into the view the URL asks for (/3d → 3D) without a 2D flash
useAppStore.setState({
  mode: modeForPath(normalizePath(window.location.pathname)),
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
