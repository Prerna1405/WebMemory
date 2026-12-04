import {
  Folder,
  Code2,
  Brain,
  GraduationCap,
  Layers,
  Sparkles,
  BookOpen,
  Globe,
  Database,
  Shield,
  Briefcase,
  Lightbulb,
  type LucideIcon,
} from 'lucide-react';

export const COLLECTION_ICON_MAP: Record<string, LucideIcon> = {
  Folder,
  Code2,
  Brain,
  GraduationCap,
  Layers,
  Sparkles,
  BookOpen,
  Globe,
  Database,
  Shield,
  Briefcase,
  Lightbulb,
};

export function getCollectionIcon(name?: string): LucideIcon {
  if (!name) return Folder;
  return COLLECTION_ICON_MAP[name] || Folder;
}
