import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { FileText, PlayCircle, BookOpen, FlaskConical, Globe, Bookmark, GraduationCap } from 'lucide-react';
import type { GraphNodeData, ResourceType } from '@/types';
import { RESOURCE_TYPE_MAP } from '@/lib/constants';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { cn } from '@/lib/utils';

const TYPE_ICON: Record<ResourceType, typeof Globe> = {
  website: Globe,
  article: FileText,
  video: PlayCircle,
  documentation: BookOpen,
  research: FlaskConical,
  learning: GraduationCap,
  reference: Bookmark,
};

export const MemoryNode = memo(function MemoryNode({ data, selected }: NodeProps) {
  const nodeData = data as unknown as GraphNodeData & {
    dimmed?: boolean;
    highlighted?: boolean;
  };
  const typeMeta = RESOURCE_TYPE_MAP[nodeData.resourceType] || RESOURCE_TYPE_MAP.website;
  const TypeIcon = TYPE_ICON[nodeData.resourceType] || Globe;

  const isResearch = nodeData.resourceType === 'research';
  const isVideo = nodeData.resourceType === 'video';
  const isDocs = nodeData.resourceType === 'documentation';

  return (
    <div
      className={cn(
        'relative px-3 py-2.5 min-w-[175px] max-w-[230px] backdrop-blur-xl transition-all duration-200 cursor-pointer border',
        // Distinct shapes per resource type
        isResearch ? 'rounded-2xl border-dashed' : isVideo ? 'rounded-full px-4' : isDocs ? 'rounded-md' : 'rounded-xl',
        selected || nodeData.highlighted
          ? 'bg-[#16214d]/95 shadow-[0_0_28px_-4px_rgba(139,92,246,0.75)] scale-[1.04]'
          : 'bg-[#0b122c]/90 hover:bg-[#111b40]/95 shadow-glass',
        nodeData.dimmed && 'opacity-20 grayscale',
        !nodeData.matchesSearch && 'opacity-25'
      )}
      style={{
        borderColor: selected || nodeData.highlighted ? typeMeta.color : `${typeMeta.color}66`,
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !border-0 !opacity-0"
      />

      <div className="flex items-center gap-2.5">
        <ResourceFavicon src={nodeData.favicon} domain={nodeData.domain} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-white truncate leading-tight">
            {nodeData.title}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
            <TypeIcon className="h-3 w-3 shrink-0" style={{ color: typeMeta.color }} />
            <span className="truncate font-mono">{nodeData.domain}</span>
          </div>
        </div>
      </div>

      {!isVideo && (nodeData.degree > 0 || nodeData.collection) && (
        <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-white/[0.06] text-[10px] text-slate-400">
          <span className="truncate max-w-[125px] flex items-center gap-1">
            {nodeData.collection && (
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: nodeData.collection.color }}
              />
            )}
            <span className="truncate">{nodeData.collection?.name || nodeData.category}</span>
          </span>
          <span
            className="font-mono px-1.5 py-0.2 rounded bg-white/[0.06]"
            style={{ color: typeMeta.color }}
          >
            {nodeData.degree} links
          </span>
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !border-0 !opacity-0"
      />
    </div>
  );
});
