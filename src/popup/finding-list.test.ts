// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { SecurityFinding } from "../models/analysis";
import { createFindingList } from "./finding-list";

const findings: SecurityFinding[] = ["critical", "high", "medium", "low", "info"].map((severity, index) => ({
  id: String(index), ruleId: "TEST", category: "links", severity: severity as SecurityFinding["severity"],
  title: `<img src=x> ${severity}`, explanation: "Test", recommendation: "Verify", evidence: {}, confidence: 1, scoreContribution: 1,
}));
const render = (finding: SecurityFinding) => {
  const article = document.createElement("article");
  article.textContent = finding.title;
  return article;
};
function choose(root: HTMLElement, value: string) {
  const select = root.querySelector("select")!;
  select.value = value;
  select.dispatchEvent(new Event("change"));
}

describe("finding list severity filter", () => {
  it("initially shows all findings with an accessible label and count", () => {
    const root = createFindingList(findings, render);
    expect(root.querySelectorAll("article")).toHaveLength(5);
    expect(root.querySelector("label")?.htmlFor).toBe(root.querySelector("select")?.id);
    expect(root.querySelector('[aria-live="polite"]')?.textContent).toBe("Showing 5 of 5 findings");
    expect(root.querySelector("img")).toBeNull();
  });
  it.each(["critical", "high", "medium", "low", "info"])("filters %s and restores the complete list", (severity) => {
    const snapshot = structuredClone(findings);
    const root = createFindingList(findings, render);
    choose(root, severity);
    expect(root.querySelectorAll("article")).toHaveLength(1);
    expect(root.querySelector("article")?.textContent).toBe(`<img src=x> ${severity}`);
    expect(root.textContent).toContain("Showing 1 of 5 findings");
    choose(root, "all");
    expect(root.querySelectorAll("article")).toHaveLength(5);
    expect(findings).toEqual(snapshot);
  });
  it("distinguishes no matches from no reported findings", () => {
    const root = createFindingList([findings[0]!], render);
    choose(root, "low");
    expect(root.textContent).toContain("No findings match this severity");
    expect(root.textContent).toContain("Showing 0 of 1 findings");
    const empty = createFindingList([], render);
    expect(empty.textContent).toContain("not a guarantee of safety");
    expect(empty.textContent).toContain("Showing 0 of 0 findings");
  });
});
