import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { COLLECTION_COLORS, COLLECTION_ICONS } from '@/lib/constants';
import { getCollectionIcon } from '@/components/ui/IconMap';
import { apiRequest, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import type { CollectionSummary } from '@/types';

interface CollectionModalProps {
  open: boolean;
  onClose: () => void;
  editCollection?: CollectionSummary | null;
}

export function CollectionModal({ open, onClose, editCollection }: CollectionModalProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]);
  const [icon, setIcon] = useState('Folder');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editCollection) {
      setName(editCollection.name);
      setDescription(editCollection.description || '');
      setColor(editCollection.color || COLLECTION_COLORS[0]);
      setIcon(editCollection.icon || 'Folder');
    } else {
      setName('');
      setDescription('');
      setColor(COLLECTION_COLORS[0]);
      setIcon('Folder');
    }
  }, [open, editCollection]);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = { name: name.trim(), description: description.trim(), color, icon };
      if (editCollection) {
        return apiRequest(`/api/collections/${editCollection.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest('/api/collections', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['collection', editCollection?.id] });
      toast.success(editCollection ? 'Collection updated.' : 'Collection created!');
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Failed to save collection.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Collection name is required.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editCollection ? 'Edit Collection' : 'New Collection'}
      description="Group related resources into visual spaces."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="label-text">Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., GATE Preparation, AI Research"
            className="input-field"
            required
          />
        </div>

        <div>
          <label className="label-text">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What belongs in this collection?"
            className="input-field resize-none"
          />
        </div>

        <div>
          <label className="label-text">Color</label>
          <div className="flex flex-wrap gap-2">
            {COLLECTION_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  'h-7 w-7 rounded-full transition-all',
                  color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#090f24] scale-110' : 'opacity-75 hover:opacity-100'
                )}
                style={{ backgroundColor: c }}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="label-text">Icon</label>
          <div className="grid grid-cols-6 gap-2">
            {COLLECTION_ICONS.map((iconName) => {
              const Icon = getCollectionIcon(iconName);
              const active = icon === iconName;
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  className={cn(
                    'h-10 rounded-xl flex items-center justify-center border transition-all',
                    active
                      ? 'border-violet-400/60 bg-violet-500/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.08]'
                  )}
                  style={active ? { borderColor: color, color } : undefined}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {editCollection ? 'Save Changes' : 'Create Collection'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
