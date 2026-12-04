import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Edit2, Trash2, FolderOpen } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { getCollectionIcon } from '@/components/ui/IconMap';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { SaveResourceModal } from '@/components/resources/SaveResourceModal';
import { CollectionModal } from '@/components/collections/CollectionModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import type { CollectionSummary, Resource } from '@/types';

interface CollectionDetailResponse {
  collection: CollectionSummary & { resources: Resource[] };
}

export function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [saveOpen, setSaveOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addExistingOpen, setAddExistingOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['collection', id],
    queryFn: () => apiRequest<CollectionDetailResponse>(`/api/collections/${id}`),
    enabled: Boolean(id),
  });

  const { data: allResources } = useQuery({
    queryKey: ['resources', 'for-collection-add'],
    queryFn: () => apiRequest<{ resources: Resource[] }>('/api/resources?limit=100'),
    enabled: addExistingOpen,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['collection', id] });
    queryClient.invalidateQueries({ queryKey: ['collections'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['graph'] });
  };

  const removeResourceMutation = useMutation({
    mutationFn: (resourceId: string) =>
      apiRequest(`/api/collections/${id}/resources/${resourceId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Removed resource from collection.');
      invalidate();
    },
  });

  const addResourceMutation = useMutation({
    mutationFn: (resourceId: string) =>
      apiRequest(`/api/collections/${id}/resources`, {
        method: 'POST',
        body: JSON.stringify({ resourceId }),
      }),
    onSuccess: () => {
      toast.success('Added resource to collection.');
      invalidate();
    },
  });

  const deleteCollectionMutation = useMutation({
    mutationFn: () => apiRequest(`/api/collections/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Collection deleted.');
      invalidate();
      navigate('/collections');
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="h-32 rounded-2xl glass animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-44 rounded-2xl glass animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (isError || !data?.collection) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <EmptyState
          icon={FolderOpen}
          title="Collection not found"
          description="It may have been deleted or belongs to another account."
          action={<Link to="/collections" className="btn-primary">Back to Collections</Link>}
        />
      </div>
    );
  }

  const col = data.collection;
  const Icon = getCollectionIcon(col.icon);
  const existingIds = new Set(col.resources.map((r) => r.id));
  const addable = (allResources?.resources || []).filter((r) => !existingIds.has(r.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <Link to="/collections" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Collections
      </Link>

      <div className="glass rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
        <div
          className="absolute -top-20 -right-20 h-56 w-56 rounded-full blur-3xl opacity-25 pointer-events-none"
          style={{ backgroundColor: col.color }}
        />

        <div className="flex items-start gap-4 relative z-10">
          <div
            className="h-14 w-14 rounded-2xl flex items-center justify-center border border-white/15 shrink-0"
            style={{ backgroundColor: `${col.color}25`, color: col.color }}
          >
            <Icon className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-white">{col.name}</h1>
            <p className="text-sm text-slate-400 mt-1">{col.description || 'No description provided.'}</p>
            <div className="text-xs text-slate-300 mt-2">
              {col.resources.length} {col.resources.length === 1 ? 'resource' : 'resources'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative z-10 shrink-0">
          <button type="button" onClick={() => setAddExistingOpen(true)} className="btn-secondary text-xs py-2">
            Add Existing
          </button>
          <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary text-xs py-2">
            <Plus className="h-3.5 w-3.5" /> Save Here
          </button>
          <button type="button" onClick={() => setEditOpen(true)} className="btn-secondary text-xs py-2">
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete "${col.name}"? Resources inside will remain in your library.`)) {
                deleteCollectionMutation.mutate();
              }
            }}
            className="btn-danger text-xs py-2"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {col.resources.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="This collection is empty"
          description="Save a new resource directly here or add existing resources from your library."
          action={
            <button type="button" onClick={() => setSaveOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Save Resource Here
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {col.resources.map((r) => (
            <div key={r.id} className="relative flex flex-col">
              <ResourceCard resource={r} />
              <button
                type="button"
                onClick={() => removeResourceMutation.mutate(r.id)}
                className="self-end mt-1.5 text-[11px] text-slate-500 hover:text-rose-300 transition-colors"
              >
                Remove from collection
              </button>
            </div>
          ))}
        </div>
      )}

      <SaveResourceModal open={saveOpen} onClose={() => setSaveOpen(false)} defaultCollectionId={col.id} />
      <CollectionModal open={editOpen} onClose={() => setEditOpen(false)} editCollection={col} />

      <Modal
        open={addExistingOpen}
        onClose={() => setAddExistingOpen(false)}
        title={`Add Resources to ${col.name}`}
        description="Choose saved resources to organize into this collection."
      >
        {addable.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">All your saved resources are already in this collection.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {addable.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
                <div className="min-w-0">
                  <div className="text-sm text-white truncate">{r.title}</div>
                  <div className="text-xs text-slate-400 font-mono truncate">{r.domain}</div>
                </div>
                <button
                  type="button"
                  onClick={() => addResourceMutation.mutate(r.id)}
                  className="btn-secondary text-xs py-1.5 px-3 shrink-0"
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
