# Scoring and Confidence

Risk and confidence are separate values.

## Category caps

| Category | Maximum contribution |
| --- | ---: |
| Sender | 30 |
| Links | 40 |
| Content | 20 |
| Attachments | 30 |
| Consistency | 20 |
| Missing information | 20 |

Findings are summed within each category and then capped. The capped category values are summed and normalized to 0–100. Every contribution remains visible on its finding.

## Risk levels

- 0–19: Low
- 20–39: Caution
- 40–59: Suspicious
- 60–79: High
- 80–100: Critical

## Confidence

Confidence is reduced when sender metadata, subject, body HTML, or extraction reliability is missing. Extraction warnings are surfaced as limitations. The result may therefore be “high risk, medium confidence”; the two values must never be conflated.

## Correlation

The first correlation combines a known-brand sender impersonation finding with a link destination mismatch. It adds a consistency finding with its own evidence and recommendation. Correlations are bounded by category caps.

## Popup score breakdown

Open **How this score was calculated** beneath the result summary to inspect all
six categories. **Raw points** shows the sum before category caps; **Applied / cap**
shows the points included and that category's maximum. The applied category total
is rounded and limited to 100 for the final risk score.

The breakdown includes correlation findings and is independent of the list's
severity/category filters. Confidence remains a separate measure of extraction
completeness. Zero points do not guarantee that a message is legitimate.

DOM tests cover category and overall caps, zero values, rounding and table labels.
Manual Opera GX checks should include keyboard expansion, narrow popup widths and
zoom; changing list filters should leave the breakdown unchanged.
