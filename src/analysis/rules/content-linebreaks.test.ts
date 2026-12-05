import { describe, expect, it } from "vitest";
import type { EmailMessage } from "../../models/email";
import { runContentRules } from "./content-rules";

const message: EmailMessage = {
  provider: "gmail", sender: null, recipients: [], subject: "",
  bodyText: "", bodyHtml: null, links: [], attachments: [], visibleWarnings: [],
  extractedAt: new Date(0).toISOString(), extractionWarnings: [],
};
const context = { brands: [] };

describe("requests split across lines", () => {
  it.each(["\n", "\r\n", "\u2028", "\u2029"])("detects requests across %j while preserving evidence", (newline) => {
    for (const [ruleId, text, score] of [
      ["CONTENT_CREDENTIAL_REQUEST", `Provide your${newline}password`, 15],
      ["CONTENT_CREDENTIAL_REQUEST", `Password:${newline}please enter`, 15],
      ["CONTENT_FINANCIAL_REQUEST", `Pay the${newline}invoice`, 12],
      ["CONTENT_FINANCIAL_REQUEST", `Invoice:${newline}please pay`, 12],
    ] as const) {
      const findings = runContentRules({ ...message, bodyText: text }, context);
      expect(findings.find((finding) => finding.ruleId === ruleId)).toMatchObject({
        scoreContribution: score,
        evidence: { matchedText: text, source: "body" },
        targetElementId: "gmail-message-body",
      });
    }
  });

  it.each([
    ["CONTENT_CREDENTIAL_REQUEST", "Provide", "password", 80],
    ["CONTENT_FINANCIAL_REQUEST", "Pay", "invoice", 100],
  ] as const)("keeps the existing distance limit for %s in both directions", (ruleId, action, noun, limit) => {
    for (const [first, last] of [[action, noun], [noun, action]]) {
      for (const length of [limit, limit + 1]) {
        const bodyText = first + "\n".repeat(length) + last;
        const findings = runContentRules({ ...message, bodyText }, context);
        expect(findings.some((finding) => finding.ruleId === ruleId)).toBe(length === limit);
      }
    }
  });

  it("keeps pay-attention wording excluded across a line break", () => {
    const findings = runContentRules({ ...message, bodyText: "Please pay\nclose attention to the invoice." }, context);
    expect(findings.some((finding) => finding.ruleId === "CONTENT_FINANCIAL_REQUEST")).toBe(false);
  });

  it("does not join subject and body to manufacture a request", () => {
    const findings = runContentRules({ ...message, subject: "Please provide", bodyText: "Password policy information." }, context);
    expect(findings.some((finding) => finding.ruleId === "CONTENT_CREDENTIAL_REQUEST")).toBe(false);
  });
});
