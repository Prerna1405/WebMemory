export type ResourceType =
  | 'website'
  | 'article'
  | 'video'
  | 'documentation'
  | 'research'
  | 'learning'
  | 'reference';

export interface User {
  id: string;
  email: string;
  name: string;
  bio?: string;
  avatarColor: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  resourceCount?: number;
  count?: number;
}

export interface CollectionSummary {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  resourceCount?: number;
  createdAt?: string;
  updatedAt?: string;
  previewResources?: Array<{
    id: string;
    title: string;
    domain: string;
    favicon: string | null;
    resourceType: ResourceType;
  }>;
}

export interface Resource {
  id: string;
  url: string;
  normalizedUrl: string;
  title: string;
  domain: string;
  description: string;
  favicon: string | null;
  thumbnail: string | null;
  resourceType: ResourceType;
  category: string;
  personalNotes: string;
  highlights: string;
  keyTakeaways: string;
  importance: number;
  isArchived: boolean;
  visitCount: number;
  savedAt: string;
  lastVisitedAt: string | null;
  updatedAt: string;
  collectionId: string | null;
  collection: CollectionSummary | null;
  tags: Tag[];
  connectionCount?: number;
  noteCount?: number;
  score?: number;
  reasons?: string[];
}

export interface ResourceRelationshipItem {
  id: string;
  direction: 'outgoing' | 'incoming';
  relationshipType: string;
  note: string;
  createdAt: string;
  resource: {
    id: string;
    title: string;
    url: string;
    domain: string;
    favicon: string | null;
    resourceType: ResourceType;
    category: string;
  };
}

export interface Note {
  id: string;
  title: string;
  content: string;
  highlights: string;
  keyPoints: string;
  tags: string;
  isPinned: boolean;
  resourceId: string | null;
  resource?: {
    id: string;
    title: string;
    domain: string;
    favicon?: string | null;
    url?: string;
  } | null;
  linkedNotes?: Array<{
    linkId: string;
    direction: 'outgoing' | 'incoming';
    label: string;
    note: { id: string; title: string };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceDetail extends Resource {
  notes: Note[];
  relationships: ResourceRelationshipItem[];
  related: Resource[];
}

export interface ActivityItem {
  id: string;
  type: string;
  entityType: string;
  entityId: string | null;
  title: string;
  details: string;
  createdAt: string;
}

export interface GraphNodeData {
  [key: string]: unknown;
  id: string;
  title: string;
  url: string;
  domain: string;
  description: string;
  favicon: string | null;
  resourceType: ResourceType;
  category: string;
  personalNotes: string;
  importance: number;
  savedAt: string;
  collection: CollectionSummary | null;
  tags: Tag[];
  noteCount: number;
  degree: number;
  groupName: string;
  matchesSearch: boolean;
}

export interface GraphEdgeItem {
  id: string;
  source: string;
  target: string;
  edgeType: 'manual' | 'tag' | 'collection' | 'category' | 'domain';
  label: string;
  relationshipId?: string;
  relationshipType?: string;
  note?: string;
  weight: number;
}
