import "./index.css";

import { StrictMode, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Navigate, RouterProvider, createBrowserRouter, useLocation } from "react-router";

import { AppShell } from "./components/AppShell";
import { AppUpdateBanner } from "./components/AppUpdateBanner";
import { Spinner } from "./components/ui";
import { AuthProvider, useAuth } from "./lib/auth";
import { startLiveUpdates } from "./lib/liveUpdate";
import { isNativeApp, setUpNativeApp } from "./lib/native";
import { ForgotPassword, Login, Register, ResetPassword } from "./pages/Auth";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";

/** Signed-in screens load on demand, so the public landing page downloads only what it needs. */
function onDemand(load: () => Promise<Record<string, unknown>>, name: string) {
  const Page = lazy(async () => ({ default: (await load())[name] as ComponentType }));
  return (
    <Suspense fallback={<Spinner label="Loading" />}>
      <Page />
    </Suspense>
  );
}

function RequireAuth({ children, allowNotOnboarded }: { children: ReactNode; allowNotOnboarded?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Loading your account" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!user.onboarded && !allowNotOnboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

const router = createBrowserRouter([
  // The app opens straight to the dashboard (or the login screen); the marketing page is for the website.
  { path: "/", element: isNativeApp ? <Navigate to="/app" replace /> : <Landing /> },
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },
  { path: "/forgot-password", element: <ForgotPassword /> },
  { path: "/reset-password", element: <ResetPassword /> },
  {
    path: "/onboarding",
    element: (
      <RequireAuth allowNotOnboarded>
        {onDemand(() => import("./pages/Onboarding"), "Onboarding")}
      </RequireAuth>
    ),
  },
  {
    path: "/app",
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: onDemand(() => import("./pages/Dashboard"), "Dashboard") },
      { path: "transactions", element: onDemand(() => import("./pages/Transactions"), "Transactions") },
      { path: "budgets", element: onDemand(() => import("./pages/Budgets"), "Budgets") },
      { path: "analytics", element: onDemand(() => import("./pages/Analytics"), "Analytics") },
      { path: "assistant", element: onDemand(() => import("./pages/Assistant"), "Assistant") },
      { path: "goals", element: onDemand(() => import("./pages/Goals"), "Goals") },
      { path: "notifications", element: onDemand(() => import("./pages/Notifications"), "Notifications") },
      { path: "settings", element: onDemand(() => import("./pages/Settings"), "Settings") },
    ],
  },
  { path: "*", element: <NotFound /> },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" });

// A title for each screen (browser tabs, history), and only the landing page offered to search engines.
const PAGE_TITLES: Record<string, string> = {
  "/": "SmartSpend AI: Free Expense Tracker and Budget Planner",
  "/login": "Log in",
  "/register": "Create account",
  "/forgot-password": "Forgot password",
  "/reset-password": "Reset password",
  "/onboarding": "Set up your account",
  "/app": "Dashboard",
  "/app/transactions": "Transactions",
  "/app/budgets": "Budgets",
  "/app/analytics": "Analytics",
  "/app/assistant": "AI Assistant",
  "/app/goals": "Savings Goals",
  "/app/notifications": "Notifications",
  "/app/settings": "Profile & Settings",
};

function updatePageMeta(pathname: string) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const inApp = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const path = inApp.replace(/\/+$/, "") || "/";
  const title = PAGE_TITLES[path];
  document.title = path === "/" ? title : `${title ?? "Page not found"} · SmartSpend AI`;
  let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!robots) {
    robots = document.createElement("meta");
    robots.name = "robots";
    document.head.append(robots);
  }
  robots.content = path === "/" ? "index, follow" : "noindex";
}

updatePageMeta(router.state.location.pathname);
router.subscribe((state) => updatePageMeta(state.location.pathname));

// Refuse to run inside another site's frame (clickjacking); GitHub Pages can't send X-Frame-Options.
if (window.top !== window.self) {
  document.documentElement.style.display = "none";
  try {
    window.top!.location.href = window.location.href;
  } catch {
    /* stays hidden */
  }
  throw new Error("SmartSpend can't be shown inside a frame.");
}

setUpNativeApp();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
      {isNativeApp && <AppUpdateBanner />}
    </AuthProvider>
  </StrictMode>,
);

startLiveUpdates();
