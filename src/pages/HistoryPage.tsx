import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, History, Radar, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { RiskLevel, Scan, ScanMode } from '../types/database';
import { RiskBadge } from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/EmptyState';

type ScanWithReport = Scan & {
  investigation_reports: { id: string }[];
};

export function HistoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [modeFilter, setModeFilter] = useState<ScanMode | 'all'>('all');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'all'>('all');

  const { data: scans = [], isLoading } = useQuery({
    queryKey: ['scans', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scans')
        .select('*, investigation_reports(id)')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as ScanWithReport[];
    },
  });

  const handleDeleteScan = async (scanId: string) => {
    if (!user?.id) return;
    await supabase.from('scans').delete().eq('id', scanId).eq('user_id', user.id);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['scans', user.id] }),
      qc.invalidateQueries({ queryKey: ['dashboard', user.id] }),
      qc.invalidateQueries({ queryKey: ['reports', user.id] }),
    ]);
  };

  const filtered = scans.filter((s) => {
    if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
    if (riskFilter !== 'all' && s.risk_level !== riskFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.raw_input.toLowerCase().includes(q) ||
        s.mode.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">Scan History</h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Chronological log of all verifications executed in your workspace.
          </p>
        </div>
        <Link
          to="/scanner"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600"
        >
          <Radar className="w-4 h-4" />
          <span>New scan</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, URL, phone, or content..."
            className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as ScanMode | 'all')}
          className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
        >
          <option value="all">All modes</option>
          <option value="text">Text</option>
          <option value="url">URL</option>
          <option value="email">Email</option>
          <option value="screenshot">Screenshot</option>
        </select>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value as RiskLevel | 'all')}
          className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
        >
          <option value="all">All risk levels</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-on-surface-variant">Loading scan history...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title={scans.length === 0 ? 'No scans recorded yet' : 'No matching scans'}
          description={
            scans.length === 0
              ? 'Your workspace is empty. Run a scan to see it recorded here.'
              : 'Try clearing your search or filter criteria.'
          }
        />
      ) : (
        <div className="bg-surface-container-low border border-outline-variant rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container text-[11px] font-bold uppercase tracking-wider text-outline">
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Risk Verdict</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant text-[13px]">
                {filtered.map((s) => {
                  const reportId = s.investigation_reports?.[0]?.id;
                  return (
                    <tr key={s.id} className="hover:bg-surface-container transition-colors">
                      <td className="py-3 px-4 font-bold text-on-surface max-w-xs truncate">
                        {s.title}
                      </td>
                      <td className="py-3 px-4 uppercase font-mono text-[11px] text-on-surface-variant">
                        {s.mode}
                      </td>
                      <td className="py-3 px-4">
                        <RiskBadge level={s.risk_level} score={s.risk_score} />
                      </td>
                      <td className="py-3 px-4 tabular-nums text-[12px] text-outline">
                        {new Date(s.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          {reportId && (
                            <Link
                              to={`/reports/${reportId}`}
                              className="inline-flex items-center gap-1 text-primary font-bold hover:underline"
                            >
                              <span>Report</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteScan(s.id)}
                            title="Delete scan"
                            className="text-outline hover:text-error cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
