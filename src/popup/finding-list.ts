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
  count.className = "finding-meta";
  count.setAttribute("aria-live", "polite");
  const note = document.createElement("p");
  note.className = "finding-meta";
  note.textContent = "Filtering changes this list only. The risk score and highlight controls use all findings.";
  const list = document.createElement("div");
  list.className = "findings";
  const update = () => {
    const visible = findings.filter((finding) => select.value === "all" || finding.severity === select.value);
    count.textContent = `Showing ${visible.length} of ${findings.length} findings`;
    list.replaceChildren(...visible.map(render));
    if (visible.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = findings.length === 0 ? "No findings were reported by the current checks. This is not a guarantee of safety." : "No findings match this severity. Choose All severities to see the full list.";
      list.append(empty);
    }
  };
  select.addEventListener("change", update);
  section.append(label, select, count, note, list);
  update();
  return section;
}
