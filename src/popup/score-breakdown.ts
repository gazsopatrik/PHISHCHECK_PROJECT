import type { FindingCategory, SecurityFinding } from "../models/analysis";
import { calculateCategoryScores, normalizeRiskScore } from "../analysis/scoring/score";
import { categoryCaps } from "../analysis/scoring/caps";

const labels: Record<FindingCategory, string> = {
  sender: "Sender", links: "Links", content: "Content", attachments: "Attachments",
  consistency: "Consistency", "missing-information": "Missing information",
};

export function createScoreBreakdown(findings: readonly SecurityFinding[]): HTMLDetailsElement {
  const details = document.createElement("details");
  details.className = "score-breakdown";
  const summary = document.createElement("summary");
  summary.textContent = "How this score was calculated";
  const table = document.createElement("table");
  const caption = document.createElement("caption");
  caption.textContent = "Risk points from all findings, including correlation findings";
  const head = document.createElement("thead");
  const header = document.createElement("tr");
  head.append(header);
  for (const text of ["Category", "Raw points", "Applied / cap"]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = text;
    header.append(cell);
  }
  const body = document.createElement("tbody");
  table.append(caption, head, body);
  const scores = calculateCategoryScores(findings);
  for (const score of scores) {
    const row = document.createElement("tr");
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = labels[score.category];
    row.append(label);
    const raw = document.createElement("td");
    raw.textContent = String(score.rawScore);
    const applied = document.createElement("td");
    applied.textContent = `${score.cappedScore} / ${categoryCaps[score.category]}`;
    row.append(raw, applied);
    body.append(row);
  }
  const total = document.createElement("p");
  total.textContent = `Applied category total: ${scores.reduce((sum, score) => sum + score.cappedScore, 0)}. Rounded and limited to 100: ${normalizeRiskScore(findings)}/100.`;
  const note = document.createElement("p");
  note.textContent = "List filters do not change this calculation. Confidence is separate; a low risk score does not guarantee safety.";
  details.append(summary, table, total, note);
  return details;
}
