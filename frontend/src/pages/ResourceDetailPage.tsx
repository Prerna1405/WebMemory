import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ExternalLink,
  Edit2,
  Archive,
  RotateCcw,
  Trash2,
  Star,
  Network,
  Plus,
  Save,
  Eye,
  FileText,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { RESOURCE_TYPE_MAP } from '@/lib/constants';
import { formatRelativeDate, formatShortDate, safeExternalUrl } from '@/lib/utils';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { SaveResourceModal } from '@/components/resources/SaveResourceModal';
import { ConnectModal } from '@/components/graph/ConnectModal';
import { EmptyState } from '@/components/ui/EmptyState';
import type { ResourceDetail } from '@/types';

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [takeawaysDraft, setTakeawaysDraft] = useState('');
  const [highlightsDraft, setHighlightsDraft] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['resource', id],
    queryFn: () => apiRequest<{ resource: ResourceDetail }>(`/api/resources/${id}`),
    enabled: Boolean(id),
  });

  const resource = data?.resource;

  useEffect(() => {
    if (resource) {
      setNotesDraft(resource.personalNotes || '');
      setTakeawaysDraft(resource.keyTakeaways || '');
      setHighlightsDraft(resource.highlights || '');
    }
  }, [resource]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['resource', id] });
    queryClient.invalidateQueries({ queryKey: ['resources'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['graph'] });
    queryClient.invalidateQueries({ queryKey: ['activities'] });
  };

  const saveNotesMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/resources/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          personalNotes: notesDraft,
          keyTakeaways: takeawaysDraft,
          highlights: highlightsDraft,
        }),
      }),
    onSuccess: () => {
      toast.success('Notes saved and indexed for search!');
      invalidate();
    },
    onError: () => toast.error('Failed to save notes.'),
  });

  const archiveMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/resources/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isArchived: !resource?.isArchived }),
      }),
    onSuccess: () => {
      toast.success(resource?.isArchived ? 'Restored from archive.' : 'Moved to archive.');
      invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest(`/api/resources/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Resource deleted.');
      invalidate();
      navigate('/resources');
    },
  });

  const removeRelMutation = useMutation({
    mutationFn: (relId: string) =>
      apiRequest(`/api/graph/relationships/${relId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Connection removed.');
      invalidate();
    },
  });

  const handleVisit = async () => {
    if (!resource) return;
    await apiRequest(`/api/resources/${resource.id}/visit`, { method: 'POST' }).catch(() => {});
    invalidate();
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="h-44 rounded-2xl glass animate-pulse" />
        <div className="h-96 rounded-2xl glass animate-pulse" />
      </div>
    );
  }

  if (isError || !resource) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <EmptyState
          icon={FileText}
          title="Resource not found"
          description="This resource may have been deleted or belongs to another account."
          action={<Link to="/resources" className="btn-primary">Back to Resources</Link>}
        />
      </div>
    );
  }

  const typeMeta = RESOURCE_TYPE_MAP[resource.resourceType] || RESOURCE_TYPE_MAP.website;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb */}
      <Link to="/resources" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to All Resources
      </Link>

      {/* Main Header Card */}
      <div className="glass rounded-3xl p-6 relative overflow-hidden">
        <div
          className="absolute -top-20 -right-20 h-60 w-60 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ backgroundColor: typeMeta.color }}
        />

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 relative z-10">
          <div className="flex items-start gap-4 min-w-0">
            <ResourceFavicon src={resource.favicon} domain={resource.domain} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${typeMeta.bg} ${typeMeta.border}`}
                  style={{ color: typeMeta.color }}
                >
                  {typeMeta.label}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-300 border border-white/[0.08]">
                  {resource.category}
                </span>
                {resource.collection && (
                  <Link
                    to={`/collections/${resource.collection.id}`}
                    className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-200 border border-white/[0.08] hover:border-violet-400/40"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: resource.collection.color }} />
                    {resource.collection.name}
                  </Link>
                )}
                {resource.isArchived && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/30">
                    Archived
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-bold font-display text-white leading-tight">
                {resource.title}
              </h1>

              <a
                href={safeExternalUrl(resource.url)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleVisit}
                className="text-xs font-mono text-sky-400 hover:text-sky-300 mt-1.5 inline-flex items-center gap-1 break-all"
              >
                {resource.url}
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>

              {resource.description && (
                <p className="text-sm text-slate-300 mt-3 max-w-3xl leading-relaxed">{resource.description}</p>
              )}

              {resource.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {resource.tags.map((t) => (
                    <span
                      key={t.id}
                      className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/25"
                    >
                      #{t.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={safeExternalUrl(resource.url)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleVisit}
              className="btn-primary text-xs py-2"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Visit Page
            </a>
            <button type="button" onClick={() => setEditOpen(true)} className="btn-secondary text-xs py-2">
              <Edit2 className="h-3.5 w-3.5" /> Edit
            </button>
            <button type="button" onClick={() => archiveMutation.mutate()} className="btn-secondary text-xs py-2">
              {resource.isArchived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${resource.title}"?`)) deleteMutation.mutate();
              }}
              className="btn-danger text-xs py-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Metadata bar */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-6 pt-4 border-t border-white/[0.08] text-xs text-slate-400">
          <span>Saved {formatShortDate(resource.savedAt)}</span>
          <span>Last visited: {formatRelativeDate(resource.lastVisitedAt)}</span>
          <span>Visits: <strong className="text-slate-200">{resource.visitCount}</strong></span>
          <span className="inline-flex items-center gap-1">
            Importance:
            <span className="inline-flex items-center ml-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className={`h-3.5 w-3.5 ${i <= resource.importance ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
              ))}
            </span>
          </span>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Markdown Notes Editor */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold font-display text-white">Notes & Highlights</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {previewMode ? 'Edit' : 'Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => saveNotesMutation.mutate()}
                  disabled={saveNotesMutation.isPending}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Notes
                </button>
              </div>
            </div>

            {previewMode ? (
              <div className="space-y-4 rounded-xl bg-[#060a1c]/70 border border-white/[0.08] p-4 min-h-[220px]">
                <MarkdownView content={notesDraft} />
                {takeawaysDraft && (
                  <div className="pt-4 border-t border-white/[0.08]">
                    <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">Key Takeaways</div>
                    <MarkdownView content={takeawaysDraft} />
                  </div>
                )}
                {highlightsDraft && (
                  <div className="pt-4 border-t border-white/[0.08]">
                    <div className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">Highlights</div>
                    <MarkdownView content={highlightsDraft} />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="label-text">Personal Notes (Markdown)</label>
                  <textarea
                    rows={7}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Capture your thoughts, summaries, code snippets, and connections using Markdown..."
                    className="input-field font-mono text-xs leading-relaxed resize-y"
                  />
                </div>
                <div>
                  <label className="label-text">Key Takeaways</label>
                  <textarea
                    rows={4}
                    value={takeawaysDraft}
                    onChange={(e) => setTakeawaysDraft(e.target.value)}
                    placeholder="- Bullet points of what matters most..."
                    className="input-field font-mono text-xs resize-y"
                  />
                </div>
                <div>
                  <label className="label-text">Personal Highlights / Quotes</label>
                  <textarea
                    rows={3}
                    value={highlightsDraft}
                    onChange={(e) => setHighlightsDraft(e.target.value)}
                    placeholder="> Paste memorable excerpts or quotes here..."
                    className="input-field font-mono text-xs resize-y"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Related Resources (Rule-Based) */}
          {resource.related && resource.related.length > 0 && (
            <div className="glass rounded-2xl p-5">
              <h2 className="text-base font-semibold font-display text-white flex items-center gap-2 mb-4">
                <Sparkles className="h-4 w-4 text-sky-400" />
                Suggested Related Resources
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {resource.related.map((rel) => (
                  <Link
                    key={rel.id}
                    to={`/resources/${rel.id}`}
                    className="rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] p-3.5 transition-colors flex items-start gap-3"
                  >
                    <ResourceFavicon src={rel.favicon} domain={rel.domain} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">{rel.title}</div>
                      <div className="text-[11px] text-sky-300/80 mt-1">
                        {rel.reasons?.[0] || rel.category}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Connections & Linked Notes */}
        <div className="space-y-6">
          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold font-display text-white flex items-center gap-2">
                <Network className="h-4 w-4 text-violet-300" />
                Connections ({resource.relationships.length})
              </h2>
              <button
                type="button"
                onClick={() => setConnectOpen(true)}
                className="btn-secondary text-xs py-1.5 px-2.5"
              >
                <Plus className="h-3.5 w-3.5" /> Connect
              </button>
            </div>

            {resource.relationships.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                No manual connections yet. Link this resource to others to strengthen your Visual Memory Map.
              </p>
            ) : (
              <div className="space-y-2.5">
                {resource.relationships.map((rel) => (
                  <div
                    key={rel.id}
                    className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 flex items-start gap-2.5"
                  >
                    <ResourceFavicon src={rel.resource.favicon} domain={rel.resource.domain} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] uppercase tracking-wider text-violet-300 font-medium">
                        {rel.direction === 'outgoing' ? `→ ${rel.relationshipType}` : `← ${rel.relationshipType}`}
                      </div>
                      <Link
                        to={`/resources/${rel.resource.id}`}
                        className="text-xs font-semibold text-white hover:text-violet-300 block truncate mt-0.5"
                      >
                        {rel.resource.title}
                      </Link>
                      {rel.note && <p className="text-[11px] text-slate-400 mt-1">{rel.note}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRelMutation.mutate(rel.id)}
                      className="text-slate-500 hover:text-rose-300 p-1"
                      title="Remove link"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <Link
              to="/map"
              className="mt-4 w-full btn-secondary text-xs py-2 justify-center"
            >
              View in Memory Map
            </Link>
          </div>

          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold font-display text-white">Linked Notes ({resource.notes.length})</h2>
              <Link to="/notes" className="text-xs text-violet-300 hover:text-white">Manage</Link>
            </div>
            {resource.notes.length === 0 ? (
              <p className="text-xs text-slate-400">No separate note cards attached yet.</p>
            ) : (
              <div className="space-y-2">
                {resource.notes.map((n) => (
                  <Link
                    key={n.id}
                    to="/notes"
                    className="block rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] p-3 transition-colors"
                  >
                    <div className="text-xs font-semibold text-white">{n.title}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                      {n.content.replace(/[#*`]/g, '')}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <SaveResourceModal open={editOpen} onClose={() => setEditOpen(false)} editResource={resource} />
      <ConnectModal open={connectOpen} onClose={() => setConnectOpen(false)} defaultSourceId={resource.id} />
    </div>
  );
}
