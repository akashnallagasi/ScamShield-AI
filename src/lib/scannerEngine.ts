import type {
  DetectedTactic,
  DeterministicFinding,
  EntityRelationship,
  ExtractedEntity,
  RiskLevel,
  ScanMode,
  TacticName,
} from '../types/database';
import { supabase } from './supabase';

export interface ScanAnalysisResult {
  title: string;
  risk_level: RiskLevel;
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
}

interface TacticRule {
  tactic: TacticName;
  severity: 'low' | 'medium' | 'high';
  weight: number;
  description: string;
  patterns: RegExp[];
}

const TACTIC_RULES: TacticRule[] = [
  {
    tactic: 'Urgency',
    severity: 'high',
    weight: 16,
    description: 'Creates artificial time pressure to force action before verification.',
    patterns: [
      /\b(within\s+\d+\s*(hours?|hrs?|minutes?|mins?)|immediately|urgent(ly)?|act now|expires?\s+today|last\s+(warning|chance|notice)|final\s+reminder|right\s+away)\b/gi,
    ],
  },
  {
    tactic: 'Fear',
    severity: 'high',
    weight: 18,
    description: 'Threatens negative consequences such as account suspension, legal action, or financial loss.',
    patterns: [
      /\b(suspended|blocked|frozen|deactivated|legal\s+action|arrest\s+warrant|police|cyber\s*crime|penalty|fine|unauthorized\s+(transaction|access|login)|compromised)\b/gi,
    ],
  },
  {
    tactic: 'Authority Impersonation',
    severity: 'high',
    weight: 18,
    description: 'Claims to represent a bank, government agency, courier, or trusted enterprise.',
    patterns: [
      /\b(rbi|reserve\s+bank|income\s+tax|customs|fedex|dhl|police|sbi|hdfc|icici|axis\s+bank|paypal|amazon|microsoft|apple|kyc\s+department|security\s+team|helpdesk|customer\s+care)\b/gi,
    ],
  },
  {
    tactic: 'Financial Incentives',
    severity: 'medium',
    weight: 14,
    description: 'Lures victims with unexpected money, refunds, high returns, or lucrative job offers.',
    patterns: [
      /\b(lottery|won|winner|prize|cashback|refund|reward|bonus|guaranteed\s+return|double\s+your\s+money|part[-\s]?time\s+job|work\s+from\s+home|earn\s+(rs\.?|₹|\$)\s*\d+)\b/gi,
    ],
  },
  {
    tactic: 'Emotional Manipulation',
    severity: 'medium',
    weight: 12,
    description: 'Exploits empathy, panic, or secrecy to bypass rational scrutiny.',
    patterns: [
      /\b(emergency|stuck|hospital|accident|don't\s+tell\s+anyone|keep\s+this\s+confidential|help\s+me\s+urgently|stranded)\b/gi,
    ],
  },
  {
    tactic: 'Credential Harvesting',
    severity: 'high',
    weight: 22,
    description: 'Solicits sensitive authentication secrets, banking credentials, or identity documents.',
    patterns: [
      /\b(otp|one[-\s]?time\s+password|upi\s+pin|mpin|atm\s+pin|cvv|password|passcode|verify\s+(your\s+)?kyc|update\s+(your\s+)?(pan|aadhaar|kyc)|enter\s+card\s+details)\b/gi,
    ],
  },
  {
    tactic: 'Social Engineering',
    severity: 'high',
    weight: 20,
    description: 'Directs the target to install remote-access tools, side-load apps, or follow off-platform instructions.',
    patterns: [
      /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|download\s+apk|install\s+app|click\s+(the\s+)?link\s+below|call\s+this\s+number|scan\s+(the\s+)?qr)\b/gi,
    ],
  },
];

const SUSPICIOUS_TLDS = new Set([
  'xyz', 'top', 'click', 'tk', 'ml', 'ga', 'cf', 'gq', 'buzz', 'loan', 'work', 'support', 'online', 'site',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'ow.ly', 'is.gd', 'cutt.ly', 'shorturl.at',
]);

const FREE_EMAIL_PROVIDERS = new Set([
  'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'proton.me', 'protonmail.com', 'yandex.com',
]);

