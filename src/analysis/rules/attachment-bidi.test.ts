import { describe, expect, it } from "vitest";
import type { EmailMessage } from "../../models/email";
import { runAttachmentRules } from "./attachment-rules";

function message(filename: string): EmailMessage {
  return {
    provider: "gmail", sender: null, recipients: [], subject: "", bodyText: "",
    bodyHtml: null, links: [], visibleWarnings: [], extractionWarnings: [],
    extractedAt: new Date(0).toISOString(),
    attachments: [{ id: "attachment-1", filename, extension: null, displayedSize: null }],
  };
}
const context = { brands: [] };
const bidiFindings = (filename: string) => runAttachmentRules(message(filename), context)
  .filter((finding) => finding.ruleId === "ATTACHMENT_BIDI_CONTROLS");

describe("attachment direction controls", () => {
  it.each([0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069])(
    "reports control U+%s with visible evidence", (codePoint) => {
      const control = String.fromCharCode(codePoint);
      const label = `U+${codePoint.toString(16).toUpperCase()}`;
      const findings = bidiFindings(`invoice${control}.pdf`);
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({
        severity: "medium", scoreContribution: 8, targetElementId: "attachment-1",
        evidence: { filename: `invoice[${label}].pdf`, directionControls: [label] },
      });
    },
  );

  it.each(["invoice.pdf", "árvíztűrő.pdf", "فاتورة.pdf", "חשבונית.pdf"])(
    "does not flag ordinary text in %s", (filename) => {
      expect(bidiFindings(filename)).toEqual([]);
    },
  );

  it("reports repeated controls once per attachment without changing metadata", () => {
    const email = message("invoice\u202e\u202egnp.pdf");
    const original = structuredClone(email);
    const findings = runAttachmentRules(email, context);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.evidence.directionControls).toEqual(["U+202E"]);
    expect(email).toEqual(original);
  });

  it("preserves executable detection when a direction control is present", () => {
    const findings = runAttachmentRules(message("invoice\u202egnp.exe"), context);
    expect(findings.map((finding) => finding.ruleId)).toEqual([
      "ATTACHMENT_BIDI_CONTROLS", "ATTACHMENT_EXECUTABLE",
    ]);
  });

  it("does not retain regex state between analyses", () => {
    expect(bidiFindings("invoice\u202e.pdf")).toHaveLength(1);
    expect(bidiFindings("invoice.pdf")).toHaveLength(0);
    expect(bidiFindings("invoice\u202e.pdf")).toHaveLength(1);
  });
});
