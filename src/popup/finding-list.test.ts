// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { SecurityFinding } from "../models/analysis";
import { createFindingList } from "./finding-list";
import { createEvidence } from "./evidence";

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
    expect(root.textContent).toContain("No findings match these filters");
    expect(root.textContent).toContain("Showing 0 of 1 findings");
    const empty = createFindingList([], render);
    expect(empty.textContent).toContain("not a guarantee of safety");
    expect(empty.textContent).toContain("Showing 0 of 0 findings");
  });
});

const categories = ["sender", "links", "content", "attachments", "consistency", "missing-information"] as const;
const categorizedFindings: SecurityFinding[] = categories.flatMap((category, index) =>
  ["high", "low"].map((severity) => ({
    ...findings[0]!, id: `${index}-${severity}`, category,
    severity: severity as SecurityFinding["severity"], title: `${category} ${severity}`,
  }))
);
function chooseCategory(root: HTMLElement, value: string) {
  const select = root.querySelector<HTMLSelectElement>("#finding-category")!;
  select.value = value;
  select.dispatchEvent(new Event("change"));
}

describe("evidence state while filtering", () => {
  const withEvidence = (finding: SecurityFinding) => {
    const article = render(finding);
    article.append(createEvidence({ matchedText: finding.title })!);
    return article;
  };

  it("preserves open and closed evidence through combined filters and an empty result", () => {
    const root = createFindingList(categorizedFindings, withEvidence);
    const original = Array.from(root.querySelectorAll("article"));
    original[0]!.querySelector("details")!.open = true;
    choose(root, "high");
    expect(root.querySelector("details")!.open).toBe(true);
    chooseCategory(root, "attachments");
    choose(root, "critical");
    expect(root.querySelectorAll("article")).toHaveLength(0);
    choose(root, "all");
    chooseCategory(root, "all");
    const restored = Array.from(root.querySelectorAll("article"));
    expect(restored).toHaveLength(original.length);
    restored.forEach((article, index) => expect(article).toBe(original[index]));
    expect(restored[0]!.querySelector("details")!.open).toBe(true);
    expect(restored[1]!.querySelector("details")!.open).toBe(false);
  });

  it("keeps independent evidence states for findings with the same ID", () => {
    const root = createFindingList([
      { ...findings[0]!, severity: "high" },
      { ...findings[0]!, severity: "low" },
    ], withEvidence);
    root.querySelector("details")!.open = true;
    choose(root, "low");
    expect(root.querySelector("details")!.open).toBe(false);
    choose(root, "high");
    expect(root.querySelector("details")!.open).toBe(true);
  });

  it("starts a new list with fresh evidence state", () => {
    const first = createFindingList(findings, withEvidence);
    first.querySelector("details")!.open = true;
    const next = createFindingList(findings, withEvidence);
    expect(next.querySelector("details")!.open).toBe(false);
    expect(next.querySelector("details")).not.toBe(first.querySelector("details"));
  });
});

describe("finding category filter", () => {
  it.each(categories)("combines %s with severity without mutating findings", (category) => {
    const snapshot = structuredClone(categorizedFindings);
    const root = createFindingList(categorizedFindings, render);
    const select = root.querySelector<HTMLSelectElement>("#finding-category")!;
    expect(select.value).toBe("all");
    expect(root.querySelector<HTMLLabelElement>('label[for="finding-category"]')?.htmlFor).toBe(select.id);
    chooseCategory(root, category);
    expect(root.querySelectorAll("article")).toHaveLength(2);
    choose(root, "high");
    expect(root.querySelectorAll("article")).toHaveLength(1);
    expect(root.querySelector("article")?.textContent).toBe(`${category} high`);
    expect(root.querySelector('[aria-live="polite"]')?.textContent).toBe("Showing 1 of 12 findings");
    chooseCategory(root, "all");
    expect(root.querySelectorAll("article")).toHaveLength(6);
    choose(root, "all");
    expect(root.querySelectorAll("article")).toHaveLength(12);
    expect(categorizedFindings).toEqual(snapshot);
    expect(root.textContent).toContain("risk score and highlight controls use all findings");
  });

  it("explains recovery when the combined filters have no matches", () => {
    const root = createFindingList(categorizedFindings, render);
    choose(root, "critical");
    chooseCategory(root, "attachments");
    expect(root.querySelectorAll("article")).toHaveLength(0);
    expect(root.textContent).toContain("Showing 0 of 12 findings");
    expect(root.textContent).toContain("Choose All severities and All categories");
    choose(root, "all");
    expect(root.querySelectorAll("article")).toHaveLength(2);
    chooseCategory(root, "all");
    expect(root.querySelectorAll("article")).toHaveLength(12);
  });

  it("keeps the no-safety-guarantee message for an empty analysis", () => {
    const root = createFindingList([], render);
    chooseCategory(root, "missing-information");
    expect(root.textContent).toContain("Showing 0 of 0 findings");
    expect(root.textContent).toContain("not a guarantee of safety");
  });
});

function searchFor(root: HTMLElement, value: string) {
  const input = root.querySelector<HTMLInputElement>('#finding-search')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('finding text search', () => {
  it.each(['title', 'explanation', 'recommendation'] as const)('searches %s as a case-insensitive literal substring', (field) => {
    const data = [{ ...findings[0]!, [field]: 'Verify Árvíz [a.*] <img src=x>' }, findings[1]!];
    const snapshot = structuredClone(data);
    const root = createFindingList(data, render);
    searchFor(root, '  ÁRVÍZ [a.*]  ');
    expect(root.querySelectorAll('article')).toHaveLength(1);
    expect(root.textContent).toContain('Showing 1 of 2 findings');
    expect(root.querySelector('img')).toBeNull();
    expect(data).toEqual(snapshot);
    searchFor(root, '   ');
    expect(root.querySelectorAll('article')).toHaveLength(2);
  });

  it('combines search with both filters and preserves evidence state on clearing', () => {
    const root = createFindingList(categorizedFindings, (finding) => {
      const article = render(finding);
      article.append(createEvidence({ text: finding.title })!);
      return article;
    });
    const original = root.querySelector('article')!;
    original.querySelector('details')!.open = true;
    searchFor(root, 'high');
    chooseCategory(root, 'sender');
    choose(root, 'low');
    expect(root.querySelectorAll('article')).toHaveLength(0);
    expect(root.textContent).toContain('clear the search');
    searchFor(root, '');
    expect(root.querySelectorAll('article')).toHaveLength(1);
    expect(root.querySelector('article')?.textContent).toContain('sender low');
    choose(root, 'all');
    expect(root.querySelector('article')).toBe(original);
    expect(original.querySelector('details')!.open).toBe(true);
    expect(root.textContent).toContain('risk score and highlight controls use all findings');
  });

  it('labels its scope, excludes evidence and starts each result with an empty query', () => {
    const root = createFindingList([{ ...findings[0]!, evidence: { secret: 'evidence-only' } }], render);
    const input = root.querySelector<HTMLInputElement>('#finding-search')!;
    expect(root.querySelector('label[for="finding-search"]')).not.toBeNull();
    expect(root.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent).toContain('Evidence is not searched');
    expect(input.autocomplete).toBe('off');
    searchFor(root, 'evidence-only');
    expect(root.querySelectorAll('article')).toHaveLength(0);
    const next = createFindingList(findings, render);
    expect(next.querySelector<HTMLInputElement>('#finding-search')!.value).toBe('');
    const empty = createFindingList([], render);
    searchFor(empty, 'anything');
    expect(empty.textContent).toContain('not a guarantee of safety');
  });
});
