import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  History,
  Bookmark,
  FileText,
  FolderKanban,
  Network,
  Archive,
  ArrowLeftRight,
  Edit3,
  Trash2,
  Eye,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatRelativeDate, formatShortDate } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import type { ActivityItem } from '@/types';

const ACTIVITY_META: Record<string, { icon: typeof History; color: string; bg: string }> = {
  resource_saved: { icon: Bookmark, color: '#a78bfa', bg: 'bg-violet-500/15 border-violet-400/30' },
  resource_updated: { icon: Edit3, color: '#38bdf8', bg: 'bg-sky-500/15 border-sky-400/30' },
  resource_archived: { icon: Archive, color: '#fbbf24', bg: 'bg-amber-500/15 border-amber-400/30' },
  resource_restored: { icon: Bookmark, color: '#34d399', bg: 'bg-emerald-500/15 border-emerald-400/30' },
  resource_deleted: { icon: Trash2, color: '#f87171', bg: 'bg-rose-500/15 border-rose-400/30' },
  resource_visited: { icon: Eye, color: '#60a5fa', bg: 'bg-blue-500/15 border-blue-400/30' },
  note_created: { icon: FileText, color: '#38bdf8', bg: 'bg-sky-500/15 border-sky-400/30' },
  note_updated: { icon: FileText, color: '#818cf8', bg: 'bg-indigo-500/15 border-indigo-400/30' },
  note_deleted: { icon: Trash2, color: '#f87171', bg: 'bg-rose-500/15 border-rose-400/30' },
  collection_created: { icon: FolderKanban, color: '#34d399', bg: 'bg-emerald-500/15 border-emerald-400/30' },
  collection_updated: { icon: FolderKanban, color: '#22d3ee', bg: 'bg-cyan-500/15 border-cyan-400/30' },
  collection_deleted: { icon: Trash2, color: '#f87171', bg: 'bg-rose-500/15 border-rose-400/30' },
  relationship_added: { icon: Network, color: '#c084fc', bg: 'bg-purple-500/15 border-purple-400/30' },
  relationship_removed: { icon: Network, color: '#94a3b8', bg: 'bg-slate-500/15 border-slate-400/30' },
  import_completed: { icon: ArrowLeftRight, color: '#34d399', bg: 'bg-emerald-500/15 border-emerald-400/30' },
  export_completed: { icon: ArrowLeftRight, color: '#38bdf8', bg: 'bg-sky-500/15 border-sky-400/30' },
};

export function TimelinePage() {
  const [type, setType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);

  const { data, isLoading } = useQuery({
    queryKey: ['activities', params.toString()],
    queryFn: () => apiRequest<{ activities: ActivityItem[] }>(`/api/activities?${params.toString()}`),
  });

  const activities = data?.activities || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <History className="h-7 w-7 text-violet-300" />
          Activity Timeline
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          A chronological journal of your learning and knowledge-building journey.
        </p>
      </div>

      {/* Filters */}
      <div className="glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="label-text">Activity Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className="input-field text-xs py-2">
            <option value="" className="bg-[#090f24]">All activities</option>
            <option value="resources" className="bg-[#090f24]">Resources</option>
            <option value="notes" className="bg-[#090f24]">Notes</option>
            <option value="collections" className="bg-[#090f24]">Collections</option>
            <option value="relationships" className="bg-[#090f24]">Connections</option>
            <option value="resource_archived" className="bg-[#090f24]">Archived</option>
          </select>
        </div>
        <div>
          <label className="label-text">From Date</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field text-xs py-2" />
        </div>
        <div>
          <label className="label-text">To Date</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field text-xs py-2" />
        </div>
      </div>

      {/* Timeline list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-16 glass rounded-2xl animate-pulse" />)}
        </div>
      ) : activities.length === 0 ? (
        <EmptyState
          icon={History}
          title="No matching activity"
          description="Try clearing your date or type filters, or save a new resource to start tracking."
        />
      ) : (
        <div className="relative pl-6 sm:pl-8 space-y-4">
          <div className="absolute left-[11px] sm:left-[15px] top-3 bottom-3 w-px bg-gradient-to-b from-violet-500/50 via-sky-500/30 to-transparent" />

          {activities.map((item) => {
            const meta = ACTIVITY_META[item.type] || {
              icon: History,
              color: '#94a3b8',
              bg: 'bg-white/[0.06] border-white/10',
            };
            const Icon = meta.icon;
            const linkTo =
              item.entityType === 'resource' && item.entityId && item.type !== 'resource_deleted'
                ? `/resources/${item.entityId}`
                : item.entityType === 'collection' && item.entityId && item.type !== 'collection_deleted'
                ? `/collections/${item.entityId}`
                : item.entityType === 'note'
                ? '/notes'
                : null;

            return (
              <div key={item.id} className="relative flex items-start gap-4">
                <div
                  className={`absolute -left-6 sm:-left-8 mt-1 h-6 w-6 sm:h-7 sm:w-7 rounded-full border flex items-center justify-center ${meta.bg}`}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                </div>

                <div className="glass rounded-2xl p-4 flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    {linkTo ? (
                      <Link to={linkTo} className="text-sm font-medium text-white hover:text-violet-300 transition-colors">
                        {item.title}
                      </Link>
                    ) : (
                      <div className="text-sm font-medium text-slate-200">{item.title}</div>
                    )}
                    {item.details && <div className="text-xs text-slate-400 mt-0.5">{item.details}</div>}
                  </div>
                  <div className="text-[11px] text-slate-500 shrink-0 text-left sm:text-right">
                    <div>{formatRelativeDate(item.createdAt)}</div>
                    <div className="font-mono text-[10px]">{formatShortDate(item.createdAt)}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
