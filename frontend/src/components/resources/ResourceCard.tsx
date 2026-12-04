import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ExternalLink,
  Network,
  FileText,
  Star,
  Archive,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Resource } from '@/types';
import { RESOURCE_TYPE_MAP } from '@/lib/constants';
import { cn, formatRelativeDate, safeExternalUrl } from '@/lib/utils';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';

interface ResourceCardProps {
  resource: Resource;
  onVisit?: (resource: Resource) => void;
  onArchiveToggle?: (resource: Resource) => void;
  onDelete?: (resource: Resource) => void;
  compact?: boolean;
  reasonLabel?: string;
}

export function ResourceCard({
  resource,
  onVisit,
  onArchiveToggle,
  onDelete,
  compact = false,
  reasonLabel,
}: ResourceCardProps) {
  const typeMeta = RESOURCE_TYPE_MAP[resource.resourceType] || RESOURCE_TYPE_MAP.website;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={cn(
        'group glass glass-hover rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden',
        resource.isArchived && 'opacity-75'
      )}
    >
      {/* Subtle top accent line */}
      <div
        className="absolute inset-x-0 top-0 h-[2px] opacity-60"
        style={{
          background: `linear-gradient(90deg, ${typeMeta.color}, transparent 75%)`,
        }}
      />

      <div>
        <div className="flex items-start gap-3">
          <ResourceFavicon src={resource.favicon} domain={resource.domain} />
          <div className="min-w-0 flex-1">
            <Link
              to={`/resources/${resource.id}`}
              className="block text-sm font-semibold text-slate-100 hover:text-violet-300 transition-colors line-clamp-2 leading-snug"
            >
              {resource.title}
            </Link>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] font-mono text-slate-400 truncate">{resource.domain}</span>
              <span className="text-slate-600">•</span>
              <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded-md border', typeMeta.bg, typeMeta.border)} style={{ color: typeMeta.color }}>
                {typeMeta.label}
              </span>
            </div>
          </div>

          <a
            href={safeExternalUrl(resource.url)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onVisit?.(resource)}
            className="rounded-lg p-1.5 text-slate-400 hover:text-sky-300 hover:bg-white/[0.08] transition-colors shrink-0"
            title="Open original page"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {!compact && resource.description && (
          <p className="text-xs text-slate-400 mt-3 line-clamp-2 leading-relaxed">
            {resource.description}
          </p>
        )}

        {reasonLabel && (
          <div className="mt-2.5 text-[11px] text-sky-300/90 bg-sky-500/10 border border-sky-500/20 rounded-lg px-2 py-1 inline-block">
            {reasonLabel}
          </div>
        )}

        {resource.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {resource.tags.slice(0, compact ? 2 : 4).map((tag) => (
              <span
                key={tag.id}
                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-slate-300 border border-white/[0.08]"
              >
                #{tag.name}
              </span>
            ))}
            {resource.tags.length > (compact ? 2 : 4) && (
              <span className="text-[10px] text-slate-500 px-1">
                +{resource.tags.length - (compact ? 2 : 4)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-slate-400">
        <div className="flex items-center gap-2.5 min-w-0">
          {resource.collection && (
            <Link
              to={`/collections/${resource.collection.id}`}
              className="inline-flex items-center gap-1.5 truncate hover:text-white transition-colors"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: resource.collection.color }}
              />
              <span className="truncate max-w-[110px]">{resource.collection.name}</span>
            </Link>
          )}
          <span className="inline-flex items-center gap-1 text-amber-300/80" title={`Importance ${resource.importance}/5`}>
            <Star className="h-3 w-3 fill-amber-400/70 text-amber-400" />
            {resource.importance}
          </span>
          {(resource.connectionCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-violet-300/80" title="Connected resources">
              <Network className="h-3 w-3" />
              {resource.connectionCount}
            </span>
          )}
          {(resource.noteCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-sky-300/80" title="Linked notes">
              <FileText className="h-3 w-3" />
              {resource.noteCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden sm:inline text-[10px] text-slate-500 mr-1">
            {formatRelativeDate(resource.savedAt)}
          </span>
          {onArchiveToggle && (
            <button
              type="button"
              onClick={() => onArchiveToggle(resource)}
              className="opacity-0 group-hover:opacity-100 rounded-md p-1 hover:bg-white/[0.08] hover:text-white transition-all"
              title={resource.isArchived ? 'Restore' : 'Archive'}
            >
              {resource.isArchived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(resource)}
              className="opacity-0 group-hover:opacity-100 rounded-md p-1 hover:bg-rose-500/20 hover:text-rose-300 transition-all"
              title="Delete resource"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
