import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, FolderKanban } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { CollectionModal } from '@/components/collections/CollectionModal';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CollectionSummary } from '@/types';

export function CollectionsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CollectionSummary | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['collections'],
    queryFn: () => apiRequest<{ collections: CollectionSummary[] }>('/api/collections'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/collections/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Collection deleted.');
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['graph'] });
    },
  });

  const handleEdit = (col: CollectionSummary) => {
    setEditing(col);
    setModalOpen(true);
  };

  const handleDelete = (col: CollectionSummary) => {
    if (window.confirm(`Delete collection "${col.name}"? Resources inside will NOT be deleted.`)) {
      deleteMutation.mutate(col.id);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Collections</h1>
          <p className="text-sm text-slate-400 mt-1">
            Organize your saved web knowledge into visual workspaces.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="btn-primary text-sm py-2"
        >
          <Plus className="h-4 w-4" /> New Collection
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl glass animate-pulse" />
          ))}
        </div>
      ) : !data?.collections.length ? (
        <EmptyState
          icon={FolderKanban}
          title="Create your first collection"
          description="Group resources for GATE Preparation, AI Research, Full Stack Development, or Project Ideas."
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" /> New Collection
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.collections.map((c) => (
            <CollectionCard
              key={c.id}
              collection={c}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <CollectionModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        editCollection={editing}
      />
    </div>
  );
}
