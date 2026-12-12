import { describe, expect, it } from "vitest";
import { hasEmbeddedUrlCredentials, hasSuspiciousRedirectParameter, isCommonShortener, isLoginLikeUrl, parseUrl, visibleTextSuggestsDifferentDomain } from "./urls";

describe("URL utilities", () => {
  it("parses malformed and valid URLs without throwing", () => {
    expect(parseUrl("https://example.com/login")).toMatchObject({ hostname: "example.com", protocol: "https", isIp: false });
    expect(parseUrl("not a URL").normalized).toBeNull();
  });

  it("detects login paths, shorteners, and redirect parameters", () => {
    expect(isLoginLikeUrl(parseUrl("https://example.com/account/verify"))).toBe(true);
    expect(isCommonShortener("bit.ly")).toBe(true);
    expect(hasSuspiciousRedirectParameter("https://example.com/?redirect=https%3A%2F%2Fevil.example")).toBe(true);
    expect(hasSuspiciousRedirectParameter("/route?next=https%3A%2F%2Fevil.example")).toBe(true);
    expect(hasSuspiciousRedirectParameter("/route?message=next")).toBe(false);
    expect(hasSuspiciousRedirectParameter("/route?next=/inbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("/route?continue=")).toBe(false);
    expect(hasSuspiciousRedirectParameter("/route?next=https%3A%2F%2Fmail.google.com%2Finbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("https://example.com/route?next=https%3A%2F%2Fexample.com%2Finbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("http://example.com/route?next=%2F%2Fexample.com%2Finbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("http://example.com/route?next=%2F%2Fevil.example%2Finbox")).toBe(true);
    expect(hasSuspiciousRedirectParameter("https://example.com/route?next=https%3A%2F%2Fevil.example%2Flogin")).toBe(true);
    expect(hasSuspiciousRedirectParameter("/route?next=%2F%2Fevil.example%2Flogin")).toBe(true);
    expect(hasSuspiciousRedirectParameter("https://example.com/#/login?next=https%3A%2F%2Fevil.example")).toBe(true);
    expect(hasSuspiciousRedirectParameter("https://example.com/#/login?next=%2F%2Fevil.example")).toBe(true);
    expect(hasSuspiciousRedirectParameter("https://example.com/#/login?next=https%3A%2F%2Fexample.com%2Finbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("https://example.com/#/login?next=/inbox")).toBe(false);
    expect(hasSuspiciousRedirectParameter("https://example.com/#/login?message=https%3A%2F%2Fevil.example")).toBe(false);
    expect(hasSuspiciousRedirectParameter("not a URL")).toBe(false);
  });

  it("matches login-like path and fragment segments, not unrelated substrings", () => {
    expect(isLoginLikeUrl(parseUrl("http://example.com/accounting/report"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/author/profile"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/login.php"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/authentication"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/reset-password"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/log-in"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/sign_in"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/log-inventory"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/sign_internet"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/login"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/login?next=/inbox"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/accounting?next=/login"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/account/reset"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/author/profile"))).toBe(false);
  });

  it("recognizes percent-encoded login routes without throwing on malformed escapes", () => {
    expect(isLoginLikeUrl(parseUrl("http://example.com/%6Cogin"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/%61ccount"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/%61ccounting"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/%ZZ"))).toBe(false);
    expect(isLoginLikeUrl(parseUrl("http://example.com/%ZZ#/login"))).toBe(true);
    expect(isLoginLikeUrl(parseUrl("http://example.com/#/home?next=%2Flogin"))).toBe(false);
  });

  it("compares visible and actual domains by registrable domain", () => {
    expect(visibleTextSuggestsDifferentDomain("https://paypal.com", "paypal-security.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("https://paypal.com Sign in", "paypal-security.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("https://paypal.com, Sign in", "paypal.com")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("https://paypal.com, Sign in", "paypal-security.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("paypal.com Sign in", "paypal-security.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("login.example.com Open", "cdn.example.com")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("https://login.example.com", "cdn.example.com")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("www.example.com", "login.example.com")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("example.com", "login.example.com")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("www.paypal.com", "phishing.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("paypal.xn--p1ai", "phishing.example")).toBe(true);
    expect(visibleTextSuggestsDifferentDomain("paypal.xn--p1ai", "login.paypal.xn--p1ai")).toBe(false);
    expect(visibleTextSuggestsDifferentDomain("WATCH VIDEO", "tracking.example.com")).toBe(false);
  });
});



it("flags visible link text pointing to a different shared-hosting tenant", () => {
  expect(visibleTextSuggestsDifferentDomain("https://alice.github.io", "bob.github.io")).toBe(true);
  expect(visibleTextSuggestsDifferentDomain("https://login.alice.github.io", "alice.github.io")).toBe(false);
});


describe("browser-compatible ASCII URL whitespace", () => {
  it.each(["\t", "\n", "\r", "\r\n"])("normalizes %j without losing the raw evidence", (control) => {
    const raw = `ht${control}tp://user:secret@127.0.0.1/lo${control}gin`;
    const parsed = parseUrl(raw);
    expect(parsed.raw).toBe(raw);
    expect(parsed.normalized).toBe(new URL(raw).href);
    expect(parsed).toMatchObject({ protocol: "http", hostname: "127.0.0.1", isIp: true });
    expect(isLoginLikeUrl(parsed)).toBe(true);
    expect(hasEmbeddedUrlCredentials(raw)).toBe(true);
  });

  it("keeps encoded controls distinct from literal URL formatting", () => {
    expect(parseUrl("https://example.test/a%09b").path).toBe("/a%09b");
    expect(parseUrl("https://exam%09ple.test/").normalized).toBeNull();
  });

  it("continues rejecting ordinary whitespace and malformed text", () => {
    for (const raw of ["not a URL", "https://exam ple.test/", "https://example.test/a b"]) {
      expect(parseUrl(raw).normalized).toBeNull();
    }
  });
});

describe("surrounding ASCII spaces in link destinations", () => {
  it.each([" ", "   ", " \t\r\n "])("parses padded URLs without changing raw evidence: %j", (padding) => {
    const raw = `${padding}http://user:secret@192.0.2.1/login${padding}`;
    const parsed = parseUrl(raw);
    expect(parsed.raw).toBe(raw);
    expect(parsed.normalized).toBe(new URL(raw).href);
    expect(parsed).toMatchObject({ hostname: "192.0.2.1", protocol: "http", isIp: true });
    expect(hasEmbeddedUrlCredentials(raw)).toBe(true);
    expect(isLoginLikeUrl(parsed)).toBe(true);
  });

  it("preserves protocol-relative destinations and encoded path spaces", () => {
    expect(parseUrl(" //example.test/a%20b ")).toMatchObject({
      normalized: "https://example.test/a%20b", hostname: "example.test", path: "/a%20b",
    });
  });

  it("does not remove internal spaces or Unicode whitespace", () => {
    for (const raw of [" https://exam ple.test/ ", " https://example.test/a b ",
      " not a URL ", "\u00a0https://example.test/", "https://example.test/\u00a0"]) {
      expect(parseUrl(raw).normalized).toBeNull();
    }
  });
});
