import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider, AdminGate } from "./features/auth/AuthGate";
import PublicPortal from "./features/public-portal/PublicPortal.jsx";
import "./index.css";
import "./styles/navbar.css";

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, "");

function getRoute() {
  const redirectedRoute = new URLSearchParams(window.location.search).get("route");
  if (redirectedRoute) {
    const restoredPath = `${BASE_PATH}${redirectedRoute}`;
    window.history.replaceState({}, "", restoredPath);
    return redirectedRoute.replace(/\/$/, "") || "/";
  }

  const pathname = window.location.pathname;
  const routePath = BASE_PATH && pathname.startsWith(BASE_PATH)
    ? pathname.slice(BASE_PATH.length)
    : pathname;
  return routePath.replace(/\/$/, "") || "/";
}

function AppRouter() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const handlePopState = () => setRoute(getRoute());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (path) => {
    const target = `${BASE_PATH}${path === "/" ? "/" : path}` || "/";
    window.history.pushState({}, "", target);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  if (route === "/admin" || route.startsWith("/admin/")) {
    return <AdminGate><App /></AdminGate>;
  }

  return <PublicPortal onNavigate={navigate} basePath={BASE_PATH} />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  </StrictMode>
);
