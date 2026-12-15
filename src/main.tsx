import { Capacitor } from "@capacitor/core";
import { StatusBar } from "@capacitor/status-bar";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

if (Capacitor.isNativePlatform()) {
  void StatusBar.hide().catch(console.warn);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
