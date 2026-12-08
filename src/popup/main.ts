import "./styles.css";
import { createFindingList } from "./finding-list";
import { createEvidence } from "./evidence";
import { createScoreBreakdown } from "./score-breakdown";
import { analyzeMessage } from "../analysis/engine";
import { commonBrands } from "../rules/brands";
import type { AnalysisResult, SecurityFinding } from "../models/analysis";
import type { PhishCheckResponse } from "../shared/messages";
import { matchesAnalyzedTab, type AnalyzedTab } from "./tab-context";

const app = document.querySelector<HTMLElement>("#app");

if (app) renderStart();

function textElement(tag: keyof HTMLElementTagNameMap, text: string, className?: string): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function renderStart(message = "Open an email in Gmail, then start the analysis.", focusMessage = false): void {
  if (!app) return;
  const section = document.createElement("section");
  section.className = "panel";
  section.setAttribute("aria-labelledby", "title");
  const header = document.createElement("header");
  const title = textElement("h1", "PhishCheck");
  title.id = "title";
  const status = textElement("p", message, "status");
  status.tabIndex = -1;
  header.append(textElement("p", "Opera GX · Gmail", "eyebrow"), title, status);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Analyze Email";
  button.addEventListener("click", () => void analyzeCurrentEmail(button));
  section.append(header, button, textElement("p", "Risk indicators are not a guarantee. Always verify sensitive requests through a trusted channel.", "disclaimer"));
  app.replaceChildren(section);
  if (focusMessage) status.focus();
}

async function analyzeCurrentEmail(button: HTMLButtonElement): Promise<void> {
  button.disabled = true;
  button.textContent = "Analyzing…";
  try {
    const tabs = await queryActiveTabs();
    const tabId = tabs[0]?.id;
    if (tabId === undefined) throw new Error("No active browser tab was found.");
    if (!isGmailUrl(tabs[0]?.url)) throw new Error("Gmail is not the current page.");
    const supported = await sendContentMessage(tabId, "PHISHCHECK_PING");
    if (!supported?.ok || !supported.supported) {
      renderStart("Open an email in Gmail, then run the analysis again.", true);
      return;
    }
    const response = await sendContentMessage(tabId, "PHISHCHECK_EXTRACT_EMAIL");
    if (!response?.ok || !response.email) throw new Error(response?.error ?? "PhishCheck could not extract this email.");
    const analyzedTab = { id: tabId, url: tabs[0]?.url };
    const currentTab = (await queryActiveTabs())[0];
    if (!matchesAnalyzedTab(analyzedTab, currentTab)) {
      renderStart("The active page changed during analysis. Open the intended Gmail message and analyze it again.", true);
      return;
    }
    renderResult(analyzeMessage(response.email, { brands: commonBrands }), analyzedTab);
  } catch (error: unknown) {
    renderStart(toUserFacingError(error), true);
  }
}

function toUserFacingError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("No open Gmail message")) return "Open an email in Gmail, then run the analysis again.";
  if (message.includes("Receiving end does not exist") || message.includes("Could not establish connection")) return "PhishCheck could not connect to this Gmail tab. Reload the extension and the Gmail page, then try again.";
  if (message.includes("Gmail is not the current page")) return "Open Gmail and an email message before starting the analysis.";
  if (message) return `PhishCheck could not reliably extract this email: ${message}`;
  return "PhishCheck could not analyze this page.";
}

function renderResult(result: AnalysisResult, analyzedTab: AnalyzedTab): void {
  if (!app) return;
  const section = document.createElement("section");
  section.className = "panel result";
  const heading = textElement("h1", "PhishCheck");
  const score = textElement("p", `${result.riskScore}/100 · ${result.riskLevel.toUpperCase()}`, `risk risk-${result.riskLevel}`);
  const confidence = textElement("p", `${result.confidenceLevel} confidence (${result.confidenceScore}/100)`, "confidence");
  const summary = textElement("p", result.summary, "summary");
  heading.tabIndex = -1;
  score.id = "analysis-score";
  confidence.id = "analysis-confidence";
  summary.id = "analysis-summary";
  heading.setAttribute("aria-describedby", "analysis-score analysis-confidence analysis-summary");
  const findings = createFindingList(result.findings, createFinding);
  const highlightControls = document.createElement("div");
  highlightControls.className = "highlight-controls";
  const controlStatus = textElement("p", "", "status");
  controlStatus.setAttribute("role", "status");
  const highlightButton = document.createElement("button");
  highlightButton.type = "button";
  highlightButton.textContent = "Highlight Suspicious Content";
  highlightButton.addEventListener("click", () => void runResultAction(() => highlightFindings(result, analyzedTab, controlStatus)));
  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.className = "secondary-button";
  clearButton.textContent = "Remove Highlights";
  clearButton.addEventListener("click", () => void runResultAction(() => clearHighlights(analyzedTab, controlStatus)));
  highlightControls.append(highlightButton, clearButton);
  const rerun = document.createElement("button");
  rerun.type = "button";
  rerun.textContent = "Analyze Again";
  rerun.addEventListener("click", () => void runResultAction(() => analyzeCurrentEmail(rerun)));
  let actionPending = false;
  async function runResultAction(action: () => Promise<void>): Promise<void> {
    if (actionPending) return;
    actionPending = true;
    section.setAttribute("aria-busy", "true");
    for (const button of [highlightButton, clearButton, rerun]) button.disabled = true;
    try {
      await action();
    } finally {
      actionPending = false;
      section.setAttribute("aria-busy", "false");
      for (const button of [highlightButton, clearButton, rerun]) button.disabled = false;
    }
  }
  section.append(heading, score, confidence, summary, createScoreBreakdown(result.findings), findings, highlightControls, controlStatus, rerun);
  if (result.limitations.length > 0) {
    const limitations = document.createElement("p");
    limitations.className = "limitations";
    limitations.textContent = `Limitations: ${result.limitations.join(" ")}`;
    section.append(limitations);
  }
  app.replaceChildren(section);
  heading.focus();
}

