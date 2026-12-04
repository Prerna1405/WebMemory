import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Plus,
  Search,
  Pin,
  Trash2,
  Save,
  Eye,
  Link2,
  ExternalLink,
  X,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeDate } from '@/lib/utils';
import type { Note, Resource } from '@/types';

export function NotesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [scope, setScope] = useState<'all' | 'standalone' | 'linked'>('all');
  const [searchQ, setSearchQ] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [keyPoints, setKeyPoints] = useState('');
  const [highlights, setHighlights] = useState('');
  const [tags, setTags] = useState('');
  const [resourceId, setResourceId] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [linkTargetId, setLinkTargetId] = useState('');

  const params = new URLSearchParams();
  params.set('scope', scope);
  if (searchQ.trim()) params.set('q', searchQ.trim());

  const { data, isLoading } = useQuery({
    queryKey: ['notes', params.toString()],
    queryFn: () => apiRequest<{ notes: Note[] }>(`/api/notes?${params.toString()}`),
  });

  const { data: resourcesData } = useQuery({
    queryKey: ['resources', 'for-notes'],
    queryFn: () => apiRequest<{ resources: Resource[] }>('/api/resources?limit=100'),
  });

  const notes = data?.notes || [];
  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  useEffect(() => {
    if (!creating && !activeNote && notes.length > 0) {
      setActiveNoteId(notes[0].id);
    }
  }, [notes, activeNote, creating]);

  useEffect(() => {
    if (creating) return;
    if (activeNote) {
      setTitle(activeNote.title);
      setContent(activeNote.content || '');
      setKeyPoints(activeNote.keyPoints || '');
      setHighlights(activeNote.highlights || '');
      setTags(activeNote.tags || '');
      setResourceId(activeNote.resourceId || '');
      setIsPinned(activeNote.isPinned);
    }
  }, [activeNote, creating]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['notes'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['activities'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const startNewNote = () => {
    setCreating(true);
    setActiveNoteId(null);
    setPreview(false);
    setTitle('');
    setContent('');
    setKeyPoints('');
    setHighlights('');
    setTags('');
    setResourceId('');
    setIsPinned(false);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim() || 'Untitled Note',
        content,
        keyPoints,
        highlights,
        tags,
        resourceId: resourceId || null,
        isPinned,
      };
      if (creating || !activeNote) {
        return apiRequest<{ note: Note }>('/api/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<{ note: Note }>(`/api/notes/${activeNote.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: ({ note }) => {
      toast.success(creating ? 'Note created!' : 'Note saved!');
      setCreating(false);
      setActiveNoteId(note.id);
      invalidate();
    },
    onError: () => toast.error('Failed to save note.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Note deleted.');
      setActiveNoteId(null);
      setCreating(false);
      invalidate();
    },
  });

  const linkNoteMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/notes/${activeNote!.id}/links`, {
        method: 'POST',
        body: JSON.stringify({ targetNoteId: linkTargetId, label: 'related' }),
      }),
    onSuccess: () => {
      toast.success('Notes linked!');
      setLinkTargetId('');
      invalidate();
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: (linkId: string) =>
      apiRequest(`/api/notes/links/${linkId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Link removed.');
      invalidate();
    },
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Notes</h1>
          <p className="text-sm text-slate-400 mt-1">
            Standalone ideas and resource-linked notes with Markdown support.
          </p>
        </div>
        <button type="button" onClick={startNewNote} className="btn-primary text-sm py-2">
          <Plus className="h-4 w-4" /> New Note
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List Panel */}
        <div className="lg:col-span-4 space-y-3">
          <div className="glass rounded-2xl p-3 space-y-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search notes..."
                className="input-field py-2 pl-9 text-xs"
              />
            </div>

            <div className="flex gap-1.5">
              {(['all', 'standalone', 'linked'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScope(s)}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium capitalize transition-colors ${
                    scope === s
                      ? 'bg-violet-500/25 text-white border border-violet-400/35'
                      : 'bg-white/[0.04] text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
            {isLoading ? (
              <div className="h-32 glass rounded-2xl animate-pulse" />
            ) : notes.length === 0 ? (
              <div className="glass rounded-2xl p-6 text-center text-xs text-slate-400">
                No notes yet. Click "New Note" to write your first thought.
              </div>
            ) : (
              notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setActiveNoteId(n.id);
                  }}
                  className={`w-full text-left glass rounded-2xl p-3.5 transition-all ${
                    !creating && activeNoteId === n.id
                      ? 'border-violet-400/50 bg-violet-500/15 shadow-glow-sm'
                      : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-white truncate">{n.title}</div>
                    {n.isPinned && <Pin className="h-3.5 w-3.5 text-amber-400 shrink-0 fill-amber-400/40" />}
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                    {n.content.replace(/[#*`]/g, '') || 'Empty note'}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-2 text-[10px] text-slate-500">
                    <span className="truncate">{n.resource ? `Linked: ${n.resource.domain}` : 'Standalone'}</span>
                    <span className="shrink-0">{formatRelativeDate(n.updatedAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Editor Panel */}
        <div className="lg:col-span-8">
          {!creating && !activeNote ? (
            <EmptyState
              icon={FileText}
              title="Select or create a note"
              description="Capture insights, highlights, and key points, then link them to saved websites or other notes."
              action={
                <button type="button" onClick={startNewNote} className="btn-primary">
                  <Plus className="h-4 w-4" /> Create First Note
                </button>
              }
            />
          ) : (
            <div className="glass rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note title..."
                  className="bg-transparent text-lg font-bold font-display text-white outline-none flex-1 min-w-[200px]"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPinned((p) => !p)}
                    className={`p-2 rounded-xl border transition-colors ${
                      isPinned
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                        : 'bg-white/[0.04] border-white/[0.1] text-slate-400 hover:text-white'
                    }`}
                    title={isPinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview((p) => !p)}
                    className="btn-secondary text-xs py-2 px-3"
                  >
                    <Eye className="h-3.5 w-3.5" /> {preview ? 'Edit' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveMutation.mutate()}
                    disabled={saveMutation.isPending}
                    className="btn-primary text-xs py-2 px-3.5"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                  {!creating && activeNote && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete note "${activeNote.title}"?`)) {
                          deleteMutation.mutate(activeNote.id);
                        }
                      }}
                      className="btn-danger text-xs py-2 px-2.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Attach to Resource (optional)</label>
                  <select
                    value={resourceId}
                    onChange={(e) => setResourceId(e.target.value)}
                    className="input-field text-xs py-2"
                  >
                    <option value="" className="bg-[#090f24]">Standalone note</option>
                    {resourcesData?.resources.map((r) => (
                      <option key={r.id} value={r.id} className="bg-[#090f24]">
                        {r.title} ({r.domain})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="architecture, study, react"
                    className="input-field text-xs py-2"
                  />
                </div>
              </div>

              {!creating && activeNote?.resource && (
                <Link
                  to={`/resources/${activeNote.resource.id}`}
                  className="inline-flex items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open linked resource: {activeNote.resource.title}
                </Link>
              )}

              {preview ? (
                <div className="rounded-xl bg-[#060a1c]/80 border border-white/[0.08] p-5 min-h-[260px] space-y-4">
                  <MarkdownView content={content} />
                  {keyPoints && (
                    <div className="pt-3 border-t border-white/[0.08]">
                      <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-1.5">Key Points</div>
                      <MarkdownView content={keyPoints} />
                    </div>
                  )}
                  {highlights && (
                    <div className="pt-3 border-t border-white/[0.08]">
                      <div className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">Highlights</div>
                      <MarkdownView content={highlights} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="label-text">Content (Markdown)</label>
                    <textarea
                      rows={9}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write freely in Markdown..."
                      className="input-field font-mono text-xs leading-relaxed resize-y"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">Key Points</label>
                      <textarea
                        rows={3}
                        value={keyPoints}
                        onChange={(e) => setKeyPoints(e.target.value)}
                        placeholder="- Main takeaway..."
                        className="input-field font-mono text-xs resize-y"
                      />
                    </div>
                    <div>
                      <label className="label-text">Highlights</label>
                      <textarea
                        rows={3}
                        value={highlights}
                        onChange={(e) => setHighlights(e.target.value)}
                        placeholder="> Important quote..."
                        className="input-field font-mono text-xs resize-y"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Note-to-Note Linking */}
              {!creating && activeNote && (
                <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                  <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-violet-300" />
                    Connected Notes
                  </div>
                  {activeNote.linkedNotes && activeNote.linkedNotes.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {activeNote.linkedNotes.map((ln) => (
                        <span
                          key={ln.linkId}
                          className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 border border-violet-400/25 px-3 py-1 text-xs text-violet-200"
                        >
                          <button
                            type="button"
                            onClick={() => setActiveNoteId(ln.note.id)}
                            className="hover:text-white"
                          >
                            {ln.note.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => unlinkMutation.mutate(ln.linkId)}
                            className="text-slate-400 hover:text-rose-300"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <select
                      value={linkTargetId}
                      onChange={(e) => setLinkTargetId(e.target.value)}
                      className="input-field py-1.5 text-xs max-w-xs"
                    >
                      <option value="" className="bg-[#090f24]">Link another note...</option>
                      {notes
                        .filter((n) => n.id !== activeNote.id)
                        .map((n) => (
                          <option key={n.id} value={n.id} className="bg-[#090f24]">
                            {n.title}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={!linkTargetId || linkNoteMutation.isPending}
                      onClick={() => linkNoteMutation.mutate()}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      Link Note
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
