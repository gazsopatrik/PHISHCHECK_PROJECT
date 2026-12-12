# Analysis Rules

Rules will be deterministic, independently testable, and traceable to a documented score contribution.

Initial rule groups:

- sender identity and domain mismatch;
- link destination mismatch, IP URLs, HTTP login pages, shorteners, punycode, and deceptive subdomains;
- brand impersonation and typosquatting;
- urgency, credential requests, financial pressure, gift-card requests, and remote-access requests;
- executable, macro-enabled, archive, and double-extension attachments;
- signature, recipient, sender-domain, and referenced-domain consistency.

Urgency alone must not create a high-risk verdict. Correlation rules will combine independent evidence while respecting category caps.

## Implemented Phase 3 rules

The first browser-independent rule modules are now available:

- link text versus destination mismatch;
- embedded credentials in HTTP(S) URLs;
- IP-address destinations;
- HTTP login or account URLs;
- punycode destinations;
- common URL shorteners;
- suspicious redirect parameters;
- sender punycode domains;
- sender names that reference known brands from unrelated domains;
- company-style identities using common free mailbox providers.

All findings include a rule ID, category, severity, score contribution, confidence, evidence, recommendation, and an optional target element ID.

Registrable-domain comparisons use the Public Suffix List snapshot bundled with
`tldts`, including private suffixes. Independent tenants such as `alice.github.io`
and `bob.github.io` are treated as different domains. Subdomains of one tenant
remain related. This runs entirely locally without DNS or reputation requests.
The dependency is pinned in `package.json`; update it deliberately to refresh the
suffix snapshot and rerun domain, URL and rule tests. The list is not a reputation
service, and a related domain is not proof that a message is legitimate.

## Implemented Phase 5 rules

### Content and social engineering

- urgency and account-consequence pressure;
- credential, password, login, and authentication-code requests;
- financial action requests;
- gift-card and voucher-code requests;
- remote-access, software-installation, and macro-enablement requests.

Urgency is intentionally low severity by itself. Stronger content patterns receive higher contributions and remain bounded by the content category cap.

`CONTENT_OBFUSCATED_WORDING` contributes 12 points at medium severity for the
recognized character substitutions `s3x`, `vag1na`, `org4sm`, `cl1ck`, `fr33`,
`fr3e`, and `fre3` (case-insensitive), in the body or subject. The ordinary word
`free` is not a character substitution and does not trigger this rule or count
as an extra tactic for the manipulative-spam correlation. Other content rules
still apply independently; the absence of obfuscation does not establish safety.

Credential-request and financial-request rules match across line breaks between
an action and the related keyword, in either order. The existing distance limits
remain 80 and 100 characters respectively, counting line-break characters too.
Matched evidence retains its original line breaks. Subject and body are checked
separately, never concatenated. These bounded keyword heuristics do not understand
negation or intent and are not proof of phishing.

### Attachments

- executable and script extensions;
- double extensions such as `invoice.pdf.exe`;
- macro-enabled Office documents;
- archives such as ZIP, RAR, and 7Z;
- explicit Unicode direction controls in attachment names (`U+202A`–`U+202E`, `U+2066`–`U+2069`).

`ATTACHMENT_BIDI_CONTROLS` contributes 8 points at medium severity, within the attachment category cap. Evidence renders these invisible characters as code-point labels. Ordinary Arabic/Hebrew letters are not flagged; formatting controls are a caution indicator, not proof of malware.

The attachment rules inspect visible metadata only. They never download, open, extract, or execute attachments.

## Implemented Phase 6 rules

- signature name versus visible sender mismatch;
- sender domain versus visible link domain inconsistency;
- missing sender address;
- missing message body;
- explicit extraction-warning findings.

Unrelated domains are treated as a caution signal rather than proof of phishing because legitimate mailing providers and SaaS services may use separate domains.


## Embedded URL credentials

`LINK_EMBEDDED_CREDENTIALS` contributes 12 points at medium severity within the
links category cap. It detects nonempty username/password fields in HTTP(S)
URLs, including protocol-relative links. For example,
`https://trusted.example@other.example/` leads to `other.example`.
The finding shows the parsed destination hostname without copying credentials
into its evidence. An `@` in a path/query or a `mailto:` address does not trigger
this rule. Embedded credentials are a caution indicator, not proof of phishing.
All inspection is local; URLs are never requested.


## Redirect destination separators

The redirect-parameter check accepts forward slashes, backslashes and mixed
pairs at the start of HTTP(S) or protocol-relative destinations. It uses the
URL parser to compare the actual destination origin with the link origin.
Query and fragment-query parameters are inspected after the single decoding
performed by `URLSearchParams`; values are not repeatedly decoded. Same-origin
and ordinary relative paths remain unflagged, and only the recognized redirect
parameter names are inspected. The existing medium-severity, 8-point finding
and original URL evidence are preserved. This heuristic does not establish that
the site actually redirects, or that the destination is malicious. No URL is
visited.

## Unsafe URL schemes with whitespace

`LINK_UNSAFE_SCHEME` inspects the raw href with the local URL parser, separately
from stricter web-destination normalization. Parseable `javascript:`, `data:`
and `file:` URLs still produce the existing high-severity, 20-point finding when
their content/path contains spaces. Scheme case, surrounding ASCII whitespace,
and parser-ignored tabs/line breaks are handled by URL parsing. Evidence retains
the original href and the parsed scheme; no content is executed or requested.

Relative paths, encoded scheme text and scheme names inside an ordinary web URL
are not treated as active unsafe schemes. This is a visible-link indicator, not
proof that Gmail or the browser would permit the link to execute. The extension
cannot inspect links removed by the mail provider.

## Surrounding spaces in link destinations

Web-destination parsing ignores leading and trailing ASCII spaces, in addition
to the existing handling of literal tabs and line breaks. Padded HTTP(S) and
protocol-relative links therefore retain their IP-address, HTTP-login and
embedded-credential checks. The original href remains unchanged as extracted
metadata. Percent-encoded path spaces remain encoded; internal literal spaces
and Unicode whitespace still fail the strict destination parser. This does not
visit any URL or establish that a destination is safe.
