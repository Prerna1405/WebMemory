import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Compass,
  Shuffle,
  ExternalLink,
  Clock,
  FlaskConical,
  FileText,
  Sparkles,
  FolderOpen,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatRelativeDate, safeExternalUrl } from '@/lib/utils';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CollectionSummary, Note, Resource } from '@/types';

interface RediscoverResponse {
  method: string;
  randomResource: Resource | null;
  forgottenResources: Resource[];
  researchResources: Resource[];
  relatedToSpotlight: Resource[];
  oldNotes: Note[];
  collections: CollectionSummary[];
  selectedCollectionId: string;
  collectionResources: Resource[];
}

export function RediscoverPage() {
  const queryClient = useQueryClient();
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [spotlightOverride, setSpotlightOverride] = useState<Resource | null>(null);
  const [shuffling, setShuffling] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['rediscover', selectedCollectionId],
    queryFn: () =>
      apiRequest<RediscoverResponse>(
        `/api/rediscover${selectedCollectionId ? `?collectionId=${selectedCollectionId}` : ''}`
      ),
  });

  const spotlight = spotlightOverride || data?.randomResource || null;

  const shuffle = async () => {
    setShuffling(true);
    try {
      const res = await apiRequest<{ resource: Resource | null }>(
        `/api/rediscover/random${spotlight ? `?exclude=${spotlight.id}` : ''}`
      );
      if (res.resource) setSpotlightOverride(res.resource);
    } finally {
      setShuffling(false);
    }
  };

  const handleVisit = async (r: Resource) => {
    await apiRequest(`/api/resources/${r.id}/visit`, { method: 'POST' }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['rediscover'] });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="h-44 rounded-3xl glass animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-44 rounded-2xl glass animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (!data || !data.randomResource) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <EmptyState
          icon={Compass}
          title="Nothing to rediscover yet"
          description="Save a few resources first, and WebMemory will resurface forgotten links, research, and notes here."
          action={<Link to="/resources" className="btn-primary">Go to Resources</Link>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
            <Compass className="h-7 w-7 text-sky-400" />
            Rediscover
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {data.method}
          </p>
        </div>
        <button type="button" onClick={shuffle} disabled={shuffling} className="btn-primary text-xs sm:text-sm py-2">
          <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
          Shuffle Spotlight
        </button>
      </div>

      {/* Random Spotlight Card */}
      {spotlight && (
        <div className="glass rounded-3xl p-6 sm:p-8 border border-violet-500/25 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-violet-600/25 blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <ResourceFavicon src={spotlight.favicon} domain={spotlight.domain} size="lg" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium uppercase tracking-wider text-violet-300">
                  Random Saved Resource Spotlight
                </span>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-white mt-1">
                  {spotlight.title}
                </h2>
                <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
                  {spotlight.description || 'Revisit this resource from your personal internet memory.'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-slate-400">
                  <span className="font-mono">{spotlight.domain}</span>
                  <span>•</span>
                  <span>Saved {formatRelativeDate(spotlight.savedAt)}</span>
                  <span>•</span>
                  <span>Last visited {formatRelativeDate(spotlight.lastVisitedAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link to={`/resources/${spotlight.id}`} className="btn-secondary text-xs py-2.5">
                View Notes
              </Link>
              <a
                href={safeExternalUrl(spotlight.url)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleVisit(spotlight)}
                className="btn-primary text-xs py-2.5"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Revisit Now
              </a>
            </div>
          </div>

          {data.relatedToSpotlight.length > 0 && !spotlightOverride && (
            <div className="mt-6 pt-5 border-t border-white/[0.08]">
              <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-3">
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                Related by local rules (shared tags, category, collection)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.relatedToSpotlight.map((r) => (
                  <ResourceCard
                    key={r.id}
                    resource={r}
                    compact
                    reasonLabel={r.reasons?.[0]}
                    onVisit={handleVisit}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Not Visited Recently */}
      <section>
        <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2 mb-4">
          <Clock className="h-4 w-4 text-amber-400" />
          Not Visited Recently
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.forgottenResources.map((r) => (
            <ResourceCard
              key={r.id}
              resource={r}
              onVisit={handleVisit}
              reasonLabel={`Last visited: ${formatRelativeDate(r.lastVisitedAt)}`}
            />
          ))}
        </div>
      </section>

      {/* Previously Saved Research */}
      {data.researchResources.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2 mb-4">
            <FlaskConical className="h-4 w-4 text-emerald-400" />
            High-Value & Research Saves
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.researchResources.map((r) => (
              <ResourceCard key={r.id} resource={r} compact onVisit={handleVisit} />
            ))}
          </div>
        </section>
      )}

      {/* Old Notes & Collection Rediscovery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2 mb-4">
            <FileText className="h-4 w-4 text-violet-300" />
            Old Notes Worth Revisiting
          </h2>
          {data.oldNotes.length === 0 ? (
            <div className="glass rounded-2xl p-6 text-xs text-slate-400">No notes yet.</div>
          ) : (
            <div className="space-y-3">
              {data.oldNotes.map((n) => (
                <Link
                  key={n.id}
                  to="/notes"
                  className="block glass glass-hover rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">{n.title}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">{formatRelativeDate(n.updatedAt)}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1.5">
                    {n.content.replace(/[#*`]/g, '')}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-sky-400" />
              From a Collection
            </h2>
            <select
              value={selectedCollectionId || data.selectedCollectionId}
              onChange={(e) => setSelectedCollectionId(e.target.value)}
              className="input-field py-1.5 text-xs w-48"
            >
              {data.collections.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#090f24]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {data.collectionResources.length === 0 ? (
            <div className="glass rounded-2xl p-6 text-xs text-slate-400">
              No resources in this collection yet.
            </div>
          ) : (
            <div className="space-y-3">
              {data.collectionResources.map((r) => (
                <div key={r.id} className="glass glass-hover rounded-xl p-3.5 flex items-center gap-3">
                  <ResourceFavicon src={r.favicon} domain={r.domain} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/resources/${r.id}`} className="text-sm font-medium text-white hover:text-violet-300 truncate block">
                      {r.title}
                    </Link>
                    <div className="text-[11px] font-mono text-slate-400 truncate">{r.domain}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
