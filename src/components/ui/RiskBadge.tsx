import { AlertOctagon, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { RiskLevel } from '../../types/database';

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  size?: 'sm' | 'md';
}

const RISK_CONFIG: Record<
  RiskLevel,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  low: {
    label: 'Low Risk',
    classes: 'bg-success-container/60 text-on-success-container border-success/40',
    Icon: CheckCircle2,
  },
  medium: {
    label: 'Medium Risk',
    classes: 'bg-warning-container/60 text-on-warning-container border-warning/40',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High Risk',
    classes: 'bg-tertiary-container/60 text-on-tertiary-container border-tertiary/40',
    Icon: ShieldAlert,
  },
  critical: {
    label: 'Critical Risk',
    classes: 'bg-error-container/70 text-on-error-container border-error/40',
    Icon: AlertOctagon,
  },
};

export function RiskBadge({ level, score, size = 'sm' }: RiskBadgeProps) {
  const { label, classes, Icon } = RISK_CONFIG[level] ?? RISK_CONFIG.low;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-label font-bold tabular-nums ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
      {typeof score === 'number' && <span className="opacity-85">({score}/100)</span>}
    </span>
  );
}
