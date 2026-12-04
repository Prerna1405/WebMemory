import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Archive,
  LayoutGrid,
  List,
  Library,
  X,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { RESOURCE_TYPES } from '@/lib/constants';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { SaveResourceModal } from '@/components/resources/SaveResourceModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Link } from 'react-router-dom';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { formatShortDate } from '@/lib/utils';
import type { CollectionSummary, Resource } from '@/types';

export function ResourcesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [tag, setTag] = useState('');
  const [archived, setArchived] = useState<'false' | 'true'>('false');
  const [sort, setSort] = useState('savedAt_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [saveOpen, setSaveOpen] = useState(false);

  const { data: facets } = useQuery({
    queryKey: ['resource-facets'],
    queryFn: () =>
      apiRequest<{
        categories: Array<{ name: string; count: number }>;
        domains: Array<{ name: string; count: number }>;
        tags: Array<{ id: string; name: string; count: number }>;
      }>('/api/resources/meta/facets'),
  });

  const { data: collectionsData } = useQuery({
    queryKey: ['collections'],
    queryFn: () => apiRequest<{ collections: CollectionSummary[] }>('/api/collections'),
  });

  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (category) params.set('category', category);
  if (type) params.set('type', type);
  if (collectionId) params.set('collectionId', collectionId);
  if (tag) params.set('tag', tag);
  params.set('archived', archived);
  params.set('sort', sort);
  params.set('limit', '60');

  const { data, isLoading } = useQuery({
    queryKey: ['resources', params.toString()],
    queryFn: () =>
      apiRequest<{
        resources: Resource[];
        pagination: { total: number; page: number; totalPages: number };
      }>(`/api/resources?${params.toString()}`),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['resources'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['collections'] });
    queryClient.invalidateQueries({ queryKey: ['graph'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['activities'] });
  };

  const archiveMutation = useMutation({
    mutationFn: (r: Resource) =>
      apiRequest(`/api/resources/${r.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isArchived: !r.isArchived }),
      }),
    onSuccess: (_data, r) => {
      toast.success(r.isArchived ? 'Resource restored.' : 'Resource archived.');
      invalidateAll();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (r: Resource) => apiRequest(`/api/resources/${r.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Resource deleted.');
      invalidateAll();
    },
  });

  const handleVisit = async (r: Resource) => {
    await apiRequest(`/api/resources/${r.id}/visit`, { method: 'POST' }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['resources'] });
  };

  const handleDelete = (r: Resource) => {
    if (window.confirm(`Delete "${r.title}" permanently?`)) {
      deleteMutation.mutate(r);
    }
  };

  const hasFilters = Boolean(q || category || type || collectionId || tag);
  const resetFilters = () => {
    setQ('');
    setCategory('');
    setType('');
    setCollectionId('');
    setTag('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">All Resources</h1>
          <p className="text-sm text-slate-400 mt-1">
            {data?.pagination.total ?? 0} {archived === 'true' ? 'archived' : 'saved'} resources in your library
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setArchived((a) => (a === 'false' ? 'true' : 'false'))}
            className={`btn-secondary text-xs py-2 ${
              archived === 'true' ? 'border-violet-400/50 bg-violet-500/20 text-violet-100' : ''
            }`}
          >
            <Archive className="h-4 w-4" />
            {archived === 'true' ? 'Showing Archived' : 'Archived'}
          </button>
          <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary text-xs sm:text-sm py-2">
            <Plus className="h-4 w-4" />
            Save Resource
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter by title, URL, domain, notes..."
              className="input-field pl-10"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input-field sm:w-44 text-xs">
              <option value="savedAt_desc" className="bg-[#090f24]">Newest saved</option>
              <option value="savedAt_asc" className="bg-[#090f24]">Oldest saved</option>
              <option value="importance_desc" className="bg-[#090f24]">Highest importance</option>
              <option value="visitCount_desc" className="bg-[#090f24]">Most visited</option>
              <option value="updatedAt_desc" className="bg-[#090f24]">Recently updated</option>
              <option value="title_asc" className="bg-[#090f24]">Title A–Z</option>
            </select>

            <div className="flex rounded-xl border border-white/[0.1] bg-white/[0.04] p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-violet-500/25 text-white' : 'text-slate-400'}`}
                title="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-violet-500/25 text-white' : 'text-slate-400'}`}
                title="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select value={type} onChange={(e) => setType(e.target.value)} className="input-field text-xs py-2">
            <option value="" className="bg-[#090f24]">All types</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t.value} value={t.value} className="bg-[#090f24]">{t.label}</option>
            ))}
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field text-xs py-2">
            <option value="" className="bg-[#090f24]">All categories</option>
            {facets?.categories.map((c) => (
              <option key={c.name} value={c.name} className="bg-[#090f24]">
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="input-field text-xs py-2">
            <option value="" className="bg-[#090f24]">All collections</option>
            <option value="none" className="bg-[#090f24]">Uncollected</option>
            {collectionsData?.collections.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#090f24]">{c.name}</option>
            ))}
          </select>

          <select value={tag} onChange={(e) => setTag(e.target.value)} className="input-field text-xs py-2">
            <option value="" className="bg-[#090f24]">All tags</option>
            {facets?.tags.map((t) => (
              <option key={t.id} value={t.name} className="bg-[#090f24]">
                #{t.name} ({t.count})
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-violet-300 hover:text-white inline-flex items-center gap-1"
            >
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-2xl glass animate-pulse" />
          ))}
        </div>
      ) : !data?.resources.length ? (
        <EmptyState
          icon={Library}
          title={hasFilters ? 'No matching resources' : archived === 'true' ? 'No archived resources' : 'Start your library'}
          description={
            hasFilters
              ? 'Try widening your filters or clearing the search query.'
              : 'Save websites, articles, videos, and documentation to build your searchable web memory.'
          }
          action={
            hasFilters ? (
              <button type="button" onClick={resetFilters} className="btn-secondary">Clear Filters</button>
            ) : (
              <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary">
                <Plus className="h-4 w-4" /> Save Resource
              </button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.resources.map((r) => (
            <ResourceCard
              key={r.id}
              resource={r}
              onVisit={handleVisit}
              onArchiveToggle={(res) => archiveMutation.mutate(res)}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
          {data.resources.map((r) => (
            <div key={r.id} className="flex items-center gap-4 px-4 py-3.5 hover:bg-white/[0.03] transition-colors">
              <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
              <div className="min-w-0 flex-1">
                <Link to={`/resources/${r.id}`} className="text-sm font-semibold text-white hover:text-violet-300 truncate block">
                  {r.title}
                </Link>
                <div className="text-xs text-slate-400 font-mono truncate">{r.domain}</div>
              </div>
              <span className="hidden md:inline-block text-xs text-slate-400">{r.category}</span>
              <span className="hidden lg:inline-block text-xs text-slate-500">{formatShortDate(r.savedAt)}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => archiveMutation.mutate(r)}
                  className="text-xs btn-secondary py-1 px-2.5"
                >
                  {r.isArchived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(r)}
                  className="text-xs btn-danger py-1 px-2.5"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <SaveResourceModal open={saveOpen} onClose={() => setSaveOpen(false)} />
    </div>
  );
}
