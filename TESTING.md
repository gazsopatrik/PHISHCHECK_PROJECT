# Testing

The project uses Vitest for deterministic unit tests and fixture-based tests for Gmail extraction.

Required coverage includes URL parsing, domain normalization, registrable-domain comparison, punycode, homoglyphs, shorteners, deceptive subdomains, attachment filenames, social-engineering rules, category caps, correlations, missing data, malformed input, and confidence calculation.

Opera GX smoke tests cover unpacked installation, popup rendering, Gmail detection, content-script messaging, narrow-window layout, keyboard navigation, dark mode, runtime errors, and highlight cleanup.

See [OPERA_GX_TESTING.md](./OPERA_GX_TESTING.md) for the step-by-step manual checklist.

## Popup focus after analysis

- Start analysis using only the keyboard. On success, focus should move to the result heading; its accessible description includes the risk score, confidence, and summary.
- Activate **Analyze Again** and verify the same focus transition after the second result.
- Try an unsupported page, a closed Gmail message, or navigation during extraction. Focus should move to the recovery guidance, with the enabled **Analyze Email** button available next in the tab order.
- Opening the popup should not force focus onto the status paragraph. Result headings and status paragraphs use `tabindex="-1"` and should not become extra stops during normal Tab navigation.

DOM regression tests cover these transitions. Actual announcement order and Tab behavior still require Opera GX and screen-reader smoke testing.

## Finding category and severity filters

- In analysis results, select a category (Sender, Links, Content, Attachments, Consistency, or Missing information). Only findings in that category should remain.
- Combine the category with a severity. Both conditions must match; the announced count still uses all findings as the total.
- Reset one filter and confirm the other remains active. Choose **All severities** and **All categories** to restore the complete list.
- An empty filtered list must show recovery guidance, not a safety verdict. Filtering must not change the overall risk score or the set used by highlight controls.
- Check both labeled native selects with keyboard navigation and at narrow popup widths in Opera GX.
- Expand a finding's evidence, filter it out using category or severity, then restore the full list. Its evidence should remain expanded; other collapsed evidence should stay collapsed. Repeat through a filter combination with no matches.
- Run a fresh analysis. Evidence should start collapsed again; expansion state is kept only within the current result, not persisted in storage.

DOM regression tests cover category selection, combined filters, reset behavior, counts, and empty states. Visual layout and native select behavior require manual browser smoke testing.

## Finding text search

- Type into **Search findings**. Titles, explanations and recommendations are
  searched as case-insensitive literal substrings; surrounding query whitespace
  is ignored. Evidence is not searched. No network request or storage is used.
- Combine a query with category and severity filters. All conditions must match;
  clearing the search must keep the other two filters active.
- Search for a phrase with no matches, then clear it. Counts and recovery guidance
  should update, and previously expanded evidence should retain its state.
- A fresh analysis starts with an empty query. The risk score and highlight
  controls continue to use all findings, irrespective of the visible subset.
- Check the labeled search field and its focus outline using Tab, typing and
  native clearing in Opera GX, including narrow windows and zoomed layouts.

DOM tests cover literal matching, multilingual text, combined filters, counts,
evidence state, query reset and the empty-analysis safety caveat. Browser layout
and native search-input behavior still require manual verification.

## Pending result actions

- While **Highlight Suspicious Content**, **Remove Highlights**, or **Analyze Again** is pending, all three action buttons should be disabled. Filters and evidence remain readable.
- Rapid repeated clicks must not send overlapping actions. After completion or a reported failure, the controls should become available again (or a new result/recovery screen should appear).
- For multiple highlight requests, a failed request must not unlock controls while another request is still pending.

DOM tests use delayed browser callbacks to check overlap prevention and recovery. Confirm keyboard focus and disabled-button behavior manually in Opera GX.

## Highlight outcome feedback

- After **Highlight Suspicious Content**, the status reports how many findings
  with a content target have confirmed highlights. This counts findings, not
  unique elements or text occurrences, and includes already highlighted evidence.
- If evidence is absent or the content script cannot confirm the outcome, show
  the confirmed count and guidance to analyze again. Receiving a message alone
  must not be reported as a successful highlight.
- Repeat highlighting, remove highlights, then apply them again. Text must remain
  intact and repeated requests must not create nested highlight spans.
- Check the result status with a screen reader in Opera GX. Unlocated evidence
  does not alter the risk score or imply that the email is safe.

Offline tests cover missing targets and evidence, link fallback, repeat requests,
content-script responses, partial results and older responses without confirmation.
Actual Gmail rendering and screen-reader announcements require manual verification.

## Finding sort order

- Use **Sort findings** to select original analysis order, highest severity first,
  or highest points first. Equal values retain their original order.
- Points are the individual finding's displayed contribution, before category caps
  and correlations; sorting does not recalculate the overall score.
- Combine sorting with text search, category and severity filters. Restore original
  order and confirm that all filters remain active and counts stay accurate.
- Expand evidence before sorting. The same card and expanded state should survive
  reordering. A fresh analysis starts in original order without persisted settings.
- Check the labeled native select with keyboard navigation, zoom and narrow Opera
  GX popup widths. DOM tests cover ordering, ties, zero points, combined filters,
  evidence state and reset; they do not establish browser layout behavior.

## Clear finding filters

- Combine severity, category and text filters until the list is empty, then use
  **Clear filters and search**. All findings should reappear in the selected sort
  order, with previously expanded evidence still open.
- The button is disabled when both filters are set to All and search is empty.
  Changing only the sort order does not enable it. Whitespace-only search can be
  cleared too. Clearing filters does not change scoring or highlight scope.
- Activate the button with the keyboard and confirm focus moves to the search
  field. Check its layout at narrow popup widths and browser zoom in Opera GX.
  Automated DOM tests cover state, focus, evidence preservation and empty results;
  these tests do not replace manual browser rendering checks.
