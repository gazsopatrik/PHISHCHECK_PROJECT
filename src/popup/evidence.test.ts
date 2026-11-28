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
