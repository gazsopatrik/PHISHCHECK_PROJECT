import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { GmailProviderAdapter } from "./adapter";

describe("message body highlight evidence", () => {
  it.each([undefined, {}, { matchedText: "" }, { matchedText: "   " }, { matchedText: 123 }])(
    "does not highlight the whole body without usable matched text (%j)",
    async (evidence) => {
      const window = new Window();
      window.document.body.innerHTML = '<div role="main"><div class="a3s aiL">Please review this message.</div></div>';
      const adapter = new GmailProviderAdapter({
        document: window.document as unknown as Document,
        location: { hostname: "mail.google.com", href: "https://mail.google.com/mail/u/0/#inbox/test" },
      });
      await adapter.extractCurrentEmail();
      adapter.highlightFinding({ targetElementId: "gmail-message-body", evidence });
      expect(window.document.querySelector(".phishcheck-highlight")).toBeNull();
      expect(window.document.body.textContent).toBe("Please review this message.");
    },
  );
});
