import type { SecurityFinding } from "../models/analysis";

export function createFindingList(findings: SecurityFinding[], render: (finding: SecurityFinding) => HTMLElement): HTMLElement {
  const section = document.createElement("div");
  const label = document.createElement("label");
  label.htmlFor = "finding-severity";
  label.textContent = "Finding severity: ";
  const select = document.createElement("select");
  select.id = "finding-severity";
  for (const [value, text] of [["all", "All severities"], ["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"], ["info", "Information"]]) {
    const option = document.createElement("option");
    option.value = value!;
    option.textContent = text!;
    select.append(option);
  }
  const count = document.createElement("p");
  const categoryLabel = document.createElement("label");
  categoryLabel.htmlFor = "finding-category";
  categoryLabel.textContent = "Finding category: ";
  const categorySelect = document.createElement("select");
  categorySelect.id = "finding-category";
  for (const [value, text] of [["all", "All categories"], ["sender", "Sender"], ["links", "Links"], ["content", "Content"], ["attachments", "Attachments"], ["consistency", "Consistency"], ["missing-information", "Missing information"]]) {
    const option = document.createElement("option");
    option.value = value!;
    option.textContent = text!;
    categorySelect.append(option);
  }
  count.className = "finding-meta";
  count.setAttribute("aria-live", "polite");
  const note = document.createElement("p");
  note.className = "finding-meta";
  note.textContent = "Filtering changes this list only. The risk score and highlight controls use all findings.";
  const list = document.createElement("div");
  list.className = "findings";
  // Keep card state (such as expanded evidence) for this result only.
  // Use one entry per finding rather than assuming IDs are unique.
  const entries = findings.map((finding) => ({ finding, element: render(finding) }));
  const update = () => {
    const visible = entries.filter(({ finding }) =>
      (select.value === "all" || finding.severity === select.value) &&
      (categorySelect.value === "all" || finding.category === categorySelect.value)
    );
    count.textContent = `Showing ${visible.length} of ${findings.length} findings`;
    list.replaceChildren(...visible.map(({ element }) => element));
    if (visible.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = findings.length === 0 ? "No findings were reported by the current checks. This is not a guarantee of safety." : "No findings match these filters. Choose All severities and All categories to see the full list.";
      list.append(empty);
    }
  };
  select.addEventListener("change", update);
  categorySelect.addEventListener("change", update);
  const severityControl = document.createElement("div");
  severityControl.append(label, select);
  const categoryControl = document.createElement("div");
  categoryControl.append(categoryLabel, categorySelect);
  section.append(severityControl, categoryControl, count, note, list);
  update();
  return section;
}
