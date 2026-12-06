import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Dna, Quote, Radar, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { DetectedTactic, InvestigationReport, Scan, TacticName } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

type ReportWithScan = InvestigationReport & { scans: Scan | null };

const ALL_TACTICS: { name: TacticName; summary: string }[] = [
  { name: 'Urgency', summary: 'Artificial deadlines or countdowns designed to prevent verification.' },
  { name: 'Fear', summary: 'Threats of account freeze, legal action, arrest, or financial loss.' },
  { name: 'Authority Impersonation', summary: 'Masquerading as banks, regulators, police, tax, or couriers.' },
  { name: 'Financial Incentives', summary: 'Fake refunds, cashbacks, lotteries, or high-paying remote jobs.' },
  { name: 'Emotional Manipulation', summary: 'Exploiting panic, empathy, or secrecy to bypass scrutiny.' },
  { name: 'Credential Harvesting', summary: 'Soliciting OTPs, UPI PINs, CVVs, passwords, or KYC links.' },
  { name: 'Social Engineering', summary: 'Pushing screen-sharing apps (AnyDesk/TeamViewer) or APK installs.' },
];

export function ScamDnaPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialReportId = searchParams.get('reportId') || 'all';
  const [selectedReportId, setSelectedReportId] = useState<string>(initialReportId);

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['reports', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('investigation_reports')
        .select('*, scans(*)')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as ReportWithScan[];
    },
  });

  const activeReports = useMemo(() => {
    if (selectedReportId === 'all') return reports;
    return reports.filter((r) => r.id === selectedReportId);
  }, [reports, selectedReportId]);

  const tacticMap = useMemo(() => {
    const map = new Map<TacticName, { count: number; items: (DetectedTactic & { reportTitle: string; reportId: string })[] }>();
    for (const r of activeReports) {
      for (const t of r.detected_tactics || []) {
        const entry = map.get(t.tactic) ?? { count: 0, items: [] };
        entry.count += 1;
        entry.items.push({
          ...t,
          reportTitle: r.scans?.title || 'Investigation Report',
          reportId: r.id,
        });
        map.set(t.tactic, entry);
      }
    }
    return map;
  }, [activeReports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">Scam DNA</h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Behavioral manipulation taxonomy with exact evidence quotes extracted from your scans.
          </p>
        </div>

        {reports.length > 0 && (
          <select
            value={selectedReportId}
            onChange={(e) => setSelectedReportId(e.target.value)}
            className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none max-w-xs"
          >
            <option value="all">All workspace reports ({reports.length})</option>
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.scans?.title || r.id.slice(0, 8)}
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-on-surface-variant">Analyzing Scam DNA...</div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={Dna}
          title="No Scam DNA profiles yet"
          description="Run a scan in the Scam Scanner to profile manipulation tactics and supporting quote evidence."
          action={
            <Link
              to="/scanner"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold"
            >
              <Radar className="w-4 h-4" />
              <span>Run first scan</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ALL_TACTICS.map((meta) => {
            const match = tacticMap.get(meta.name);
            const detected = Boolean(match && match.count > 0);
            return (
              <div
                key={meta.name}
                className={`p-5 rounded-md border space-y-3 ${
                  detected
                    ? 'bg-surface-container-low border-tertiary/50'
                    : 'bg-surface-container-low border-outline-variant opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
                      <ShieldAlert
                        className={`w-4 h-4 ${detected ? 'text-tertiary' : 'text-outline'}`}
                      />
                      <span>{meta.name}</span>
                    </h2>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">{meta.summary}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold tabular-nums shrink-0 ${
                      detected
                        ? 'bg-tertiary-container/60 text-on-tertiary-container'
                        : 'bg-surface-container-high text-outline'
                    }`}
                  >
                    {match?.count ?? 0} match{(match?.count ?? 0) === 1 ? '' : 'es'}
                  </span>
                </div>

                {match && match.items.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-outline-variant">
                    {match.items.map((item, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-surface-container border border-outline-variant">
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                          <Link
                            to={`/reports/${item.reportId}`}
                            className="font-bold text-primary hover:underline truncate"
                          >
                            {item.reportTitle}
                          </Link>
                          <span className="uppercase text-outline">{item.severity}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {item.evidence_quotes.map((q, qIdx) => (
                            <span
                              key={qIdx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant text-[11px] font-mono text-on-surface"
                            >
                              <Quote className="w-3 h-3 text-tertiary" />
                              {q}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
