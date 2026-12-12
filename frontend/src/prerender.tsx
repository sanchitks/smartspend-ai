// Build-time only (scripts/prerender.mjs): renders the landing page to HTML so search engines and link
// previews see real content before any JavaScript runs. The browser then renders the live app over it.
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";

import { AuthProvider } from "./lib/auth";
import { Landing } from "./pages/Landing";

export function renderLanding(): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
  return renderToString(
    <AuthProvider>
      <StaticRouter location={base === "/" ? "/" : `${base}/`} basename={base}>
        <Landing />
      </StaticRouter>
    </AuthProvider>,
  );
}
