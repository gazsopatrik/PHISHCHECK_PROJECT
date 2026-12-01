import { describe, expect, it } from "vitest";
import { domainsMatchOrRelated, getRegistrableDomain, isIpAddress, isPunycodeHostname, levenshteinDistance, normalizeHostname } from "./domains";

describe("domain utilities", () => {
  it("normalizes hostnames and removes a trailing dot", () => {
    expect(normalizeHostname("  Mail.Example.COM. ")).toBe("mail.example.com");
    expect(normalizeHostname("2001:db8::1")).toBe("2001:db8::1");
    expect(normalizeHostname("[2001:db8::1]")).toBe("2001:db8::1");
    expect(normalizeHostname("alice@paypal.com")).toBeNull();
    expect(normalizeHostname("paypal.com/login")).toBeNull();
    expect(normalizeHostname("paypal.com?next=evil.test")).toBeNull();
  });
  it("extracts registrable domains without trusting deceptive subdomains", () => {
    expect(getRegistrableDomain("paypal.com.example.org")).toBe("example.org");
    expect(getRegistrableDomain("portal.example.co.uk")).toBe("example.co.uk");
    expect(getRegistrableDomain("login.paypal.com.br")).toBe("paypal.com.br");
    expect(domainsMatchOrRelated("login.paypal.com.br", "attacker.com.br")).toBe(false);
    expect(domainsMatchOrRelated("login.example.com.tr", "other.com.tr")).toBe(false);
    expect(domainsMatchOrRelated("login.example.com", "cdn.example.com")).toBe(true);
  });
  it("detects IP and punycode domains", () => {
    expect(isIpAddress("192.168.1.1")).toBe(true);
    expect(isIpAddress("2001:db8::1")).toBe(true);
    expect(isIpAddress("[2001:db8::1]")).toBe(true);
    expect(isIpAddress("256.1.1.1")).toBe(false);
    expect(isPunycodeHostname("xn--pple-43d.example")).toBe(true);
  });
  it("calculates typo distance", () => {
    expect(levenshteinDistance("paypa1.com", "paypal.com")).toBe(1);
  });
});


describe("public suffix ownership boundaries", () => {
  it.each(["co.za", "com.sg", "com.ar", "github.io", "pages.dev", "blogspot.com"])(
    "keeps independent tenants under %s separate", (suffix) => {
      expect(getRegistrableDomain(`login.alice.${suffix}`)).toBe(`alice.${suffix}`);
      expect(domainsMatchOrRelated(`alice.${suffix}`, `bob.${suffix}`)).toBe(false);
      expect(domainsMatchOrRelated(`login.alice.${suffix}`, `cdn.alice.${suffix}`)).toBe(true);
    },
  );
  it("handles PSL wildcard and exception rules", () => {
    expect(getRegistrableDomain("a.b.ck")).toBe("a.b.ck");
    expect(domainsMatchOrRelated("a.b.ck", "c.b.ck")).toBe(false);
    expect(getRegistrableDomain("login.www.ck")).toBe("www.ck");
  });
  it("preserves literal IP, local and synthetic-domain behavior", () => {
    expect(getRegistrableDomain("192.0.2.1")).toBe("192.0.2.1");
    expect(getRegistrableDomain("2001:db8::1")).toBe("2001:db8::1");
    expect(getRegistrableDomain("localhost")).toBe("localhost");
    expect(getRegistrableDomain("login.example.test")).toBe("example.test");
    expect(getRegistrableDomain("bad/path")).toBeNull();
  });
});
