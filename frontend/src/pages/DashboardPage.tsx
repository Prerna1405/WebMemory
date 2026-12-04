import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Bookmark,
  FolderKanban,
  Network,
  FileText,
  ArrowRight,
  Plus,
  Compass,
  TrendingUp,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CHART_COLORS } from '@/lib/constants';
import { formatRelativeDate, safeExternalUrl } from '@/lib/utils';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { SaveResourceModal } from '@/components/resources/SaveResourceModal';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CollectionSummary, Resource } from '@/types';

interface DashboardResponse {
  stats: {
    totalResources: number;
    totalCollections: number;
    connectedResources: number;
    totalManualLinks: number;
    totalNotes: number;
  };
  weeklyActivity: Array<{ label: string; count: number }>;
  categoryDistribution: Array<{ name: string; value: number }>;
  recentlySaved: Resource[];
  mostVisited: Resource[];
  recentlyAccessed: Resource[];
  continueExploring: Resource[];
  mostRelevant: Resource[];
  recentlyUpdated: Resource[];
  collections: CollectionSummary[];
}

export function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [saveOpen, setSaveOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiRequest<DashboardResponse>('/api/dashboard'),
  });

  const handleVisit = async (resource: Resource) => {
    await apiRequest(`/api/resources/${resource.id}/visit`, { method: 'POST' }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="h-20 rounded-2xl glass animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl glass animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl glass animate-pulse" />
          <div className="h-72 rounded-2xl glass animate-pulse" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <EmptyState
          icon={Sparkles}
          title="Could not load dashboard"
          description="Make sure the WebMemory backend server is running and try refreshing."
        />
      </div>
    );
  }

  const statCards = [
    { label: 'Saved Resources', value: data.stats.totalResources, icon: Bookmark, color: '#8b5cf6', to: '/resources' },
    { label: 'Collections', value: data.stats.totalCollections, icon: FolderKanban, color: '#38bdf8', to: '/collections' },
    { label: 'Connected Nodes', value: data.stats.connectedResources, icon: Network, color: '#34d399', to: '/map' },
    { label: 'Personal Notes', value: data.stats.totalNotes, icon: FileText, color: '#f472b6', to: '/notes' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
            Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0] || 'Explorer'}</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Your personal internet memory map at a glance — powered by live database records.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/map" className="btn-secondary text-xs sm:text-sm py-2">
            <Network className="h-4 w-4 text-violet-300" />
            Open Memory Map
          </Link>
          <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary text-xs sm:text-sm py-2">
            <Plus className="h-4 w-4" />
            Save URL
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="glass glass-hover rounded-2xl p-5 flex items-center justify-between gap-3 relative overflow-hidden"
          >
            <div>
              <div className="text-xs font-medium text-slate-400">{s.label}</div>
              <div className="text-2xl sm:text-3xl font-bold font-display text-white mt-1">
                {s.value}
              </div>
            </div>
            <div
              className="h-11 w-11 rounded-xl flex items-center justify-center border border-white/10 shrink-0"
              style={{ backgroundColor: `${s.color}20`, color: s.color }}
            >
              <s.icon className="h-5 w-5" />
            </div>
          </Link>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold font-display text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-violet-300" />
                Weekly Saving Activity
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Resources captured over the last 8 weeks</p>
            </div>
            <Link to="/analytics" className="text-xs text-violet-300 hover:text-violet-200 inline-flex items-center gap-1">
              Full analytics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.weeklyActivity}>
                <defs>
                  <linearGradient id="wmAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090f24',
                    border: '1px solid rgba(139,92,246,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Saved"
                  stroke="#a78bfa"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#wmAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-2xl p-5 flex flex-col">
          <h2 className="text-base font-semibold font-display text-white">Category Distribution</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-2">Where your curiosity clusters</p>
          {data.categoryDistribution.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Save resources to see categories
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categoryDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={66}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {data.categoryDistribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090f24',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                {data.categoryDistribution.slice(0, 5).map((entry, idx) => (
                  <div key={entry.name} className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    {entry.name} ({entry.value})
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recently Saved */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold font-display text-white">Recently Saved</h2>
          <Link to="/resources" className="text-xs text-violet-300 hover:text-violet-200 inline-flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {data.recentlySaved.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Your memory is empty"
            description="Save your first website, article, video, or research paper to begin mapping your knowledge."
            action={
              <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary">
                <Plus className="h-4 w-4" /> Save First Resource
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.recentlySaved.map((r) => (
              <ResourceCard key={r.id} resource={r} onVisit={handleVisit} />
            ))}
          </div>
        )}
      </section>

      {/* Continue Exploring + Most Visited */}
      {data.recentlySaved.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2">
                <Compass className="h-4 w-4 text-sky-400" />
                Continue Exploring
              </h2>
              <Link to="/rediscover" className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1">
                Rediscover <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.continueExploring.map((r) => (
                <ResourceCard key={r.id} resource={r} compact onVisit={handleVisit} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2 mb-4">
              <Clock className="h-4 w-4 text-amber-400" />
              Most Visited
            </h2>
            <div className="glass rounded-2xl divide-y divide-white/[0.06]">
              {data.mostVisited.length === 0 ? (
                <div className="p-6 text-xs text-slate-400 text-center">
                  Visit saved resources to track your most revisited pages here.
                </div>
              ) : (
                data.mostVisited.map((r) => (
                  <div key={r.id} className="p-3.5 flex items-center gap-3 hover:bg-white/[0.03] transition-colors">
                    <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/resources/${r.id}`}
                        className="text-xs font-semibold text-slate-100 hover:text-violet-300 truncate block"
                      >
                        {r.title}
                      </Link>
                      <div className="text-[11px] text-slate-400">
                        {r.visitCount} visits · {formatRelativeDate(r.lastVisitedAt)}
                      </div>
                    </div>
                    <a
                      href={safeExternalUrl(r.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleVisit(r)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.08]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Most Relevant & Recently Updated */}
      {data.mostRelevant.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section>
            <h2 className="text-lg font-semibold font-display text-white mb-4">Most Relevant</h2>
            <div className="space-y-3">
              {data.mostRelevant.slice(0, 4).map((r) => (
                <div key={r.id} className="glass glass-hover rounded-xl p-3.5 flex items-center gap-3">
                  <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/resources/${r.id}`} className="text-sm font-medium text-white hover:text-violet-300 truncate block">
                      {r.title}
                    </Link>
                    <div className="text-[11px] text-slate-400 font-mono truncate">{r.domain} · Importance {r.importance}/5</div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">
                    ★ {r.importance}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold font-display text-white mb-4">Recently Updated</h2>
            <div className="space-y-3">
              {data.recentlyUpdated.slice(0, 4).map((r) => (
                <div key={r.id} className="glass glass-hover rounded-xl p-3.5 flex items-center gap-3">
                  <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/resources/${r.id}`} className="text-sm font-medium text-white hover:text-violet-300 truncate block">
                      {r.title}
                    </Link>
                    <div className="text-[11px] text-slate-400 truncate">
                      Updated {formatRelativeDate(r.updatedAt)}
                    </div>
                  </div>
                  <Link to={`/resources/${r.id}`} className="text-xs text-violet-300 hover:text-white shrink-0">
                    Open
                  </Link>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Your Collections */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold font-display text-white">Your Collections</h2>
          <Link to="/collections" className="text-xs text-violet-300 hover:text-violet-200 inline-flex items-center gap-1">
            Manage all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {data.collections.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No collections yet"
            description="Create collections like GATE Preparation, AI Research, or Project Ideas to group your saves."
            action={
              <Link to="/collections" className="btn-secondary">
                Create Collection
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.collections.map((c) => (
              <CollectionCard key={c.id} collection={c} />
            ))}
          </div>
        )}
      </section>

      <SaveResourceModal open={saveOpen} onClose={() => setSaveOpen(false)} />
    </div>
  );
}
