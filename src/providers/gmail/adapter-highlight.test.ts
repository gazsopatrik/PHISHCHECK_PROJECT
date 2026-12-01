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


describe("literal Unicode highlighting", () => {
  it.each([
    ["İ Please VERIFY now. Verify again.", "verify", ["VERIFY", "Verify"]],
    ["Before İ verify after", "İ verify", ["İ verify"]],
    ["Pay $10.00 (now)? Not $1000 now.", "$10.00 (now)?", ["$10.00 (now)?"]],
    ["ÁRVÍZTŰRŐ and árvíztűrő", "árvíztűrő", ["ÁRVÍZTŰRŐ", "árvíztűrő"]],
  ] as const)("keeps original text offsets in %s", async (source, matchedText, expected) => {
    const window = new Window();
    window.document.body.innerHTML = '<div role="main"><div class="a3s aiL"></div></div>';
    const body = window.document.querySelector('.a3s')!;
    body.textContent = source;
    const adapter = new GmailProviderAdapter({
      document: window.document as unknown as Document,
      location: { hostname: "mail.google.com", href: "https://mail.google.com/mail/u/0/#inbox/test" },
    });
    await adapter.extractCurrentEmail();
    adapter.highlightFinding({ targetElementId: "gmail-message-body", evidence: { matchedText } });
    expect(Array.from(body.querySelectorAll('[data-phishcheck-text-highlight]'), (node) => node.textContent)).toEqual(expected);
    expect(body.textContent).toBe(source);
    adapter.clearHighlights();
    expect(body.textContent).toBe(source);
    expect(body.querySelector('span')).toBeNull();
  });
});
