import React from 'react';
import { type LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="glass rounded-2xl p-10 flex flex-col items-center justify-center text-center">
      <div className="h-14 w-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-4">
        <Icon className="h-7 w-7 text-violet-300" />
      </div>
      <h3 className="text-base font-semibold font-display text-white">{title}</h3>
      <p className="text-sm text-slate-400 max-w-sm mt-1.5 mb-5">{description}</p>
      {action}
    </div>
  );
}
