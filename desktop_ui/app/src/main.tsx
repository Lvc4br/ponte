import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";

declare global {
  interface Window {
    qt?: { webChannelTransport?: unknown };
    QWebChannel?: new (transport: unknown, callback: (channel: any) => void) => void;
    cioBridge?: Record<string, (...args: any[]) => void>;
  }
}

if (window.QWebChannel && window.qt?.webChannelTransport) {
  new window.QWebChannel(window.qt.webChannelTransport, (channel) => {
    window.cioBridge = channel.objects.cioBridge;
    window.dispatchEvent(new Event("cio-bridge-ready"));
  });
}

const router = getRouter();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>,
);