function createFinding(finding: SecurityFinding): HTMLElement {
  const article = document.createElement("article");
  article.className = `finding severity-${finding.severity}`;
  article.append(textElement("h2", finding.title), textElement("p", `${finding.category} · ${finding.severity} · +${finding.scoreContribution}`, "finding-meta"), textElement("p", finding.explanation), textElement("p", `Recommended action: ${finding.recommendation}`));
  const evidence = createEvidence(finding.evidence);
  if (evidence) article.append(evidence);
  return article;
}

async function sendContentMessage(tabId: number, message: "PHISHCHECK_PING" | "PHISHCHECK_EXTRACT_EMAIL"): Promise<PhishCheckResponse> {
  try {
    return await sendTabMessage<PhishCheckResponse>(tabId, message);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "";
    if (!reason.includes("Receiving end does not exist") && !reason.includes("Could not establish connection")) throw error;
    const currentTab = (await queryActiveTabs())[0];
    if (currentTab?.id !== tabId || !isGmailUrl(currentTab.url)) {
      throw new Error("Gmail is not the current page.");
    }
    await injectContentScript(tabId);
    await new Promise((resolve) => setTimeout(resolve, 50));
    return await sendTabMessage<PhishCheckResponse>(tabId, message);
  }
}

function isGmailUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && ["mail.google.com", "gmail.com", "www.gmail.com"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

function queryActiveTabs(): Promise<chrome.tabs.Tab[]> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(tabs);
    });
  });
}

function sendTabMessage<TResponse>(tabId: number, message: unknown): Promise<TResponse> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response: TResponse) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(response);
    });
  });
}

function injectContentScript(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!chrome.scripting?.executeScript) {
      reject(new Error("Opera GX does not expose the Manifest V3 scripting API."));
      return;
    }
    chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

async function highlightFindings(result: AnalysisResult, analyzedTab: AnalyzedTab, status: HTMLElement): Promise<void> {
  status.textContent = "";
  try {
    const currentTab = (await queryActiveTabs())[0];
    if (!matchesAnalyzedTab(analyzedTab, currentTab)) {
      status.textContent = "The active Gmail page has changed. Analyze the current email again before using highlight controls.";
      return;
    }
    const targets = result.findings.filter((finding) => finding.targetElementId);
    if (targets.length === 0) {
      status.textContent = "No findings have content that can be highlighted.";
      return;
    }
    const ping = await sendContentMessage(analyzedTab.id, "PHISHCHECK_PING");
    if (!ping?.ok || !ping.supported) throw new Error("Gmail unavailable");
    const responses = await Promise.allSettled(targets.map((finding) => sendTabMessage<PhishCheckResponse>(analyzedTab.id, { type: "PHISHCHECK_HIGHLIGHT", finding })));
    if (responses.some((response) => response.status === "rejected" || !response.value?.ok)) throw new Error("Highlight failed");
    const highlighted = responses.filter((response) => response.status === "fulfilled" && response.value?.highlighted === true).length;
    if (highlighted === targets.length) {
      status.textContent = `Findings highlighted in the email: ${highlighted} of ${targets.length}.`;
    } else {
      status.textContent = `Findings highlighted in the email: ${highlighted} of ${targets.length}. Some evidence could not be located or confirmed. Analyze the current email again.`;
    }
  } catch {
    status.textContent = "Could not apply all highlights. Reopen the Gmail message and analyze it again.";
  }
}

async function clearHighlights(analyzedTab: AnalyzedTab, status: HTMLElement): Promise<void> {
  status.textContent = "";
  try {
    const currentTab = (await queryActiveTabs())[0];
    if (!matchesAnalyzedTab(analyzedTab, currentTab)) {
      status.textContent = "The active Gmail page has changed. Analyze the current email again before using highlight controls.";
      return;
    }
    const response = await sendTabMessage<PhishCheckResponse>(analyzedTab.id, "PHISHCHECK_CLEAR_HIGHLIGHTS");
    if (!response?.ok) throw new Error("Clear highlights failed");
    status.textContent = "Highlights removed.";
  } catch {
    status.textContent = "Could not remove highlights. Reopen the Gmail message and try again.";
  }
}
