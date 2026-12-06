import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Dna,
  HelpCircle,
  Network,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { InvestigationReport, Scan, ScanUpload } from '../types/database';
import { RiskBadge } from '../components/ui/RiskBadge';

type FullReport = InvestigationReport & {
  scans: (Scan & { scan_uploads: ScanUpload | null }) | null;
};

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [signedImageUrl, setSignedImageUrl] = useState<string | null>(null);
  const [deletingUpload, setDeletingUpload] = useState(false);

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['report', user?.id, id],
    enabled: Boolean(user?.id && id),
    queryFn: async () => {
      const { data, error: fetchErr } = await supabase
        .from('investigation_reports')
        .select('*, scans(*, scan_uploads(*))')
        .eq('id', id!)
        .eq('user_id', user!.id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      return (data as FullReport | null) ?? null;
    },
  });

  useEffect(() => {
    const storagePath = report?.scans?.scan_uploads?.storage_path;
    if (!storagePath) {
      setSignedImageUrl(null);
      return;
    }

    let cancelled = false;
    supabase.storage
      .from('scan-uploads')
      .createSignedUrl(storagePath, 300)
      .then(({ data }) => {
        if (!cancelled && data?.signedUrl) {
          setSignedImageUrl(data.signedUrl);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [report?.scans?.scan_uploads?.storage_path]);

  const handleDeleteUpload = async () => {
    const upload = report?.scans?.scan_uploads;
    if (!upload || !user?.id) return;
    setDeletingUpload(true);
    try {
      await supabase.storage.from('scan-uploads').remove([upload.storage_path]);
      await supabase.from('scan_uploads').delete().eq('id', upload.id).eq('user_id', user.id);
      setSignedImageUrl(null);
      await qc.invalidateQueries({ queryKey: ['report', user.id, id] });
      await qc.invalidateQueries({ queryKey: ['uploads', user.id] });
    } finally {
      setDeletingUpload(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-on-surface-variant">Loading investigation report...</div>;
  }

  if (error || !report) {
    return (
      <div className="bg-surface-container-low border border-outline-variant rounded-md p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-error mx-auto" />
        <h2 className="font-headline text-lg font-semibold text-on-surface">
          Report not found or access denied
        </h2>
        <p className="text-[13px] text-on-surface-variant">
          This report does not exist in your workspace.
        </p>
        <Link
          to="/reports"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-[13px] font-bold text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" /> Back to reports
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-[12px] font-bold text-primary hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All investigation reports
          </Link>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            {report.scans?.title || 'Investigation Report'}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[12px] text-outline tabular-nums">
            <RiskBadge level={report.risk_classification} score={report.risk_score} size="md" />
            <span>Mode: {report.scans?.mode?.toUpperCase()}</span>
            <span>Generated: {new Date(report.created_at).toLocaleString()}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate(`/assistant?reportId=${report.id}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 transition-colors cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>Ask Security Assistant</span>
          </button>
          <Link
            to={`/scam-dna?reportId=${report.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container border border-outline-variant text-[13px] font-bold text-on-surface hover:bg-surface-container-high"
          >
            <Dna className="w-4 h-4 text-primary" />
            <span>View Scam DNA</span>
          </Link>
          <Link
            to={`/trustgraph?reportId=${report.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container border border-outline-variant text-[13px] font-bold text-on-surface hover:bg-surface-container-high"
          >
            <Network className="w-4 h-4 text-primary" />
            <span>View TrustGraph</span>
          </Link>
        </div>
      </div>

      {/* Summary */}
      <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
        <h2 className="font-title text-[15px] font-semibold text-on-surface mb-2">
          Executive Summary
        </h2>
        <p className="text-[14px] text-on-surface-variant leading-relaxed">{report.summary}</p>
      </div>

      {/* Evidence vs AI vs Hypotheses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Deterministic Findings */}
        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>Confirmed Deterministic Findings</span>
            </h2>
            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-success-container/50 text-on-success-container">
              Rule-Verified
            </span>
          </div>
          {report.deterministic_findings.length === 0 ? (
            <p className="text-[13px] text-outline">No structural anomalies matched deterministic rules.</p>
          ) : (
            <ul className="space-y-2.5">
              {report.deterministic_findings.map((f) => (
                <li key={f.id} className="p-3 rounded bg-surface-container border border-outline-variant">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[13px] font-bold text-on-surface">{f.title}</span>
                    <span className="text-[11px] font-mono text-outline">{f.category}</span>
                  </div>
                  <p className="text-[12px] text-on-surface-variant">{f.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* AI Explanation + Unverified Hypotheses */}
        <div className="space-y-4">
          <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
                <Bot className="w-4 h-4 text-primary" />
                <span>AI-Generated Explanation</span>
              </h2>
              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container">
                AI Context
              </span>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              {report.ai_explanation ||
                'AI explanation is unavailable (Gemini free-tier key not configured or quota exhausted). Deterministic findings above remain 100% intact.'}
            </p>
          </div>

          <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-warning" />
                <span>Unverified Hypotheses</span>
              </h2>
              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-warning-container/60 text-on-warning-container">
                Unconfirmed
              </span>
            </div>
            {report.unverified_hypotheses.length === 0 ? (
              <p className="text-[13px] text-outline">No unverified hypotheses generated for this scan.</p>
            ) : (
              <ul className="list-disc pl-5 space-y-1.5 text-[13px] text-on-surface-variant">
                {report.unverified_hypotheses.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Suspicious Phrases, Indicators & Recommended Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
          <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">
            Suspicious Phrases
          </h2>
          {report.suspicious_phrases.length === 0 ? (
            <p className="text-[13px] text-outline">None flagged.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {report.suspicious_phrases.map((phrase, idx) => (
                <span
                  key={idx}
                  className="px-2 py-1 rounded bg-error-container/40 border border-error/30 text-[12px] font-mono text-on-error-container"
                >
                  &ldquo;{phrase}&rdquo;
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
          <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">
            Suspicious Indicators
          </h2>
          {report.suspicious_indicators.length === 0 ? (
            <p className="text-[13px] text-outline">No indicators detected.</p>
          ) : (
            <ul className="space-y-1.5 text-[13px] text-on-surface-variant">
              {report.suspicious_indicators.map((ind, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-1" />
                  <span>{ind}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
          <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">
            Recommended Actions
          </h2>
          <ul className="space-y-2 text-[13px] text-on-surface-variant">
            {report.recommended_actions.map((act, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-1" />
                <span>{act}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Private Screenshot Upload if present */}
      {report.scans?.scan_uploads && (
        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-title text-[15px] font-semibold text-on-surface">
                Private Screenshot Evidence
              </h2>
              <p className="text-[12px] text-outline font-mono">
                {report.scans.scan_uploads.file_name} • Short-lived signed URL (5 min)
              </p>
            </div>
            <button
              type="button"
              onClick={handleDeleteUpload}
              disabled={deletingUpload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-error-container/50 border border-error/40 text-on-error-container text-[12px] font-bold hover:bg-error-container cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deletingUpload ? 'Deleting...' : 'Delete upload'}</span>
            </button>
          </div>
          {signedImageUrl && (
            <img
              src={signedImageUrl}
              alt="Private scan screenshot"
              className="max-h-72 rounded border border-outline-variant object-contain bg-surface-container-lowest"
            />
          )}
        </div>
      )}

      {/* Raw Input */}
      <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
        <h2 className="font-title text-[15px] font-semibold text-on-surface mb-2">
          Submitted Artifact Content
        </h2>
        <pre className="p-3 rounded bg-surface-container-lowest border border-outline-variant text-[12px] font-mono text-on-surface-variant whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
          {report.scans?.raw_input}
        </pre>
      </div>
    </div>
  );
}
