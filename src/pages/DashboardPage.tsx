import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertOctagon,
  Bell,
  CheckCircle2,
  FileImage,
  FileSearch,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { ActivityLog, AppNotification, InvestigationReport, Scan, ScanUpload } from '../types/database';
import { RiskBadge } from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/EmptyState';

export function DashboardPage() {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const uid = user!.id;
      const [scansRes, reportsRes, uploadsRes, notifRes, activityRes] = await Promise.all([
        supabase.from('scans').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase
          .from('investigation_reports')
          .select('id, scan_id, risk_classification, risk_score, summary, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase.from('scan_uploads').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', uid).eq('is_read', false),
        supabase.from('activity_logs').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(8),
      ]);

      return {
        scans: (scansRes.data || []) as Scan[],
        reports: (reportsRes.data || []) as Pick<
          InvestigationReport,
          'id' | 'scan_id' | 'risk_classification' | 'risk_score' | 'summary' | 'created_at'
        >[],
        uploads: (uploadsRes.data || []) as ScanUpload[],
        unreadNotifications: (notifRes.data || []) as AppNotification[],
        activities: (activityRes.data || []) as ActivityLog[],
      };
    },
  });

  const scans = data?.scans ?? [];
  const reports = data?.reports ?? [];
  const uploads = data?.uploads ?? [];
  const unreadCount = data?.unreadNotifications.length ?? 0;
  const activities = data?.activities ?? [];

  const totalScans = scans.length;
  const criticalScans = scans.filter((s) => s.risk_level === 'critical').length;
  const highScans = scans.filter((s) => s.risk_level === 'high').length;
  const mediumScans = scans.filter((s) => s.risk_level === 'medium').length;
  const lowScans = scans.filter((s) => s.risk_level === 'low').length;

  const pct = (count: number) => (totalScans === 0 ? 0 : Math.round((count / totalScans) * 100));

  const scanMap = new Map(scans.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Threat Dashboard
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Live workspace metrics calculated strictly from your authenticated records.
          </p>
        </div>
        <Link
          to="/scanner"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 transition-colors"
        >
          <Radar className="w-4 h-4" />
          <span>Run verification</span>
        </Link>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant">
          <div className="flex items-center justify-between text-outline text-[12px] font-bold mb-2">
            <span>Total Scans</span>
            <Radar className="w-4 h-4 text-primary" />
          </div>
          <div className="font-display text-2xl font-semibold text-on-surface tabular-nums">
            {isLoading ? '—' : totalScans}
          </div>
          <p className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            {uploads.length} uploaded files &bull; {unreadCount} unread alerts
          </p>
        </div>

        <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant">
          <div className="flex items-center justify-between text-outline text-[12px] font-bold mb-2">
            <span>Critical Risk Scans</span>
            <AlertOctagon className="w-4 h-4 text-error" />
          </div>
          <div className="font-display text-2xl font-semibold text-error tabular-nums">
            {isLoading ? '—' : criticalScans}
          </div>
          <p className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            {pct(criticalScans)}% of total scans
          </p>
        </div>

        <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant">
          <div className="flex items-center justify-between text-outline text-[12px] font-bold mb-2">
            <span>High Risk Scans</span>
            <ShieldAlert className="w-4 h-4 text-tertiary" />
          </div>
          <div className="font-display text-2xl font-semibold text-tertiary tabular-nums">
            {isLoading ? '—' : highScans}
          </div>
          <p className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            {pct(highScans)}% of total scans
          </p>
        </div>

        <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant">
          <div className="flex items-center justify-between text-outline text-[12px] font-bold mb-2">
            <span>Low Risk Scans</span>
            <CheckCircle2 className="w-4 h-4 text-success" />
          </div>
          <div className="font-display text-2xl font-semibold text-success tabular-nums">
            {isLoading ? '—' : lowScans}
          </div>
          <p className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            {pct(lowScans)}% of total scans
          </p>
        </div>
      </div>

      {/* Risk Distribution + Workspace Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-[15px] font-semibold text-on-surface">
              Risk Distribution
            </h2>
            <span className="text-[12px] text-outline tabular-nums">
              {totalScans} total verified artifacts
            </span>
          </div>

          {totalScans === 0 ? (
            <p className="text-[13px] text-on-surface-variant py-6">
              No scans recorded yet. Run your first scan to populate risk distribution metrics.
            </p>
          ) : (
            <div className="space-y-3">
              {[
                { label: 'Critical (75–100)', count: criticalScans, color: 'bg-error' },
                { label: 'High (50–74)', count: highScans, color: 'bg-tertiary' },
                { label: 'Medium (25–49)', count: mediumScans, color: 'bg-warning' },
                { label: 'Low (0–24)', count: lowScans, color: 'bg-success' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-[12px] tabular-nums">
                    <span className="text-on-surface-variant font-bold">{row.label}</span>
                    <span className="text-on-surface">
                      {row.count} ({pct(row.count)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                    <div
                      className={`h-full ${row.color}`}
                      style={{ width: `${pct(row.count)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Uploaded Files & Unread Notifications */}
        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-4">
          <h2 className="font-title text-[15px] font-semibold text-on-surface">
            Workspace Assets
          </h2>
          <div className="space-y-2.5">
            <Link
              to="/notifications"
              className="flex items-center justify-between p-3 rounded bg-surface-container border border-outline-variant hover:border-primary transition-colors"
            >
              <span className="flex items-center gap-2.5 text-[13px] font-bold text-on-surface">
                <Bell className="w-4 h-4 text-primary" />
                <span>Unread notifications</span>
              </span>
              <span className="text-[13px] font-bold tabular-nums text-primary">{unreadCount}</span>
            </Link>

            <div className="flex items-center justify-between p-3 rounded bg-surface-container border border-outline-variant">
              <span className="flex items-center gap-2.5 text-[13px] font-bold text-on-surface">
                <FileImage className="w-4 h-4 text-primary" />
                <span>Private uploaded files</span>
              </span>
              <span className="text-[13px] font-bold tabular-nums text-on-surface">
                {uploads.length}
              </span>
            </div>

            {uploads.slice(0, 3).map((u) => (
              <div
                key={u.id}
                className="px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-between text-[12px]"
              >
                <span className="font-mono text-on-surface-variant truncate max-w-[180px]">
                  {u.file_name}
                </span>
                <span className="text-outline tabular-nums">
                  {(u.file_size / 1024).toFixed(0)} KB
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Investigations & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-md p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-title text-[15px] font-semibold text-on-surface">
              Recent Investigations
            </h2>
            <Link to="/reports" className="text-[12px] font-bold text-primary hover:underline">
              View all reports
            </Link>
          </div>
          {reports.length === 0 ? (
            <EmptyState
              icon={FileSearch}
              title="No investigations yet"
              description="Submit a suspicious message, URL, email, or screenshot in the Scanner to create your first investigation."
              action={
                <Link
                  to="/scanner"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-primary-container text-on-primary-container text-[13px] font-bold"
                >
                  <Radar className="w-4 h-4" />
                  <span>Start first scan</span>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-outline-variant">
              {reports.map((rep) => {
                const scan = scanMap.get(rep.scan_id);
                return (
                  <Link
                    key={rep.id}
                    to={`/reports/${rep.id}`}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-surface-container px-2 -mx-2 rounded transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-on-surface truncate">
                        {scan?.title || 'Investigation Report'}
                      </p>
                      <p className="text-[12px] text-outline truncate">{rep.summary}</p>
                    </div>
                    <RiskBadge level={rep.risk_classification} score={rep.risk_score} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-surface-container-low border border-outline-variant rounded-md p-5">
          <h2 className="font-title text-[15px] font-semibold text-on-surface mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            <span>Recent Activity</span>
          </h2>
          {activities.length === 0 ? (
            <p className="text-[13px] text-outline">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {activities.map((act) => (
                <li key={act.id} className="text-[12px] border-l-2 border-outline-variant pl-3">
                  <p className="font-bold text-on-surface">{act.action}</p>
                  {act.details && <p className="text-on-surface-variant truncate">{act.details}</p>}
                  <p className="text-outline tabular-nums mt-0.5">
                    {new Date(act.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
