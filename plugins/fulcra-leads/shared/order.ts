interface Named {
  readonly title: string | null;
  readonly labels: Readonly<Record<string, string>>;
}

const isMain = (agent: Named) => agent.labels["fulcra.seat"] === "main-assistant";

export function leadTitle(agent: Named): string {
  return agent.title?.trim() || (isMain(agent) ? "Main assistant" : "Lead");
}

/** "Main assistant" first, then the others by the name that a person reads. */
export function compareLeads(a: Named, b: Named): number {
  if (isMain(a) !== isMain(b)) return isMain(a) ? -1 : 1;
  return leadTitle(a).localeCompare(leadTitle(b), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}