const IMPERSONATED_BRANDS = [
  'rbi', 'sbi', 'hdfc', 'icici', 'axis', 'paytm', 'phonepe', 'gpay', 'paypal',
  'amazon', 'microsoft', 'apple', 'google', 'fedex', 'dhl', 'income tax', 'customs',
];

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items.map((s) => s.trim()).filter(Boolean)));
}

function classifyScore(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

function extractUrlIndicators(
  urlStr: string,
  findings: DeterministicFinding[],
  indicators: string[]
): number {
  let score = 0;
  try {
    const normalized = urlStr.startsWith('http') ? urlStr : `https://${urlStr}`;
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const tld = host.split('.').pop() || '';

    if (parsed.protocol === 'http:') {
      score += 12;
      indicators.push(`Unencrypted HTTP transport on ${host}`);
      findings.push({
        id: `http-${host}`,
        category: 'Transport Security',
        title: 'Unencrypted HTTP URL detected',
        detail: `The link "${urlStr}" uses plain HTTP instead of HTTPS.`,
        severity: 'medium',
      });
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      score += 28;
      indicators.push(`Raw IPv4 host used instead of domain: ${host}`);
      findings.push({
        id: `ip-${host}`,
        category: 'URL Structure',
        title: 'Direct IP address host',
        detail: `Legitimate organizations rarely serve login or payment pages from raw IP (${host}).`,
        severity: 'high',
      });
    }

    if (host.includes('xn--')) {
      score += 25;
      indicators.push(`Punycode / IDN homograph domain: ${host}`);
      findings.push({
        id: `puny-${host}`,
        category: 'Domain Spoofing',
        title: 'Punycode domain detected',
        detail: `Domain "${host}" uses xn-- encoding, commonly abused in homograph phishing.`,
        severity: 'high',
      });
    }

    if (SUSPICIOUS_TLDS.has(tld)) {
      score += 14;
      indicators.push(`High-abuse TLD (.${tld}) on ${host}`);
      findings.push({
        id: `tld-${host}`,
        category: 'Domain Reputation',
        title: `Uncommon or high-abuse TLD (.${tld})`,
        detail: `The domain "${host}" uses the .${tld} TLD, frequently seen in disposable scam campaigns.`,
        severity: 'medium',
      });
    }

    if (URL_SHORTENERS.has(host)) {
      score += 15;
      indicators.push(`URL shortener obscures destination: ${host}`);
      findings.push({
        id: `short-${host}`,
        category: 'Obfuscation',
        title: 'Shortened URL hides final destination',
        detail: `Link uses "${host}" which masks the actual landing domain.`,
        severity: 'medium',
      });
    }

    if (host.split('.').length >= 4) {
      score += 12;
      indicators.push(`Excessive subdomain nesting (${host})`);
      findings.push({
        id: `sub-${host}`,
        category: 'URL Structure',
        title: 'Deep subdomain nesting',
        detail: `Host "${host}" has ${host.split('.').length} labels, a common technique to mimic trusted brands.`,
        severity: 'medium',
      });
    }

    if (urlStr.includes('@')) {
      score += 22;
      indicators.push(`'@' symbol in URL authority/path (${urlStr})`);
      findings.push({
        id: `at-${host}`,
        category: 'URL Obfuscation',
        title: 'Credential/authority trick (@) in URL',
        detail: `URLs containing "@" can mislead users about the actual destination host.`,
        severity: 'high',
      });
    }

    if (/(kyc|verify|update|login|secure|refund|claim|bonus|wallet)/i.test(host)) {
      score += 14;
      indicators.push(`Phishing-associated keyword inside domain name: ${host}`);
      findings.push({
        id: `kw-${host}`,
        category: 'Domain Pattern',
        title: 'Action/security keyword embedded in domain',
        detail: `The domain "${host}" contains verification/login keywords directly in the hostname.`,
        severity: 'medium',
      });
    }
  } catch {
    score += 10;
    indicators.push(`Malformed URL syntax: ${urlStr}`);
  }
  return score;
}

export function runDeterministicAnalysis(mode: ScanMode, rawInput: string): ScanAnalysisResult {
  const text = rawInput.trim();
  const findings: DeterministicFinding[] = [];
  const indicators: string[] = [];
  const suspiciousPhrases: string[] = [];
  const detectedTactics: DetectedTactic[] = [];
  const unverifiedHypotheses: string[] = [];
  const entities: ExtractedEntity[] = [];
  const relationships: EntityRelationship[] = [];

  let totalScore = 0;

  // 1. Extract Entities from text
  const urlMatches = uniqueStrings(
    text.match(/\bhttps?:\/\/[^\s<>"']+/gi) ||
      (mode === 'url' && /^[^\s]+\.[^\s]+/.test(text) ? [text] : [])
  );
  const emailMatches = uniqueStrings(
    text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g) || []
  );
  const upiMatches = uniqueStrings(
    text.match(/\b[a-zA-Z0-9._-]{2,}@(ok(?:sbi|icici|hdfcbank|axis)|ybl|paytm|ibl|axl|upi)\b/gi) || []
  );
  const phoneMatches = uniqueStrings(
    text.match(/(?:\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g) || []
  ).filter((p) => p.replace(/\D/g, '').length >= 10 && p.replace(/\D/g, '').length <= 13);

  const entityIdMap = new Map<string, string>();
  const addEntity = (
    type: ExtractedEntity['type'],
    value: string,
    risk_tag: ExtractedEntity['risk_tag'],
    source_quote?: string
  ): string => {
    const key = `${type}:${value.toLowerCase()}`;
    const existing = entityIdMap.get(key);
    if (existing) return existing;
    const id = `ent-${entities.length + 1}`;
    entityIdMap.set(key, id);
    entities.push({ id, type, value, risk_tag, source_quote });
    return id;
  };

  // Root artifact node if helpful for graph connectivity
  const rootId = addEntity(
    mode === 'url' ? 'url' : 'organization',
    mode === 'url' ? urlMatches[0] || text.slice(0, 60) : 'Analyzed Artifact',
    'unknown'
  );

  // Process URLs & Domains
  for (const u of urlMatches) {
    const urlScore = extractUrlIndicators(u, findings, indicators);
    totalScore += urlScore;
    const urlRisk: ExtractedEntity['risk_tag'] = urlScore >= 20 ? 'malicious' : urlScore > 0 ? 'suspicious' : 'unknown';
    const urlId = addEntity('url', u, urlRisk, u);
    try {
      const host = new URL(u.startsWith('http') ? u : `https://${u}`).hostname.toLowerCase();
      const domId = addEntity('domain', host, urlRisk, u);
      if (urlId !== domId) {
        relationships.push({
          id: `rel-${relationships.length + 1}`,
          source_id: urlId,
          target_id: domId,
          relation: 'resolves_to_host',
          basis: 'evidence',
          evidence_note: `Extracted hostname "${host}" directly from URL.`,
        });
      }
      if (rootId !== urlId) {
        relationships.push({
          id: `rel-${relationships.length + 1}`,
          source_id: rootId,
          target_id: urlId,
          relation: 'contains_link',
          basis: 'evidence',
          evidence_note: `URL appeared verbatim in submitted ${mode} input.`,
        });
      }
    } catch {
      // ignore invalid URL parse
    }
  }

  // Process UPI / Payment IDs
  for (const upi of upiMatches) {
    totalScore += 18;
    indicators.push(`Payment/UPI handle detected in message: ${upi}`);
    findings.push({
      id: `upi-${upi}`,
      category: 'Payment Identifier',
      title: 'Direct UPI payment handle solicited',
      detail: `Message references UPI handle "${upi}". Verify recipient identity independently before transferring funds.`,
      severity: 'high',
    });
    const payId = addEntity('payment_id', upi, 'suspicious', upi);
    relationships.push({
      id: `rel-${relationships.length + 1}`,
      source_id: rootId,
      target_id: payId,
      relation: 'solicits_payment_via',
      basis: 'evidence',
      evidence_note: `UPI handle "${upi}" extracted directly from message text.`,
    });
  }

  // Process Emails (excluding UPI handles)
  const pureEmails = emailMatches.filter((e) => !upiMatches.includes(e));
  for (const email of pureEmails) {
    const domain = email.split('@')[1]?.toLowerCase() || '';
    const isFreeMail = FREE_EMAIL_PROVIDERS.has(domain);
    const mentionsBrand = IMPERSONATED_BRANDS.some((b) => text.toLowerCase().includes(b));

    let emailRisk: ExtractedEntity['risk_tag'] = 'unknown';
    if (isFreeMail && mentionsBrand) {
      totalScore += 22;
      emailRisk = 'malicious';
      indicators.push(`Free webmail (${email}) used while referencing an organization/brand`);
      findings.push({
        id: `email-${email}`,
        category: 'Sender Authenticity',
        title: 'Brand impersonation via free webmail provider',
        detail: `Sender "${email}" uses ${domain} while claiming or referencing an institutional brand.`,
        severity: 'high',
      });
    }
    const emailId = addEntity('email', email, emailRisk, email);
    const domId = addEntity('domain', domain, emailRisk, email);
    relationships.push({
      id: `rel-${relationships.length + 1}`,
      source_id: emailId,
      target_id: domId,
      relation: 'uses_mail_domain',
      basis: 'evidence',
      evidence_note: `Email address "${email}" belongs to domain "${domain}".`,
    });
    relationships.push({
      id: `rel-${relationships.length + 1}`,
      source_id: rootId,
      target_id: emailId,
      relation: 'references_email',
      basis: 'evidence',
      evidence_note: `Email address extracted verbatim from ${mode} input.`,
    });
  }

  // Process Phone Numbers
  for (const phone of phoneMatches) {
    const phoneId = addEntity('phone', phone, 'suspicious', phone);
    relationships.push({
      id: `rel-${relationships.length + 1}`,
      source_id: rootId,
      target_id: phoneId,
      relation: 'lists_contact_number',
      basis: 'evidence',
      evidence_note: `Phone number "${phone}" appeared in submitted text.`,
    });
  }

  // 2. Evaluate Scam DNA Tactic Rules
  for (const rule of TACTIC_RULES) {
    const quotes: string[] = [];
    for (const pattern of rule.patterns) {
      const matches = text.match(pattern);
      if (matches) {
        for (const m of matches) {
          quotes.push(m);
          suspiciousPhrases.push(m);
        }
      }
    }
    const uniqueQuotes = uniqueStrings(quotes);
    if (uniqueQuotes.length > 0) {
      totalScore += rule.weight;
      detectedTactics.push({
        tactic: rule.tactic,
        severity: rule.severity,
        confidence: 'deterministic',
        description: rule.description,
        evidence_quotes: uniqueQuotes.slice(0, 6),
      });
      indicators.push(`${rule.tactic} tactic detected (${uniqueQuotes.slice(0, 3).join(', ')})`);
    }
  }

  // 3. Organization / Brand Mentions (Hypothesis links if combined with external domains/UPI)
  const lower = text.toLowerCase();
  for (const brand of IMPERSONATED_BRANDS) {
    if (lower.includes(brand)) {
      const orgName = brand.toUpperCase();
      const orgId = addEntity('organization', orgName, 'unknown', brand);
      if (urlMatches.length > 0 || upiMatches.length > 0 || pureEmails.length > 0) {
        relationships.push({
          id: `rel-${relationships.length + 1}`,
          source_id: rootId,
          target_id: orgId,
          relation: 'claims_affiliation_with',
          basis: 'hypothesis',
          evidence_note: `Text mentions "${orgName}" alongside unverified external links/handles. Affiliation is NOT confirmed.`,
        });
        unverifiedHypotheses.push(
          `The message references "${orgName}", which may indicate brand impersonation if the sender domain/handle is not officially owned by ${orgName}.`
        );
      }
    }
  }

  // Cap score between 0 and 100
  const risk_score = Math.min(100, Math.max(0, totalScore));
  const risk_level = classifyScore(risk_score);

  // Build title
  const cleanPreview = text.replace(/\s+/g, ' ').slice(0, 56);
  const title =
    mode === 'url'
      ? `URL Scan: ${urlMatches[0] || cleanPreview}`
      : `${mode.toUpperCase()} Scan: ${cleanPreview}${text.length > 56 ? '...' : ''}`;

  // Summary
  const summary =
    risk_score >= 75
      ? `Critical threat indicators detected (${detectedTactics.length} manipulation tactics, ${findings.length} structural findings). Do not interact with links, attachments, or payment requests.`
      : risk_score >= 50
      ? `High-risk scam patterns identified (${detectedTactics.length} tactics, ${indicators.length} indicators). Treat as hostile until independently verified.`
      : risk_score >= 25
      ? `Moderate suspicious signals observed. Verify sender identity through an official channel before proceeding.`
      : `Low deterministic risk detected based on available patterns. Continue exercising standard verification hygiene.`;

  // Recommended actions
  const recommended_actions: string[] = [];
  if (risk_score >= 50) {
    recommended_actions.push('Do not click any embedded links, scan QR codes, or download attachments.');
    recommended_actions.push('Never share OTPs, UPI PINs, passwords, CVV, or banking credentials.');
    recommended_actions.push('Verify the claim directly by calling the official number on the back of your card or visiting the official website manually.');
  }
  if (upiMatches.length > 0) {
    recommended_actions.push('Do not approve any UPI collect request or send money to unverified personal handles.');
  }
  if (detectedTactics.some((t) => t.tactic === 'Social Engineering')) {
    recommended_actions.push('Never install screen-sharing apps (AnyDesk, TeamViewer, QuickSupport) at a caller or sender’s request.');
  }
  if (recommended_actions.length === 0) {
    recommended_actions.push('No high-severity indicators matched, but always double-check the sender domain before sharing sensitive data.');
  }

  return {
    title,
    risk_level,
    risk_score,
    summary,
    deterministic_findings: findings,
    ai_explanation: null,
    unverified_hypotheses: uniqueStrings(unverifiedHypotheses),
    suspicious_phrases: uniqueStrings(suspiciousPhrases),
    suspicious_indicators: uniqueStrings(indicators),
    detected_tactics: detectedTactics,
    extracted_entities: entities,
    entity_relationships: relationships,
    recommended_actions,
  };
}

/**
 * Enriches a deterministic scan result with an optional Gemini free-tier explanation.
 * Never fails the scan if Gemini is unconfigured or quota-exhausted.
 */
export async function enrichWithGemini(
  mode: ScanMode,
  rawInput: string,
  deterministic: ScanAnalysisResult
): Promise<{ ai_explanation: string | null; ai_status: 'ok' | 'unconfigured' | 'quota_exhausted' | 'error' }> {
  const prompt = [
    'You are ScamShield AI, a concise cybersecurity analyst.',
    `Analyze this ${mode} submission. Deterministic score: ${deterministic.risk_score}/100 (${deterministic.risk_level}).`,
    `Detected tactics: ${deterministic.detected_tactics.map((t) => t.tactic).join(', ') || 'None'}.`,
    `Indicators: ${deterministic.suspicious_indicators.slice(0, 6).join('; ') || 'None'}.`,
    'Provide a 3-4 sentence objective explanation of why this submission is risky or safe, clearly distinguishing confirmed structural facts from unverified possibilities. Never ask for OTPs, passwords, or PINs.',
    `Submission:\n"""\n${rawInput.slice(0, 1500)}\n"""`,
  ].join('\n');

  // 1. Try Supabase Edge Function first if available
  try {
    const { data, error } = await supabase.functions.invoke('analyze-scam', {
      body: { mode, prompt },
    });
    if (!error && data?.explanation) {
      return { ai_explanation: String(data.explanation), ai_status: 'ok' };
    }
  } catch {
    // Edge function not deployed; fall through to optional client key
  }

  // 2. Fallback to VITE_GEMINI_API_KEY if configured
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!apiKey) {
    return { ai_explanation: null, ai_status: 'unconfigured' };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 280 },
        }),
      }
    );

    if (res.status === 429) {
      return { ai_explanation: null, ai_status: 'quota_exhausted' };
    }
    if (!res.ok) {
      return { ai_explanation: null, ai_status: 'error' };
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      return { ai_explanation: String(text).trim(), ai_status: 'ok' };
    }
    return { ai_explanation: null, ai_status: 'error' };
  } catch {
    return { ai_explanation: null, ai_status: 'error' };
  }
}
