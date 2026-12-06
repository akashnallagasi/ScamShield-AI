export type ScanMode = 'text' | 'url' | 'email' | 'screenshot';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization: string;
  onboarding_completed: boolean;
  onboarding_step: number;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  email_alerts: boolean;
  high_risk_alerts: boolean;
  weekly_digest: boolean;
  auto_extract_entities: boolean;
  default_scan_mode: ScanMode;
  created_at: string;
  updated_at: string;
}

export interface ScanUpload {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  ocr_text: string | null;
  created_at: string;
}

export interface Scan {
  id: string;
  user_id: string;
  mode: ScanMode;
  title: string;
  raw_input: string;
  upload_id: string | null;
  risk_level: RiskLevel;
  risk_score: number;
  status: 'pending' | 'completed' | 'failed';
  created_at: string;
}

export type TacticName =
  | 'Urgency'
  | 'Fear'
  | 'Authority Impersonation'
  | 'Financial Incentives'
  | 'Emotional Manipulation'
  | 'Credential Harvesting'
  | 'Social Engineering';

export interface DetectedTactic {
  tactic: TacticName;
  severity: 'low' | 'medium' | 'high';
  confidence: 'deterministic' | 'heuristic';
  description: string;
  evidence_quotes: string[];
}

export type EntityType =
  | 'domain'
  | 'url'
  | 'email'
  | 'phone'
  | 'organization'
  | 'payment_id';

export interface ExtractedEntity {
  id: string;
  type: EntityType;
  value: string;
  risk_tag: 'verified_safe' | 'suspicious' | 'malicious' | 'unknown';
  source_quote?: string;
}

export interface EntityRelationship {
  id: string;
  source_id: string;
  target_id: string;
  relation: string;
  basis: 'evidence' | 'hypothesis';
  evidence_note: string;
}

export interface DeterministicFinding {
  id: string;
  category: string;
  title: string;
  detail: string;
  severity: RiskLevel;
}

export interface InvestigationReport {
  id: string;
  user_id: string;
  scan_id: string;
  risk_classification: RiskLevel;
  risk_score: number;
  summary: string;
  deterministic_findings: DeterministicFinding[];
  ai_explanation: string | null;
  unverified_hypotheses: string[];
  suspicious_phrases: string[];
  suspicious_indicators: string[];
  detected_tactics: DetectedTactic[];
  extracted_entities: ExtractedEntity[];
  entity_relationships: EntityRelationship[];
  recommended_actions: string[];
  created_at: string;
  scan?: Scan;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  related_scan_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AssistantMessage {
  id: string;
  user_id: string;
  report_id: string | null;
  role: 'user' | 'assistant';
  content: string;
  source: 'gemini' | 'static' | 'system';
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  details: string | null;
  created_at: string;
}
