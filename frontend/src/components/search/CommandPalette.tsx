import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  X,
  Clock,
  FileText,
  FolderOpen,
  Tag,
  Globe,
  SlidersHorizontal,
  ArrowUpRight,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { CATEGORIES } from '@/lib/constants';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import type { Resource, Note, CollectionSummary } from '@/types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [domain, setDomain] = useState('');
  const [tag, setTag] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hasSearch = Boolean(debouncedQuery || category || domain || tag);

  const { data: suggestions } = useQuery({
    queryKey: ['search-suggestions'],
    queryFn: () =>
      apiRequest<{
        recentSearches: Array<{ id: string; query: string; resultCnt: number }>;
        tags: Array<{ name: string; count: number; color: string }>;
        categories: Array<{ name: string; count: number }>;
        domains: Array<{ name: string; count: number }>;
      }>('/api/search/suggestions'),
    enabled: open,
  });

  const { data: results, isFetching } = useQuery({
    queryKey: ['global-search', debouncedQuery, category, domain, tag],
    queryFn: () => {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (category) params.set('category', category);
      if (domain) params.set('domain', domain);
      if (tag) params.set('tag', tag);
      return apiRequest<{
        query: string;
        engine: string;
        totalResults: number;
        resources: Resource[];
        notes: Note[];
        collections: CollectionSummary[];
      }>(`/api/search?${params.toString()}`);
    },
    enabled: open && hasSearch,
  });

  const goTo = async (path: string, saveTerm?: string) => {
    if (saveTerm && saveTerm.trim().length >= 2) {
      apiRequest(`/api/search?q=${encodeURIComponent(saveTerm.trim())}&saveHistory=true`).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['search-suggestions'] });
    }
    onClose();
    navigate(path);
  };

  const clearHistory = async () => {
    await apiRequest('/api/search/history', { method: 'DELETE' });
    queryClient.invalidateQueries({ queryKey: ['search-suggestions'] });
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[10vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#020512]/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-2xl rounded-2xl glass-strong overflow-hidden border border-violet-500/25 shadow-[0_24px_80px_-15px_rgba(88,28,135,0.55)]"
          >
            {/* Input row */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <Search className="h-5 w-5 text-violet-300 shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, URLs, domains, notes, tags, collections..."
                className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                className={`p-1.5 rounded-lg text-xs inline-flex items-center gap-1 transition-colors ${
                  showFilters || category || domain || tag
                    ? 'bg-violet-500/20 text-violet-200'
                    : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
                }`}
                title="Toggle search filters"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Optional filters */}
            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 px-4 py-3 bg-[#060b1d]/80 border-b border-white/[0.08]">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-field py-1.5 text-xs"
                >
                  <option value="" className="bg-[#090f24]">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-[#090f24]">{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="Domain (e.g. github.com)"
                  className="input-field py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="Tag (e.g. react)"
                  className="input-field py-1.5 text-xs"
                />
              </div>
            )}

            {/* Results / Suggestions */}
            <div className="max-h-[58vh] overflow-y-auto p-3 space-y-4">
              {!hasSearch && (
                <div className="space-y-4 p-1">
                  {suggestions && suggestions.recentSearches.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between px-2 mb-1.5">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Recent Searches
                        </span>
                        <button
                          type="button"
                          onClick={clearHistory}
                          className="text-[11px] text-slate-500 hover:text-rose-300 inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-3 w-3" /> Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-2">
                        {suggestions.recentSearches.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setQuery(item.query)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-violet-500/20 border border-white/[0.08] px-2.5 py-1 text-xs text-slate-200 transition-colors"
                          >
                            <Clock className="h-3 w-3 text-slate-400" />
                            {item.query}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions && suggestions.tags.length > 0 && (
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                        Top Tags
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-2">
                        {suggestions.tags.map((t) => (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => {
                              setTag(t.name);
                              setShowFilters(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] hover:bg-violet-500/20 border border-white/[0.08] px-2.5 py-1 text-xs text-slate-300 transition-colors"
                          >
                            <Tag className="h-3 w-3" style={{ color: t.color }} />
                            #{t.name}
                            <span className="text-slate-500">{t.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions && suggestions.domains.length > 0 && (
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                        Frequent Domains
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-2">
                        {suggestions.domains.slice(0, 6).map((d) => (
                          <button
                            key={d.name}
                            type="button"
                            onClick={() => {
                              setDomain(d.name);
                              setShowFilters(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] hover:bg-sky-500/15 border border-white/[0.07] px-2.5 py-1 text-xs text-slate-300 font-mono transition-colors"
                          >
                            <Globe className="h-3 w-3 text-sky-400" />
                            {d.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hasSearch && isFetching && (
                <div className="py-10 text-center text-xs text-slate-400">
                  Searching your knowledge index...
                </div>
              )}

              {hasSearch && !isFetching && results && results.totalResults === 0 && (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-300">No matches found</p>
                  <p className="text-xs text-slate-500 mt-1">Try fewer keywords or clear active filters.</p>
                </div>
              )}

              {hasSearch && !isFetching && results && results.resources.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                    Resources ({results.resources.length})
                  </div>
                  <div className="space-y-1">
                    {results.resources.slice(0, 10).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => goTo(`/resources/${r.id}`, debouncedQuery)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-violet-500/15 text-left transition-colors group"
                      >
                        <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-slate-100 truncate group-hover:text-white">
                            {r.title}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            {r.domain} · {r.category}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-violet-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hasSearch && !isFetching && results && results.notes.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                    Notes ({results.notes.length})
                  </div>
                  <div className="space-y-1">
                    {results.notes.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => goTo('/notes', debouncedQuery)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-sky-500/15 text-left transition-colors"
                      >
                        <FileText className="h-4 w-4 text-sky-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-slate-100 truncate">{n.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {n.content.replace(/[#*`]/g, '').slice(0, 90)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hasSearch && !isFetching && results && results.collections.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                    Collections ({results.collections.length})
                  </div>
                  <div className="space-y-1">
                    {results.collections.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => goTo(`/collections/${c.id}`, debouncedQuery)}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/[0.06] text-left transition-colors"
                      >
                        <FolderOpen className="h-4 w-4 shrink-0" style={{ color: c.color }} />
                        <span className="text-sm text-slate-200 flex-1">{c.name}</span>
                        <span className="text-xs text-slate-500">{c.resourceCount} items</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/[0.08] bg-[#060b1d]/80 text-[11px] text-slate-500">
              <span>Powered locally by SQLite FTS5 full-text search</span>
              <span className="hidden sm:inline font-mono">ESC to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
