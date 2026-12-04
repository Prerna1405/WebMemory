import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { BarChart3, Globe, Tag, Layers, Bookmark, Network, FileText, Eye } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { CHART_COLORS } from '@/lib/constants';
import { EmptyState } from '@/components/ui/EmptyState';

interface AnalyticsResponse {
  summary: {
    totalResources: number;
    activeResources: number;
    archivedResources: number;
    totalCollections: number;
    totalNotes: number;
    totalRelationships: number;
    totalVisits: number;
    uniqueDomains: number;
  };
  weekly: Array<{ label: string; count: number }>;
  monthly: Array<{ label: string; count: number }>;
  topDomains: Array<{ name: string; count: number }>;
  topTags: Array<{ name: string; count: number; color: string }>;
  categoryDistribution: Array<{ name: string; value: number }>;
  typeDistribution: Array<{ name: string; value: number }>;
  collectionDistribution: Array<{ name: string; value: number; color: string }>;
  activityTimeline: Array<{ label: string; saves: number; notes: number; connections: number; total: number }>;
}

const tooltipStyle = {
  backgroundColor: '#090f24',
  border: '1px solid rgba(139, 92, 246, 0.3)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f8fafc',
};

export function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiRequest<AnalyticsResponse>('/api/analytics'),
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 glass rounded-2xl animate-pulse" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-72 glass rounded-2xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (!data || data.summary.totalResources === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Save resources, add notes, and connect ideas to unlock real learning analytics."
        />
      </div>
    );
  }

  const kpis = [
    { label: 'Total Saved', value: data.summary.totalResources, icon: Bookmark, color: '#8b5cf6' },
    { label: 'Unique Domains', value: data.summary.uniqueDomains, icon: Globe, color: '#38bdf8' },
    { label: 'Manual Links', value: data.summary.totalRelationships, icon: Network, color: '#34d399' },
    { label: 'Total Revisits', value: data.summary.totalVisits, icon: Eye, color: '#f472b6' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Analytics</h1>
        <p className="text-sm text-slate-400 mt-1">
          Real insights computed directly from your saved database records.
        </p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="glass rounded-2xl p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">{k.label}</div>
              <div className="text-2xl sm:text-3xl font-bold font-display text-white mt-1">{k.value}</div>
            </div>
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: `${k.color}22`, color: k.color }}
            >
              <k.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Weekly & Monthly */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white mb-4">Resources Saved per Week</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.weekly}>
                <defs>
                  <linearGradient id="weeklyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="count" name="Saved" stroke="#a78bfa" strokeWidth={2.5} fill="url(#weeklyGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white mb-4">Resources Saved per Month</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Saved" fill="#38bdf8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Learning Activity Timeline */}
      <div className="glass rounded-2xl p-5">
        <h2 className="text-base font-semibold font-display text-white flex items-center gap-2 mb-4">
          <FileText className="h-4 w-4 text-violet-300" />
          Learning Activity Timeline (Last 14 Days)
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.activityTimeline}>
              <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line type="monotone" dataKey="saves" name="Saves" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="notes" name="Notes" stroke="#38bdf8" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="connections" name="Links" stroke="#34d399" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Domains & Tags */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white flex items-center gap-2 mb-4">
            <Globe className="h-4 w-4 text-sky-400" />
            Most Common Domains
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topDomains} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" stroke="#64748b" fontSize={11} allowDecimals={false} />
                <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={11} width={120} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Resources" fill="#6366f1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white flex items-center gap-2 mb-4">
            <Tag className="h-4 w-4 text-pink-400" />
            Most Used Tags
          </h2>
          {data.topTags.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">No tags yet.</div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {data.topTags.map((t) => {
                const max = Math.max(1, data.topTags[0].count);
                const pct = Math.round((t.count / max) * 100);
                return (
                  <div key={t.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">#{t.name}</span>
                      <span className="text-slate-400 font-mono">{t.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: t.color || '#8b5cf6' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category & Collection Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white mb-4">Category Distribution</h2>
          <div className="h-64 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.categoryDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {data.categoryDistribution.map((e, i) => (
                    <Cell key={e.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-2xl p-5">
          <h2 className="text-base font-semibold font-display text-white flex items-center gap-2 mb-4">
            <Layers className="h-4 w-4 text-emerald-400" />
            Collection Distribution
          </h2>
          {data.collectionDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">No collections yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.collectionDistribution}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} interval={0} angle={-15} textAnchor="end" height={50} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" name="Resources" radius={[8, 8, 0, 0]}>
                    {data.collectionDistribution.map((c, idx) => (
                      <Cell key={c.name} fill={c.color || CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
