import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-surface-container-low border border-outline-variant rounded-md">
      <div className="w-11 h-11 rounded-md bg-surface-container-high border border-outline-variant flex items-center justify-center text-outline mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-title text-[15px] font-semibold text-on-surface mb-1">{title}</h3>
      <p className="text-[13px] text-on-surface-variant max-w-md mb-4">{description}</p>
      {action}
    </div>
  );
}
