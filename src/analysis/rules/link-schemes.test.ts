import { expect, it } from "vitest";
import type { EmailMessage } from "../../models/email";
import { parseUrl } from "../../utils/urls";
import { runLinkRules } from "./link-rules";

function message(rawHref: string): EmailMessage {
  const parsed = parseUrl(rawHref);
  return {
    provider: "gmail", sender: null, recipients: [], subject: "", bodyText: "",
    bodyHtml: null, attachments: [], visibleWarnings: [], extractionWarnings: [],
    extractedAt: new Date(0).toISOString(),
    links: [{ id: "link-1", rawHref, displayText: "Open",
      normalizedUrl: parsed.normalized, hostname: parsed.hostname,
      protocol: parsed.protocol, isButton: false, sourceElementDescription: "a" }],
  };
}
const unsafeFindings = (email: EmailMessage) => runLinkRules(email, { brands: [] })
  .filter((finding) => finding.ruleId === "LINK_UNSAFE_SCHEME");

it.each([
  ["javascript:alert('hello world')", "javascript"],
  ["data:text/plain,hello world", "data"],
  ["file:///tmp/my document.txt", "file"],
  ["  JaVaScRiPt:void(0)  ", "javascript"],
  ["java\tscript:void(0)", "javascript"],
  ["da\nta:text/plain,hello world", "data"],
  ["javascript:void(0)", "javascript"],
])("detects the parsed unsafe scheme without opening %s", (rawHref, protocol) => {
  const email = message(rawHref!);
  const original = structuredClone(email);
  expect(unsafeFindings(email)).toEqual([expect.objectContaining({
    severity: "high", scoreContribution: 20, targetElementId: "link-1",
    evidence: { protocol, rawHref },
  })]);
  expect(email).toEqual(original);
});

it.each([
  "https://example.test/a path", "https://example.test/?next=javascript:void(0)",
  "mailto:user@example.test", "/javascript:example", "javascript%3Avoid(0)",
  "java script:void(0)", "not a URL", "file://[invalid]/a",
])("does not infer an unsafe scheme from %s", (rawHref) => {
  expect(unsafeFindings(message(rawHref))).toEqual([]);
});
