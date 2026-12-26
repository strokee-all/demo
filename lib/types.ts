export type RiskLevel = 'low' | 'medium' | 'high';

export type IndicatorCategory =
  | 'urgency'
  | 'bank_change'
  | 'sender_mismatch'
  | 'suspicious_language'
  | 'threat'
  | 'url'
  | 'attachment'
  | 'other';

export interface EvidenceItem {
  quote: string;
  category: IndicatorCategory;
  severity: RiskLevel;
  explanation: string;
}

export interface FraudIndicator {
  title: string;
  category: IndicatorCategory;
  severity: RiskLevel;
  reasoning: string;
}

export interface TechnicalCheck {
  id: string;
  label: string;
  status: 'pass' | 'warning' | 'alert' | 'unverifiable';
  detail: string;
  source: 'deterministic';
}

export interface UrlFinding {
  rawUrl: string;
  defangedUrl: string;
  hostname: string;
  protocol: string;
  port: string | null;
  pathname: string;
  queryParamCount: number;
  riskLevel: RiskLevel;
  checks: TechnicalCheck[];
  warnings: string[];
  unverifiable: string[];
  aiSummary?: string;
  aiGuidance?: string[];
  aiSource?: 'gemini';
  analyzedAt: string;
}

export interface ParsedEmailHeaders {
  source: 'uploaded_header';
  fromRaw?: string;
  replyTo?: string;
  returnPath?: string;
  dateHeader?: string;
  spf?: string;
  dkim?: string;
  dmarc?: string;
  hasAuthResults: boolean;
}

export interface Investigation {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  senderEmail: string;
  subject: string;
  messageText: string;
  riskLevel: RiskLevel;
  aiSummary: string;
  aiConfidenceNote: string;
  indicators: FraudIndicator[];
  evidence: EvidenceItem[];
  technicalChecks: TechnicalCheck[];
  unverifiedItems: string[];
  safeNextSteps: string[];
  extractedUrls: UrlFinding[];
  emailHeaders?: ParsedEmailHeaders;
  notes: string;
  isSample: boolean;
  analysisSource: 'gemini' | 'sample_demo';
}

export interface SampleMessage {
  id: string;
  label: string;
  scenario: string;
  expectedRisk: RiskLevel;
  subject: string;
  senderEmail: string;
  messageText: string;
}

export interface AppSettings {
  organizationName: string;
  analystName: string;
  defaultRiskFilter: 'all' | RiskLevel;
  autoSaveScans: boolean;
  showDefangedUrlsOnly: boolean;
  redactEmailsInPdf: boolean;
  includeUnverifiedSectionInPdf: boolean;
  retentionDays: 30 | 90 | 365 | 0;
}

export interface AnalyzeApiResponse {
  investigation: Investigation;
}

export interface UrlAnalyzeApiResponse {
  finding: UrlFinding;
  aiError?: string;
}
