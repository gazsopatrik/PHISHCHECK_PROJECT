// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createEvidence } from "./evidence";

describe("finding evidence", () => {
  it("omits empty or unavailable evidence", () => {
    expect(createEvidence({})).toBeNull();
    expect(createEvidence({ hostname: undefined })).toBeNull();
  });

  it("renders hostile email content as inert text", () => {
    const value = '<img src=x onerror=alert(1)><a href="https://evil.example">click</a>';
    const element = createEvidence({ displayText: value })!;
    expect(element.querySelector("dd")?.textContent).toBe(value);
    expect(element.querySelector("img, a, script")).toBeNull();
    expect(element.open).toBe(false);
    expect(element.querySelector("summary")?.textContent).toBe("View evidence");
  });

  it("retains structured values, false, zero and null", () => {
    const element = createEvidence({ actualHostname: "example.com", matches: ["one", "two"], count: 0, verified: false, missing: null })!;
    expect(element.querySelector("dt")?.textContent).toBe("actual Hostname");
    expect(Array.from(element.querySelectorAll("dd"), (item) => item.textContent))
      .toEqual(["example.com", '["one","two"]', "0", "false", "null"]);
  });
});

describe("evidence direction controls", () => {
  it.each([0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069])(
    "makes U+%s visible without modifying source evidence", (codePoint) => {
      const character = String.fromCharCode(codePoint);
      const evidence = { filename: `invoice${character}fdp.exe` };
      const element = createEvidence(evidence)!;
      expect(element.querySelector("dd")?.textContent)
        .toBe(`invoice[U+${codePoint.toString(16).toUpperCase()}]fdp.exe`);
      expect(evidence.filename).toBe(`invoice${character}fdp.exe`);
    },
  );

  it("also exposes direction marks in structured values and labels", () => {
    const element = createEvidence({ ["display\u202eText"]: { matches: ["a\u2066b", "c\u2069d"] } })!;
    expect(element.querySelector("dt")?.textContent).toBe("display[U+202E]Text");
    expect(element.querySelector("dd")?.textContent).toBe('{"matches":["a[U+2066]b","c[U+2069]d"]}');
  });

  it("preserves ordinary multilingual text, line breaks and inert markup", () => {
    const text = 'فاتورة חשבונית árvíztűrő\n<img src=x>\u202e';
    const element = createEvidence({ filename: text })!;
    expect(element.querySelector("dd")?.textContent).toBe('فاتورة חשבונית árvíztűrő\n<img src=x>[U+202E]');
    expect(element.querySelector("img, script, a")).toBeNull();
  });
});
