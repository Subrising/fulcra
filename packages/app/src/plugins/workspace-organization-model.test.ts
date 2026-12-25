import { describe, expect, it } from "vitest";
import type { HomeChoice } from "./home-computer";
import { selectOrganizationSource } from "./workspace-organization-model";

interface Source {
  serverId: string;
}
type Home = HomeChoice<{ plugin: Source }>;

const mini: Source = { serverId: "srv_mini" };
const book: Source = { serverId: "srv_book" };
const homeIs = (plugin: Source): Home => ({
  kind: "chosen",
  target: { plugin },
  why: "main-assistant",
});

describe("selectOrganizationSource", () => {
  it("uses the home computer when several hosts could be the source and none is saved", () => {
    expect(selectOrganizationSource([mini, book], null, homeIs(book))).toBe(book);
    expect(selectOrganizationSource([mini, book], null, homeIs(mini))).toBe(mini);
  });

  it("keeps a saved company over the home computer", () => {
    expect(selectOrganizationSource([mini, book], "srv_mini", homeIs(book))).toBe(mini);
  });

  it("never replaces an unavailable saved company", () => {
    expect(selectOrganizationSource([mini, book], "srv_gone", homeIs(book))).toBeNull();
    expect(selectOrganizationSource([book], "srv_gone", homeIs(book))).toBeNull();
  });

  it("picks no source while the home computer is unknown or ambiguous", () => {
    const undecided: Home[] = [
      { kind: "checking" },
      { kind: "ask", candidates: [{ plugin: mini }, { plugin: book }] },
      { kind: "missing", serverId: "srv_mini" },
      { kind: "update", serverId: "srv_mini" },
    ];
    for (const home of undecided)
      expect(selectOrganizationSource([mini, book], null, home)).toBeNull();
    expect(selectOrganizationSource([mini, book], null)).toBeNull();
  });

  it("ignores a home computer that is not one of the sources", () => {
    expect(
      selectOrganizationSource([mini, book], null, homeIs({ serverId: "srv_other" })),
    ).toBeNull();
  });

  it("uses the only source without a home computer, and nothing when there is none", () => {
    expect(selectOrganizationSource([mini], null)).toBe(mini);
    expect(selectOrganizationSource([mini], null, { kind: "checking" })).toBe(mini);
    expect(selectOrganizationSource([], null, { kind: "ask", candidates: [] })).toBeNull();
  });
});
