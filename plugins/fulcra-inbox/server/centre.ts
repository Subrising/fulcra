export { poolSummary } from "@getpaseo/server/fulcra-pool-summary";

const roles = new Set(["lead", "owner", "planning", "orchestration", "prime"]);
export function sessionSummary(agent: {
  id: string;
  title?: string | null;
  status: string;
  labels?: Readonly<Record<string, string>> | null;
}) {
  const labels = agent.labels ?? {};
  const main = labels["fulcra.seat"] === "main-assistant";
  const lead = main || roles.has(labels["fulcra.role"]?.trim() ?? "");
  const fallback = lead ? "Lead" : "Untitled chat";
  return {
    id: agent.id,
    title: agent.title?.trim() || (main ? "Main assistant" : fallback),
    status: agent.status,
    main,
    lead,
    reportsTo: labels["fulcra.reports-to"]?.split("@")[0] || null,
  };
}
