import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bot, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { AssistantMessage, InvestigationReport, Scan } from '../types/database';

type ReportWithScan = InvestigationReport & { scans: Scan | null };

function generateStaticSafetyReply(prompt: string, report: ReportWithScan | null): string {
  const lower = prompt.toLowerCase();
  const baseSafety =
    'Security Reminder: ScamShield AI will never ask for your OTP, password, UPI PIN, MPIN, or CVV.';

  if (report && (lower.includes('report') || lower.includes('this') || lower.includes('why') || lower.includes('explain'))) {
    const tactics = report.detected_tactics.map((t) => t.tactic).join(', ') || 'none detected';
    return [
      `Report Context (${report.scans?.title || 'Selected Investigation'}):`,
      `• Risk Verdict: ${report.risk_classification.toUpperCase()} (${report.risk_score}/100)`,
      `• Detected Tactics: ${tactics}`,
      `• Summary: ${report.summary}`,
      `• Recommended Next Steps: ${report.recommended_actions.slice(0, 2).join(' ')}`,
      baseSafety,
    ].join('\n');
  }

  if (lower.includes('upi') || lower.includes('payment') || lower.includes('qr') || lower.includes('collect')) {
    return [
      'UPI Fraud Safety Guidance:',
      '1. Receiving money via UPI NEVER requires entering your UPI PIN or scanning a QR code.',
      '2. Decline any unexpected "Collect Request" from unknown handles.',
      '3. Verify merchant or person identity through an official channel before sending funds.',
      baseSafety,
    ].join('\n');
  }

  if (lower.includes('job') || lower.includes('work from home') || lower.includes('task') || lower.includes('salary')) {
    return [
      'Fake Job Offer Red Flags:',
      '1. Legitimate employers never ask you to pay a registration, training, or equipment fee.',
      '2. Beware of offers sent via WhatsApp/Telegram promising high daily payouts for liking videos or rating apps.',
      '3. Verify the recruiter’s email domain against the company’s official careers page.',
      baseSafety,
    ].join('\n');
  }

  if (lower.includes('url') || lower.includes('link') || lower.includes('domain') || lower.includes('phish')) {
    return [
      'URL & Phishing Verification Steps:',
      '1. Check the exact root domain before the first "/" (e.g., login-sbi.xyz is NOT sbi.co.in).',
      '2. Avoid clicking shortened links (bit.ly, tinyurl) in urgent SMS or email alerts.',
      '3. Open a fresh browser tab and type the official website address manually.',
      baseSafety,
    ].join('\n');
  }

  return [
    'Safe Next Steps:',
    '1. Do not click links, download APKs, or share screen access (AnyDesk/TeamViewer).',
    '2. Verify the claim independently using the official app or helpline number.',
    '3. If you already shared banking credentials or approved a fraudulent transfer, contact your bank immediately and report at cybercrime.gov.in (or 1930 in India).',
    baseSafety,
  ].join('\n');
}

