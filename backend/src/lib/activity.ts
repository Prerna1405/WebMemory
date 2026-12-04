import { prisma } from './prisma';

export type ActivityType =
  | 'resource_saved'
  | 'resource_updated'
  | 'resource_archived'
  | 'resource_restored'
  | 'resource_deleted'
  | 'resource_visited'
  | 'note_created'
  | 'note_updated'
  | 'note_deleted'
  | 'collection_created'
  | 'collection_updated'
  | 'collection_deleted'
  | 'relationship_added'
  | 'relationship_removed'
  | 'import_completed'
  | 'export_completed';

export async function logActivity(params: {
  userId: string;
  type: ActivityType;
  entityType: 'resource' | 'note' | 'collection' | 'relationship' | 'system';
  entityId?: string | null;
  title: string;
  details?: string;
}): Promise<void> {
  try {
    await prisma.activity.create({
      data: {
        userId: params.userId,
        type: params.type,
        entityType: params.entityType,
        entityId: params.entityId || null,
        title: params.title.slice(0, 200),
        details: (params.details || '').slice(0, 500),
      },
    });
  } catch (err) {
    console.warn('[ActivityLog] Failed to record activity:', err);
  }
}
