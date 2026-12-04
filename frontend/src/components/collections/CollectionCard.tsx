import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Edit2, Trash2 } from 'lucide-react';
import type { CollectionSummary } from '@/types';
import { getCollectionIcon } from '@/components/ui/IconMap';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';

interface CollectionCardProps {
  collection: CollectionSummary;
  onEdit?: (collection: CollectionSummary) => void;
  onDelete?: (collection: CollectionSummary) => void;
}

export function CollectionCard({ collection, onEdit, onDelete }: CollectionCardProps) {
  const Icon = getCollectionIcon(collection.icon);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="group glass glass-hover rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden"
    >
      <div
        className="absolute -top-14 -right-14 h-32 w-32 rounded-full blur-3xl opacity-20 pointer-events-none transition-opacity group-hover:opacity-35"
        style={{ backgroundColor: collection.color }}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center border border-white/15 shrink-0"
            style={{ backgroundColor: `${collection.color}22`, color: collection.color }}
          >
            <Icon className="h-5 w-5" />
          </div>

          {(onEdit || onDelete) && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {onEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onEdit(collection);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
                  title="Edit collection"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onDelete(collection);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                  title="Delete collection"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <Link to={`/collections/${collection.id}`} className="block mt-4">
          <h3 className="text-base font-semibold font-display text-white group-hover:text-violet-200 transition-colors">
            {collection.name}
          </h3>
          <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[2rem]">
            {collection.description || 'Curated collection of related resources.'}
          </p>
        </Link>

        {collection.previewResources && collection.previewResources.length > 0 && (
          <div className="flex items-center -space-x-2 mt-4">
            {collection.previewResources.slice(0, 4).map((res) => (
              <ResourceFavicon
                key={res.id}
                src={res.favicon}
                domain={res.domain}
                size="sm"
                className="ring-2 ring-[#0c132b]"
              />
            ))}
          </div>
        )}
      </div>

      <Link
        to={`/collections/${collection.id}`}
        className="flex items-center justify-between mt-5 pt-3 border-t border-white/[0.06] text-xs"
      >
        <span className="font-medium text-slate-300">
          {collection.resourceCount ?? 0} {collection.resourceCount === 1 ? 'resource' : 'resources'}
        </span>
        <span className="inline-flex items-center gap-1 text-violet-300 group-hover:translate-x-0.5 transition-transform">
          Open <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </Link>
    </motion.div>
  );
}
