import type { ResourceType } from '@/types';

export const RESOURCE_TYPES: Array<{
  value: ResourceType;
  label: string;
  color: string;
  border: string;
  bg: string;
}> = [
  { value: 'website', label: 'Website', color: '#818cf8', border: 'border-indigo-400/40', bg: 'bg-indigo-500/15' },
  { value: 'article', label: 'Article', color: '#a78bfa', border: 'border-violet-400/40', bg: 'bg-violet-500/15' },
  { value: 'video', label: 'Video', color: '#f472b6', border: 'border-pink-400/40', bg: 'bg-pink-500/15' },
  { value: 'documentation', label: 'Docs', color: '#38bdf8', border: 'border-sky-400/40', bg: 'bg-sky-500/15' },
  { value: 'research', label: 'Research', color: '#34d399', border: 'border-emerald-400/40', bg: 'bg-emerald-500/15' },
  { value: 'learning', label: 'Learning', color: '#fbbf24', border: 'border-amber-400/40', bg: 'bg-amber-500/15' },
  { value: 'reference', label: 'Reference', color: '#22d3ee', border: 'border-cyan-400/40', bg: 'bg-cyan-500/15' },
];

export const RESOURCE_TYPE_MAP = Object.fromEntries(
  RESOURCE_TYPES.map((t) => [t.value, t])
) as Record<ResourceType, (typeof RESOURCE_TYPES)[number]>;

export const CATEGORIES = [
  'General',
  'Engineering',
  'AI & ML',
  'Research',
  'Learning',
  'Design',
  'Security',
  'Reading',
  'Productivity',
  'Career',
];

export const COLLECTION_COLORS = [
  '#8b5cf6',
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#f43f5e',
];

export const COLLECTION_ICONS = [
  'Folder',
  'Code2',
  'Brain',
  'GraduationCap',
  'Layers',
  'Sparkles',
  'BookOpen',
  'Globe',
  'Database',
  'Shield',
  'Briefcase',
  'Lightbulb',
];

export const RELATIONSHIP_TYPES = [
  { value: 'related', label: 'Related to' },
  { value: 'prerequisite', label: 'Prerequisite for' },
  { value: 'follow-up', label: 'Follow-up to' },
  { value: 'supports', label: 'Supports' },
  { value: 'contradicts', label: 'Contrasts with' },
  { value: 'reference', label: 'References' },
  { value: 'inspired-by', label: 'Inspired by' },
];

export const CHART_COLORS = [
  '#8b5cf6',
  '#38bdf8',
  '#6366f1',
  '#10b981',
  '#f472b6',
  '#f59e0b',
  '#22d3ee',
  '#a78bfa',
];
