import { describe, expect, it } from "vitest";
import type { EmailMessage } from "../../models/email";
import { analyzeMessage } from "../engine";
import { runContentRules } from "./content-rules";

const message: EmailMessage = {
  provider: "gmail",
  sender: { displayName: "Alice", address: "alice@example.test" },
  recipients: [],
  subject: "Workshop details",
  bodyText: "The workshop starts on Monday.",
  bodyHtml: "<p>The workshop starts on Monday.</p>",
  links: [],
  attachments: [],
  visibleWarnings: [],
  extractedAt: new Date(0).toISOString(),
  extractionWarnings: [],
};
const context = { brands: [] };

describe("obfuscated content wording", () => {
  it.each(["bodyText", "subject"] as const)("does not flag ordinary free wording in %s", (field) => {
    const result = analyzeMessage({ ...message, [field]: "Feel free to join the FREE workshop." }, context);

    expect(result.findings).toHaveLength(0);
    expect(result.riskScore).toBe(0);
  });

  it.each(["fr33", "fr3e", "fre3", "FR33", "s3x", "vag1na", "org4sm", "cl1ck"])(
    "still detects %s with original evidence in body and subject",
    (word) => {
      for (const field of ["bodyText", "subject"] as const) {
        const findings = runContentRules({ ...message, [field]: `Offer: ${word}!` }, context);
        expect(findings.find((finding) => finding.ruleId === "CONTENT_OBFUSCATED_WORDING")).toMatchObject({
          severity: "medium",
          scoreContribution: 12,
          evidence: { matchedText: word, source: field === "bodyText" ? "body" : "subject" },
          targetElementId: field === "bodyText" ? "gmail-message-body" : undefined,
        });
      }
    },
  );

  it("does not turn free plus one promotional claim into multiple manipulative tactics", () => {
    const plain = analyzeMessage({ ...message, bodyText: "Free workshop with guaranteed results." }, context);
    const obfuscated = analyzeMessage({ ...message, bodyText: "Fr33 workshop with guaranteed results." }, context);

    expect(plain.findings.map((finding) => finding.ruleId)).toEqual(["CONTENT_UNVERIFIABLE_PROMISE"]);
    expect(plain.riskScore).toBe(8);
    expect(obfuscated.findings.map((finding) => finding.ruleId)).toContain("CORRELATION_MANIPULATIVE_SPAM_CONTENT");
    expect(obfuscated.riskScore).toBe(35);
  });
});
