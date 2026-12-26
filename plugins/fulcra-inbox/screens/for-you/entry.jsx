// Browser entry for the For you screen: the real components, with every host call answered by window.__forYou.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ForYouSurface } from "../../client/for-you";
import { Centre } from "../../client/centre";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const setup = window.__forYou;
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const coarse = window.matchMedia("(pointer: coarse)");
// The app's own rule (packages/app/src/constants/layout.ts): below 600, or a short window on a touch screen.
const isCompact = () =>
  window.innerWidth < 600 ||
  (window.innerWidth < 1024 && window.innerHeight < 500 && coarse.matches);
function Page() {
  const [, draw] = useState(0);
  useEffect(() => {
    const again = () => draw((n) => n + 1);
    window.addEventListener("resize", again);
    dark.addEventListener("change", again);
    return () => {
      window.removeEventListener("resize", again);
      dark.removeEventListener("change", again);
    };
  }, []);
  const colors = setup.themes[dark.matches ? "dark" : "light"];
  document.documentElement.style.background = colors.surface0;
  const props = {
    navigation: {
      openAgent: ({ agentId }) => {
        setup.opened = agentId;
      },
    },
    openScreen: ({ screenId }) => {
      setup.screen = screenId;
    },
    theme: { colors },
    layout: { compact: isCompact(), platform: "web" },
    host: { id: "preview", label: "This computer" },
  };
  if (setup.centre) return <Centre {...props} />;
  return <ForYouSurface {...props} savedOnly={setup.savedOnly} />;
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={client}>
    <Page />
  </QueryClientProvider>,
);
