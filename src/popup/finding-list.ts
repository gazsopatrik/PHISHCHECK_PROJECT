import type { SecurityFinding } from "../models/analysis";

const severityOrder = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };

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
  const searchLabel = document.createElement("label");
  searchLabel.htmlFor = "finding-search";
  searchLabel.textContent = "Search findings: ";
  const search = document.createElement("input");
  search.id = "finding-search";
  search.type = "search";
  search.autocomplete = "off";
  search.setAttribute("aria-describedby", "finding-search-hint");
  const searchHint = document.createElement("p");
  searchHint.id = "finding-search-hint";
  searchHint.className = "finding-meta";
  searchHint.textContent = "Search titles, explanations and recommendations. Evidence is not searched.";
  const note = document.createElement("p");
  note.className = "finding-meta";
  note.textContent = "Filtering and sorting change this list only. The risk score and highlight controls use all findings.";
  const sortLabel = document.createElement("label");
  sortLabel.htmlFor = "finding-sort";
  sortLabel.textContent = "Sort findings: ";
  const sort = document.createElement("select");
  sort.id = "finding-sort";
  for (const [value, text] of [["original", "Original order"], ["severity", "Highest severity first"], ["score", "Highest points first"]]) {
    const option = document.createElement("option");
    option.value = value!;
    option.textContent = text!;
    sort.append(option);
  }
  const list = document.createElement("div");
  list.className = "findings";
  const clearFilters = document.createElement("button");
  clearFilters.type = "button";
  clearFilters.textContent = "Clear filters and search";
  // Keep card state (such as expanded evidence) for this result only.
  // Use one entry per finding rather than assuming IDs are unique.
  const entries = findings.map((finding) => ({
    finding, element: render(finding),
    searchFields: [finding.title, finding.explanation, finding.recommendation].map((text) => text.toLowerCase()),
  }));
  const update = () => {
    clearFilters.disabled = select.value === "all" && categorySelect.value === "all" && search.value === "";
    const query = search.value.trim().toLowerCase();
    const visible = entries.filter(({ finding, searchFields }) =>
      (select.value === "all" || finding.severity === select.value) &&
      (categorySelect.value === "all" || finding.category === categorySelect.value) &&
      (!query || searchFields.some((text) => text.includes(query)))
    );
    // Sort only the filtered copy. Equal values retain analysis order.
    if (sort.value === "severity") {
      visible.sort((a, b) => severityOrder[b.finding.severity] - severityOrder[a.finding.severity]);
    } else if (sort.value === "score") {
      visible.sort((a, b) => b.finding.scoreContribution - a.finding.scoreContribution);
    }
    count.textContent = `Showing ${visible.length} of ${findings.length} findings`;
    list.replaceChildren(...visible.map(({ element }) => element));
    if (visible.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = findings.length === 0 ? "No findings were reported by the current checks. This is not a guarantee of safety." : "No findings match these filters. Choose All severities and All categories and clear the search to see the full list.";
      list.append(empty);
    }
  };
  select.addEventListener("change", update);
  categorySelect.addEventListener("change", update);
  search.addEventListener("input", update);
  sort.addEventListener("change", update);
  clearFilters.addEventListener("click", () => {
    select.value = "all";
    categorySelect.value = "all";
    search.value = "";
    update();
    // The reset button is now disabled; keep keyboard focus on a useful control.
    search.focus();
  });
  const severityControl = document.createElement("div");
  severityControl.append(label, select);
  const categoryControl = document.createElement("div");
  categoryControl.append(categoryLabel, categorySelect);
  const searchControl = document.createElement("div");
  searchControl.append(searchLabel, search);
  const sortControl = document.createElement("div");
  sortControl.append(sortLabel, sort);
  section.append(severityControl, categoryControl, searchControl, searchHint, clearFilters, sortControl, count, note, list);
  update();
  return section;
}