export function AssistantPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialReportId = searchParams.get('reportId') || '';

  const [selectedReportId, setSelectedReportId] = useState<string>(initialReportId);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);

  const { data: reports = [] } = useQuery({
    queryKey: ['reports', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('investigation_reports')
        .select('*, scans(*)')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });
      return (data || []) as ReportWithScan[];
    },
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['assistant-messages', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('assistant_messages')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: true });
      return (data || []) as AssistantMessage[];
    },
  });

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || null,
    [reports, selectedReportId]
  );

  const askGeminiOrFallback = async (
    userText: string,
    reportCtx: ReportWithScan | null
  ): Promise<{ reply: string; source: 'gemini' | 'static'; notice: string | null }> => {
    const contextBlock = reportCtx
      ? `Active Investigation Report Context:\nTitle: ${reportCtx.scans?.title}\nRisk: ${reportCtx.risk_classification} (${reportCtx.risk_score}/100)\nSummary: ${reportCtx.summary}\nTactics: ${reportCtx.detected_tactics.map((t) => t.tactic).join(', ')}\nIndicators: ${reportCtx.suspicious_indicators.join('; ')}`
      : 'No specific report selected.';

    const systemPrompt = [
      'You are ScamShield Security Assistant.',
      'Help the user understand suspicious messages, URLs, investigation reports, Scam DNA findings, UPI fraud safety, phishing, and fake job offers.',
      'CRITICAL SAFETY RULE: NEVER ask the user for OTPs, passwords, UPI PINs, CVVs, or banking credentials.',
      'Keep responses concise, structured, and practical.',
      contextBlock,
    ].join('\n\n');

    // 1. Try Supabase Edge Function
    try {
      const { data, error } = await supabase.functions.invoke('security-assistant', {
        body: { systemPrompt, userMessage: userText },
      });
      if (!error && data?.reply) {
        return { reply: String(data.reply), source: 'gemini', notice: null };
      }
    } catch {
      // Fall through to client key if configured
    }

    // 2. Try VITE_GEMINI_API_KEY
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
    if (!apiKey) {
      return {
        reply: generateStaticSafetyReply(userText, reportCtx),
        source: 'static',
        notice: 'Gemini API key is not configured. Using built-in static safety guidance.',
      };
    }

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nUser Question: ${userText}` }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 350 },
          }),
        }
      );

      if (res.status === 429) {
        return {
          reply: generateStaticSafetyReply(userText, reportCtx),
          source: 'static',
          notice: 'Gemini free-tier quota exhausted. Switched to static safety guidance.',
        };
      }

      if (!res.ok) {
        return {
          reply: generateStaticSafetyReply(userText, reportCtx),
          source: 'static',
          notice: 'Gemini service temporarily unavailable. Showing static safety guidance.',
        };
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return { reply: String(text).trim(), source: 'gemini', notice: null };
      }
    } catch {
      // Fall through to static
    }

    return {
      reply: generateStaticSafetyReply(userText, reportCtx),
      source: 'static',
      notice: 'Unable to reach Gemini API. Showing static safety guidance.',
    };
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !input.trim() || sending) return;

    const userText = input.trim();
    setInput('');
    setSending(true);
    setQuotaNotice(null);

    try {
      await supabase.from('assistant_messages').insert({
        report_id: activeReport?.id || null,
        role: 'user',
        content: userText,
        source: 'static',
      });

      const { reply, source, notice } = await askGeminiOrFallback(userText, activeReport);
      if (notice) setQuotaNotice(notice);

      await supabase.from('assistant_messages').insert({
        report_id: activeReport?.id || null,
        role: 'assistant',
        content: reply,
        source,
      });

      await qc.invalidateQueries({ queryKey: ['assistant-messages', user.id] });
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    if (!user?.id) return;
    await supabase.from('assistant_messages').delete().eq('user_id', user.id);
    await qc.invalidateQueries({ queryKey: ['assistant-messages', user.id] });
  };

  const quickPrompts = [
    'Explain this investigation report and its Scam DNA findings',
    'How do I stay safe from UPI collect request fraud?',
    'How can I spot a fake work-from-home job offer?',
    'How do I verify if a URL is a phishing link?',
  ];

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            ScamShield Security Assistant
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Contextual cybersecurity guidance. Never shares data across accounts and never asks for OTPs or PINs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedReportId}
            onChange={(e) => setSelectedReportId(e.target.value)}
            className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-[12px] text-on-surface max-w-[240px]"
          >
            <option value="">General security context</option>
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                Report: {r.scans?.title || r.id.slice(0, 8)}
              </option>
            ))}
          </select>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              title="Clear chat history"
              className="p-2 rounded bg-surface-container-low border border-outline-variant text-outline hover:text-error cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {quotaNotice && (
        <div className="p-3 rounded bg-warning-container/50 border border-warning/40 flex items-center gap-2 text-[12px] text-on-warning-container">
          <AlertTriangle className="w-4 h-4 shrink-0 text-warning" />
          <span>{quotaNotice}</span>
        </div>
      )}

      {/* Chat Thread */}
      <div className="bg-surface-container-low border border-outline-variant rounded-md flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <ShieldCheck className="w-8 h-8 text-primary mb-2" />
              <p className="font-title text-[15px] font-semibold text-on-surface mb-1">
                How can I help you verify a threat?
              </p>
              <p className="text-[12px] text-on-surface-variant max-w-md mb-4">
                Ask about a suspicious message, URL, Scam DNA tactic, UPI fraud, or select an investigation report above.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => setInput(qp)}
                    className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-[12px] text-on-surface-variant hover:text-on-surface hover:border-primary cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-md px-3.5 py-2.5 text-[13px] whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-surface-container border border-outline-variant text-on-surface'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary mb-1">
                      <Bot className="w-3.5 h-3.5" />
                      <span>
                        Security Assistant ({m.source === 'gemini' ? 'Gemini Free Tier' : 'Static Guidance'})
                      </span>
                    </div>
                  )}
                  {m.content}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-outline-variant flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a suspicious link, UPI request, or investigation report..."
            className="flex-1 px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
