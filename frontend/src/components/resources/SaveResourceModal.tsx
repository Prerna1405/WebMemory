import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wand2, Loader2, Link2, Star, Plus, X, AlertTriangle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { CATEGORIES, RESOURCE_TYPES } from '@/lib/constants';
import type { CollectionSummary, Resource, ResourceType } from '@/types';

interface SaveResourceModalProps {
  open: boolean;
  onClose: () => void;
  defaultCollectionId?: string;
  editResource?: Resource | null;
  onSaved?: (resource: Resource) => void;
}

export function SaveResourceModal({
  open,
  onClose,
  defaultCollectionId,
  editResource,
  onSaved,
}: SaveResourceModalProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('website');
  const [category, setCategory] = useState('General');
  const [collectionId, setCollectionId] = useState(defaultCollectionId || '');
  const [tagsInput, setTagsInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [personalNotes, setPersonalNotes] = useState('');
  const [importance, setImportance] = useState(3);
  const [favicon, setFavicon] = useState<string | null>(null);
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [metaWarning, setMetaWarning] = useState('');
  const [formError, setFormError] = useState('');

  const { data: collectionsData } = useQuery({
    queryKey: ['collections'],
    queryFn: () => apiRequest<{ collections: CollectionSummary[] }>('/api/collections'),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setMetaWarning('');
    if (editResource) {
      setUrl(editResource.url);
      setTitle(editResource.title);
      setDescription(editResource.description || '');
      setResourceType(editResource.resourceType);
      setCategory(editResource.category);
      setCollectionId(editResource.collectionId || '');
      setTags(editResource.tags.map((t) => t.name));
      setPersonalNotes(editResource.personalNotes || '');
      setImportance(editResource.importance || 3);
      setFavicon(editResource.favicon || null);
      setThumbnail(editResource.thumbnail || null);
    } else {
      setUrl('');
      setTitle('');
      setDescription('');
      setResourceType('website');
      setCategory('General');
      setCollectionId(defaultCollectionId || '');
      setTags([]);
      setTagsInput('');
      setPersonalNotes('');
      setImportance(3);
      setFavicon(null);
      setThumbnail(null);
    }
  }, [open, editResource, defaultCollectionId]);

  const handleFetchMetadata = async () => {
    if (!url.trim()) {
      setFormError('Enter a URL first to fetch page metadata.');
      return;
    }
    setFetchingMeta(true);
    setMetaWarning('');
    setFormError('');
    try {
      const { metadata } = await apiRequest('/api/resources/metadata', {
        method: 'POST',
        body: JSON.stringify({ url: url.trim() }),
      });
      if (metadata.title) setTitle(metadata.title);
      if (metadata.description) setDescription(metadata.description);
      if (metadata.favicon) setFavicon(metadata.favicon);
      if (metadata.thumbnail) setThumbnail(metadata.thumbnail);
      if (metadata.suggestedType) setResourceType(metadata.suggestedType);
      if (metadata.suggestedCategory) setCategory(metadata.suggestedCategory);
      if (metadata.warning) setMetaWarning(metadata.warning);
      else toast.success('Metadata extracted safely.');
    } catch (err) {
      if (err instanceof ApiError) {
        setMetaWarning(err.message);
      } else {
        setMetaWarning('Could not fetch metadata. You can enter details manually.');
      }
    } finally {
      setFetchingMeta(false);
    }
  };

  const addTag = () => {
    const cleaned = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t && !tags.includes(t));
    if (cleaned.length > 0) {
      setTags((prev) => [...prev, ...cleaned].slice(0, 20));
    }
    setTagsInput('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        url: url.trim(),
        title: title.trim() || undefined,
        description: description.trim(),
        resourceType,
        category,
        collectionId: collectionId || null,
        tags,
        personalNotes,
        importance,
        favicon,
        thumbnail,
        autoFetchMetadata: !editResource && !title.trim(),
      };
      if (editResource) {
        return apiRequest<{ resource: Resource }>(`/api/resources/${editResource.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<{ resource: Resource }>('/api/resources', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: ({ resource }) => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['resource', resource.id] });
      toast.success(editResource ? 'Resource updated.' : 'Saved to your memory!');
      onSaved?.(resource);
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Failed to save resource.');
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!url.trim()) {
      setFormError('Please enter a valid URL.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editResource ? 'Edit Resource' : 'Save New Resource'}
      description="Capture websites, articles, docs, videos, or research into your personal knowledge map."
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="label-text">URL *</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://react.dev/learn"
                className="input-field pl-9"
                required
              />
            </div>
            <button
              type="button"
              onClick={handleFetchMetadata}
              disabled={fetchingMeta}
              className="btn-secondary shrink-0 px-3.5 text-xs"
            >
              {fetchingMeta ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4 text-violet-300" />}
              <span className="hidden sm:inline">Fetch Info</span>
            </button>
          </div>
          {metaWarning && (
            <p className="text-[11px] text-amber-300/90 mt-1.5">{metaWarning}</p>
          )}
        </div>

        <div>
          <label className="label-text">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Page title (auto-detected if left blank)"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary of why this resource is useful..."
            className="input-field resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label-text">Type</label>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
              className="input-field"
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t.value} value={t.value} className="bg-[#090f24]">
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-[#090f24]">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Collection</label>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="input-field"
            >
              <option value="" className="bg-[#090f24]">No collection</option>
              {collectionsData?.collections.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#090f24]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label-text">Tags</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag();
                }
              }}
              placeholder="Add tags (press Enter or comma)"
              className="input-field"
            />
            <button type="button" onClick={addTag} className="btn-secondary px-3">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 border border-violet-500/30 px-2.5 py-0.5 text-xs text-violet-200"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                    className="hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="label-text">Importance Level</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setImportance(lvl)}
                  className="p-1.5 rounded-lg hover:bg-white/[0.08] transition-colors"
                  title={`Importance ${lvl}`}
                >
                  <Star
                    className={
                      lvl <= importance
                        ? 'h-5 w-5 text-amber-400 fill-amber-400'
                        : 'h-5 w-5 text-slate-600'
                    }
                  />
                </button>
              ))}
              <span className="text-xs text-slate-400 ml-2">{importance}/5</span>
            </div>
          </div>
        </div>

        <div>
          <label className="label-text">Personal Notes (Markdown supported)</label>
          <textarea
            rows={3}
            value={personalNotes}
            onChange={(e) => setPersonalNotes(e.target.value)}
            placeholder="What did you learn? Why should your future self revisit this?"
            className="input-field resize-y font-mono text-xs"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {editResource ? 'Save Changes' : 'Save to Memory'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
