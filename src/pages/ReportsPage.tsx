import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileSearch, Radar } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { InvestigationReport, Scan } from '../types/database';
import { RiskBadge } from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/EmptyState';

type ReportWithScan = InvestigationReport & { scans: Scan | null };

export function ReportsPage() {
  const { user } = useAuth();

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Investigation Reports
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Detailed threat breakdowns separating verified structural evidence from AI explanations and hypotheses.
          </p>
        </div>
        <Link
          to="/scanner"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 transition-colors"
        >
          <Radar className="w-4 h-4" />
          <span>New scan</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-on-surface-variant">Loading reports...</div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No investigation reports yet"
          description="Run your first scan in the Scam Scanner to generate a structured investigation report."
          action={
            <Link
              to="/scanner"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold"
            >
              <Radar className="w-4 h-4" />
              <span>Open Scam Scanner</span>
            </Link>
          }
        />
      ) : (
        <div className="bg-surface-container-low border border-outline-variant rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container text-[11px] font-bold uppercase tracking-wider text-outline">
                  <th className="py-3 px-4">Scan / Artifact</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Verdict</th>
                  <th className="py-3 px-4">Tactics</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant text-[13px]">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-surface-container transition-colors">
                    <td className="py-3 px-4 font-bold text-on-surface max-w-xs truncate">
                      {rep.scans?.title || 'Investigation Report'}
                    </td>
                    <td className="py-3 px-4 uppercase font-mono text-[11px] text-on-surface-variant">
                      {rep.scans?.mode || 'text'}
                    </td>
                    <td className="py-3 px-4">
                      <RiskBadge level={rep.risk_classification} score={rep.risk_score} />
                    </td>
                    <td className="py-3 px-4 tabular-nums text-on-surface-variant">
                      {rep.detected_tactics?.length ?? 0} detected
                    </td>
                    <td className="py-3 px-4 tabular-nums text-outline text-[12px]">
                      {new Date(rep.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/reports/${rep.id}`}
                        className="inline-flex items-center gap-1 text-primary font-bold hover:underline"
                      >
                        <span>Inspect report</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
