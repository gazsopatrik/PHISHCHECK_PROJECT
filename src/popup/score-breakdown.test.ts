// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { SecurityFinding } from "../models/analysis";
import { createScoreBreakdown } from "./score-breakdown";

function finding(category: SecurityFinding["category"], scoreContribution: number): SecurityFinding {
  return { id: "test", ruleId: "test", category, scoreContribution, severity: "low", confidence: 1,
    title: "<img src=x>", explanation: "", recommendation: "", evidence: {} };
}
function cells(element: HTMLElement, label: string) {
  const row = Array.from(element.querySelectorAll("tbody tr")).find((item) => item.querySelector("th")?.textContent === label)!;
  return Array.from(row.querySelectorAll("td"), (cell) => cell.textContent);
}
describe("score breakdown", () => {
  it("shows uncapped and applied contributions using the scoring engine", () => {
    const findings = [finding("links", 30), finding("links", 30), finding("sender", 40)];
    const original = structuredClone(findings);
    const element = createScoreBreakdown(findings);
    expect(cells(element, "Links")).toEqual(["60", "40 / 40"]);
    expect(cells(element, "Sender")).toEqual(["40", "30 / 30"]);
    expect(element.textContent).toContain("Applied category total: 70. Rounded and limited to 100: 70/100.");
    expect(findings).toEqual(original);
    expect(element.querySelector("img")).toBeNull();
  });
  it("explains the overall cap independently of category caps", () => {
    const element = createScoreBreakdown([finding("links", 40), finding("sender", 30), finding("attachments", 30), finding("consistency", 12)]);
    expect(cells(element, "Consistency")).toEqual(["12", "12 / 20"]);
    expect(element.textContent).toContain("Applied category total: 112. Rounded and limited to 100: 100/100.");
  });
  it("keeps zero categories visible with table semantics and a safety limitation", () => {
    const element = createScoreBreakdown([]);
    expect(element.open).toBe(false);
    expect(element.querySelector("summary")?.textContent).toBe("How this score was calculated");
    expect(element.querySelectorAll('th[scope="row"]')).toHaveLength(6);
    expect(element.querySelectorAll('th[scope="col"]')).toHaveLength(3);
    expect(cells(element, "Missing information")).toEqual(["0", "0 / 20"]);
    expect(element.textContent).toContain("does not guarantee safety");
    expect(element.textContent).toContain("List filters do not change this calculation");
  });
  it("uses the same invalid-value handling and rounding as the result score", () => {
    const element = createScoreBreakdown([finding("links", NaN), finding("links", -10), finding("links", 1.6)]);
    expect(cells(element, "Links")).toEqual(["1.6", "1.6 / 40"]);
    expect(element.textContent).toContain("Rounded and limited to 100: 2/100.");
  });
});
