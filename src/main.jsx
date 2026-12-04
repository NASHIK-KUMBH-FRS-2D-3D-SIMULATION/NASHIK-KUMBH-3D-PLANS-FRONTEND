import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./app/app.css";
import { Root } from "./app/Root.jsx";
import { parseRoute } from "./app/router.js";
import { isSignedIn } from "./app/auth.js";
import "./app/tokens.css";
import { useAppStore } from "./store/useAppStore.js";
import { lastView } from "./data/station.js";

// Open straight into the view the URL asks for (/3d → 3D) without a 2D flash
const route = parseRoute(window.location.pathname, window.location.search);
useAppStore.setState({
  mode: route.kind === "station" ? route.view : isSignedIn() ? lastView() : "2d",
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
