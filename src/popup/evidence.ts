/** Expose direction overrides/isolates instead of letting them reorder evidence. */
function visibleDirectionControls(text: string): string {
  return text.replace(/[\u202a-\u202e\u2066-\u2069]/g, (character) =>
    `[U+${character.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}]`
  );
}

export function createEvidence(evidence: Record<string, unknown>): HTMLDetailsElement | null {
  const entries = Object.entries(evidence).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return null;

  const details = document.createElement("details");
  details.className = "finding-evidence";
  const summary = document.createElement("summary");
  summary.textContent = "View evidence";
  const list = document.createElement("dl");
  for (const [key, value] of entries) {
    const label = document.createElement("dt");
    label.textContent = visibleDirectionControls(key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " "));
    const content = document.createElement("dd");
    content.textContent = visibleDirectionControls(typeof value === "string" ? value : JSON.stringify(value) ?? "");
    list.append(label, content);
  }
  details.append(summary, list);
  return details;
}
