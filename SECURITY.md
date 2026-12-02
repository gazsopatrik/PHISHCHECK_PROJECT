# Security

Email content is hostile input. The implementation must treat extracted text, URLs, HTML, filenames, and Gmail DOM attributes as untrusted.

- Never insert email HTML into extension UI without sanitization.
- Never automatically visit extracted URLs.
- Never execute scripts from email content.
- Use strict TypeScript and a restrictive extension CSP.
- Keep permissions limited to the active tab, scripting, local settings, and Gmail host pages.
- Report missing extraction data instead of inventing values.

Opera GX validation must include extension installation, popup isolation, message passing, focus behavior, zoom, dark mode, and Gmail navigation.

The popup may use the existing `activeTab` and `scripting` permissions to inject the bundled content script into the active tab when a static content-script connection is unavailable. This is limited to the user-initiated analysis action and the active tab; it does not create broad site access or background scraping.

Before contacting a tab, the popup requires a parseable HTTPS URL on `mail.google.com`, `gmail.com`, or `www.gmail.com`. Before fallback injection it rechecks that the same tab is still active and has a supported URL. Missing URLs are rejected with guidance to open Gmail; no additional permissions are requested. These checks complement the content adapter's own page checks and do not make tab navigation and script injection atomic.

The popup evidence panel renders direction-formatting controls `U+202A`–`U+202E`
and `U+2066`–`U+2069` as visible `[U+XXXX]` labels in field names and values,
including serialized structured values. This prevents those controls from silently
reordering evidence text. Ordinary multilingual text is preserved. This display
transformation does not modify extracted data, scoring, or Gmail highlighting;
it does not detect every form of visual deception. Evidence remains inert text.
