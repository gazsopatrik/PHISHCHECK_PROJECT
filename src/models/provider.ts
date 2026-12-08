import type { EmailMessage } from "./email";

export interface SecurityFindingTarget {
  targetElementId?: string;
  evidence?: Record<string, unknown>;
}

export interface EmailProviderAdapter {
  isSupportedPage(): boolean;
  isEmailOpen(): boolean;
  extractCurrentEmail(): Promise<EmailMessage>;
  /** True when matching evidence is highlighted, including an existing highlight. */
  highlightFinding(finding: SecurityFindingTarget): boolean;
  clearHighlights(): void;
}

