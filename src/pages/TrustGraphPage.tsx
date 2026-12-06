import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Network, Radar } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { EntityType, InvestigationReport, Scan } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

type ReportWithScan = InvestigationReport & { scans: Scan | null };

const TYPE_COLORS: Record<EntityType, string> = {
  domain: '#B4C5FF',
  url: '#60A5FA',
  email: '#FFB77D',
  phone: '#FFB596',
  organization: '#62DF7D',
  payment_id: '#FFB4AB',
};

export function TrustGraphPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const paramReportId = searchParams.get('reportId');
  const [selectedId, setSelectedId] = useState<string>(paramReportId || '');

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

  const activeReport = useMemo(() => {
    if (reports.length === 0) return null;
    if (selectedId) {
      return reports.find((r) => r.id === selectedId) || reports[0];
    }
    return reports[0];
  }, [reports, selectedId]);

  const entities = activeReport?.extracted_entities ?? [];
  const relationships = activeReport?.entity_relationships ?? [];

  // Deterministic circular layout for SVG nodes
  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const cx = 360;
    const cy = 200;
    if (entities.length === 0) return map;

    entities.forEach((ent, idx) => {
      if (idx === 0) {
        map.set(ent.id, { x: cx, y: cy });
      } else {
        const angle = ((idx - 1) / Math.max(1, entities.length - 1)) * Math.PI * 2;
        const rx = 220;
        const ry = 135;
        map.set(ent.id, {
          x: cx + rx * Math.cos(angle),
          y: cy + ry * Math.sin(angle),
        });
      }
    });
    return map;
  }, [entities]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">TrustGraph</h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Entity relationship map connecting domains, URLs, emails, phones, organizations, and payment IDs. Solid lines are evidence-backed; dashed lines are unverified hypotheses.
          </p>
        </div>

        {reports.length > 0 && (
          <select
            value={activeReport?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none max-w-xs"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.scans?.title || r.id.slice(0, 8)}
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-on-surface-variant">Loading TrustGraph...</div>
      ) : !activeReport ? (
        <EmptyState
          icon={Network}
          title="No TrustGraph data yet"
          description="Run a scan containing URLs, emails, phone numbers, or UPI handles to map entity relationships."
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
        <div className="space-y-4">
          {/* SVG Graph Canvas */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-[11px] text-outline">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-5 h-0.5 bg-primary inline-block" /> Evidence-backed link
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-5 h-0.5 border-t-2 border-dashed border-warning inline-block" /> Unverified hypothesis
                </span>
              </div>
              <span className="tabular-nums">
                {entities.length} nodes &bull; {relationships.length} edges
              </span>
            </div>

            <svg viewBox="0 0 720 400" className="w-full min-w-[560px] h-[360px]">
              {relationships.map((rel) => {
                const s = positions.get(rel.source_id);
                const t = positions.get(rel.target_id);
                if (!s || !t) return null;
                const isHypothesis = rel.basis === 'hypothesis';
                const mx = (s.x + t.x) / 2;
                const my = (s.y + t.y) / 2;
                return (
                  <g key={rel.id}>
                    <line
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={isHypothesis ? '#FFB77D' : '#B4C5FF'}
                      strokeWidth={1.5}
                      strokeDasharray={isHypothesis ? '5 4' : undefined}
                      strokeOpacity={0.75}
                    />
                    <rect
                      x={mx - 48}
                      y={my - 9}
                      width={96}
                      height={18}
                      rx={4}
                      fill="#141B2B"
                      stroke="#434655"
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fill={isHypothesis ? '#FFB77D' : '#C3C6D7'}
                      fontSize="9"
                      fontFamily="Source Code Pro, monospace"
                    >
                      {rel.relation.slice(0, 16)}
                    </text>
                  </g>
                );
              })}

              {entities.map((ent) => {
                const pos = positions.get(ent.id);
                if (!pos) return null;
                const color = TYPE_COLORS[ent.type] || '#B4C5FF';
                const label = ent.value.length > 22 ? `${ent.value.slice(0, 20)}..` : ent.value;
                return (
                  <g key={ent.id} transform={`translate(${pos.x}, ${pos.y})`}>
                    <rect
                      x={-68}
                      y={-20}
                      width={136}
                      height={40}
                      rx={6}
                      fill="#191F2F"
                      stroke={color}
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={-4}
                      textAnchor="middle"
                      fill={color}
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="PT Sans, sans-serif"
                    >
                      {ent.type.toUpperCase()}
                    </text>
                    <text
                      x={0}
                      y={11}
                      textAnchor="middle"
                      fill="#DCE2F7"
                      fontSize="10"
                      fontFamily="Source Code Pro, monospace"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Relationship Evidence Table */}
          <div className="bg-surface-container-low border border-outline-variant rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant bg-surface-container">
              <h2 className="font-title text-[14px] font-semibold text-on-surface">
                Relationship Audit Log
              </h2>
            </div>
            {relationships.length === 0 ? (
              <p className="p-4 text-[13px] text-outline">
                Only a single root entity was extracted from this scan; no cross-entity edges exist.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant text-[12px]">
                {relationships.map((rel) => {
                  const src = entities.find((e) => e.id === rel.source_id);
                  const tgt = entities.find((e) => e.id === rel.target_id);
                  return (
                    <div key={rel.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-mono text-on-surface">
                          <span>{src?.value}</span>{' '}
                          <span className="text-primary font-bold">[{rel.relation}]</span>{' '}
                          <span>{tgt?.value}</span>
                        </div>
                        <p className="text-on-surface-variant">{rel.evidence_note}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 self-start ${
                          rel.basis === 'evidence'
                            ? 'bg-success-container/60 text-on-success-container'
                            : 'bg-warning-container/60 text-on-warning-container'
                        }`}
                      >
                        {rel.basis}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
