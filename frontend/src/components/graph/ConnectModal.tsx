import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Link2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, ApiError } from '@/lib/api';
import { RELATIONSHIP_TYPES } from '@/lib/constants';
import { useToast } from '@/components/ui/Toast';
import type { Resource } from '@/types';

interface ConnectModalProps {
  open: boolean;
  onClose: () => void;
  defaultSourceId?: string;
}

export function ConnectModal({ open, onClose, defaultSourceId }: ConnectModalProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [sourceId, setSourceId] = useState(defaultSourceId || '');
  const [targetId, setTargetId] = useState('');
  const [relationshipType, setRelationshipType] = useState('related');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const { data } = useQuery({
    queryKey: ['resources', 'all-for-connect'],
    queryFn: () => apiRequest<{ resources: Resource[] }>('/api/resources?limit=100'),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setSourceId(defaultSourceId || '');
    setTargetId('');
    setRelationshipType('related');
    setNote('');
    setError('');
  }, [open, defaultSourceId]);

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/graph/relationships', {
        method: 'POST',
        body: JSON.stringify({
          sourceResourceId: sourceId,
          targetResourceId: targetId,
          relationshipType,
          note: note.trim(),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['resource', sourceId] });
      queryClient.invalidateQueries({ queryKey: ['resource', targetId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Resources connected in your memory map!');
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Failed to connect resources.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId) {
      setError('Select both a source and target resource.');
      return;
    }
    if (sourceId === targetId) {
      setError('Choose two different resources.');
      return;
    }
    mutation.mutate();
  };

  const resources = data?.resources || [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Connect Two Resources"
      description="Create a meaningful relationship edge in your Visual Memory Map."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="label-text">Source Resource</label>
          <select
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="input-field"
            required
          >
            <option value="" className="bg-[#090f24]">Select source...</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id} className="bg-[#090f24]">
                {r.title} ({r.domain})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text">Relationship Type</label>
          <select
            value={relationshipType}
            onChange={(e) => setRelationshipType(e.target.value)}
            className="input-field"
          >
            {RELATIONSHIP_TYPES.map((rt) => (
              <option key={rt.value} value={rt.value} className="bg-[#090f24]">
                {rt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text">Target Resource</label>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="input-field"
            required
          >
            <option value="" className="bg-[#090f24]">Select target...</option>
            {resources
              .filter((r) => r.id !== sourceId)
              .map((r) => (
                <option key={r.id} value={r.id} className="bg-[#090f24]">
                  {r.title} ({r.domain})
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="label-text">Context Note (optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why are these two connected?"
            className="input-field"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            Create Connection
          </button>
        </div>
      </form>
    </Modal>
  );
}
