import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  RotateCcw,
  Link2,
  EyeOff,
  Eye,
  X,
  ExternalLink,
  Network,
  SlidersHorizontal,
  Unlink,
  ArrowUpRight,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { MemoryNode } from '@/components/graph/MemoryNode';
import { ConnectModal } from '@/components/graph/ConnectModal';
import { ResourceFavicon } from '@/components/ui/ResourceFavicon';
import { RESOURCE_TYPE_MAP } from '@/lib/constants';
import { safeExternalUrl } from '@/lib/utils';
import type { CollectionSummary, GraphEdgeItem, GraphNodeData } from '@/types';

const nodeTypes = {
  memoryNode: MemoryNode,
};

const EDGE_COLORS: Record<GraphEdgeItem['edgeType'], string> = {
  manual: '#c084fc',
  tag: '#38bdf8',
  collection: '#34d399',
  domain: '#fbbf24',
  category: '#64748b',
};

function MemoryMapInner() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { fitView } = useReactFlow();

  const [searchQ, setSearchQ] = useState('');
  const [category, setCategory] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [tag, setTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [hideUnrelated, setHideUnrelated] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [enabledEdges, setEnabledEdges] = useState<Record<string, boolean>>({
    manual: true,
    tag: true,
    collection: true,
    domain: true,
    category: false,
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const activeEdgeTypes = Object.entries(enabledEdges)
    .filter(([, on]) => on)
    .map(([k]) => k)
    .join(',');

  const { data: facets } = useQuery({
    queryKey: ['resource-facets'],
    queryFn: () =>
      apiRequest<{
        categories: Array<{ name: string; count: number }>;
        tags: Array<{ id: string; name: string; count: number }>;
      }>('/api/resources/meta/facets'),
  });

  const { data: collectionsData } = useQuery({
    queryKey: ['collections'],
    queryFn: () => apiRequest<{ collections: CollectionSummary[] }>('/api/collections'),
  });

  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (collectionId) params.set('collectionId', collectionId);
  if (tag) params.set('tag', tag);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (searchQ.trim()) params.set('q', searchQ.trim());
  params.set('edgeTypes', activeEdgeTypes || 'manual');
  params.set('includeAuto', activeEdgeTypes.split(',').some((t) => t !== 'manual') ? 'true' : 'false');

  const { data, isLoading } = useQuery({
    queryKey: ['graph', params.toString()],
    queryFn: () =>
      apiRequest<{
        nodes: Array<{ id: string; type: string; position: { x: number; y: number }; data: GraphNodeData }>;
        edges: GraphEdgeItem[];
        stats: { nodeCount: number; edgeCount: number; manualEdgeCount: number; groupCount: number };
      }>(`/api/graph?${params.toString()}`),
  });

  const neighborIds = useMemo(() => {
    if (!selectedNodeId || !data) return new Set<string>();
    const set = new Set<string>([selectedNodeId]);
    for (const e of data.edges) {
      if (e.source === selectedNodeId) set.add(e.target);
      if (e.target === selectedNodeId) set.add(e.source);
    }
    return set;
  }, [selectedNodeId, data]);

  // Sync fetched graph into React Flow state
  useEffect(() => {
    if (!data) return;

    const visibleNodes = data.nodes
      .filter((n) => {
        if (hideUnrelated && selectedNodeId) return neighborIds.has(n.id);
        return true;
      })
      .map((n) => {
        const isNeighbor = selectedNodeId ? neighborIds.has(n.id) : false;
        return {
          ...n,
          selected: n.id === selectedNodeId,
          data: {
            ...n.data,
            dimmed: Boolean(selectedNodeId && !hideUnrelated && !isNeighbor),
            highlighted: Boolean(selectedNodeId && isNeighbor && n.id !== selectedNodeId),
          },
        };
      });

    const visibleNodeSet = new Set(visibleNodes.map((n) => n.id));

    const flowEdges: Edge[] = data.edges
      .filter((e) => visibleNodeSet.has(e.source) && visibleNodeSet.has(e.target))
      .map((e) => {
        const isConnected = selectedNodeId
          ? e.source === selectedNodeId || e.target === selectedNodeId
          : false;
        const color = EDGE_COLORS[e.edgeType];

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.edgeType === 'manual' || isConnected ? e.label : undefined,
          animated: e.edgeType === 'manual' && isConnected,
          style: {
            stroke: color,
            strokeWidth: e.edgeType === 'manual' ? (isConnected ? 3 : 2) : isConnected ? 2.2 : 1.1,
            opacity: selectedNodeId ? (isConnected ? 0.95 : 0.08) : e.edgeType === 'manual' ? 0.85 : 0.35,
            strokeDasharray: e.edgeType === 'category' || e.edgeType === 'domain' ? '4 4' : undefined,
          },
          labelStyle: {
            fill: '#e2e8f0',
            fontSize: 10,
            fontWeight: 600,
          },
          labelBgStyle: {
            fill: '#090f24',
            fillOpacity: 0.9,
          },
          labelBgPadding: [5, 3] as [number, number],
          labelBgBorderRadius: 6,
        };
      });

    setNodes(visibleNodes);
    setEdges(flowEdges);
  }, [data, selectedNodeId, hideUnrelated, neighborIds, setNodes, setEdges]);

  const handleResetLayout = useCallback(() => {
    setSelectedNodeId(null);
    setHideUnrelated(false);
    if (data) {
      setNodes((curr) =>
        curr.map((n) => {
          const orig = data.nodes.find((o) => o.id === n.id);
          return orig ? { ...n, position: orig.position } : n;
        })
      );
    }
    setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 80);
  }, [data, fitView, setNodes]);

  const selectedNode = useMemo(
    () => data?.nodes.find((n) => n.id === selectedNodeId) || null,
    [data, selectedNodeId]
  );

  const selectedEdges = useMemo(() => {
    if (!selectedNodeId || !data) return [];
    return data.edges
      .filter((e) => e.source === selectedNodeId || e.target === selectedNodeId)
      .map((e) => {
        const otherId = e.source === selectedNodeId ? e.target : e.source;
        const otherNode = data.nodes.find((n) => n.id === otherId);
        return { ...e, otherNode };
      })
      .filter((e) => e.otherNode);
  }, [selectedNodeId, data]);

  const deleteRelMutation = useMutation({
    mutationFn: (relId: string) =>
      apiRequest(`/api/graph/relationships/${relId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Manual connection removed.');
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleEdgeType = (key: string) => {
    setEnabledEdges((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col relative overflow-hidden">
      {/* Top Graph Toolbar */}
      <div className="z-20 border-b border-white/[0.08] bg-[#070b1e]/90 backdrop-blur-xl px-4 py-3 flex flex-wrap items-center gap-2.5 justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 shrink-0">
            <Network className="h-5 w-5 text-violet-300" />
            <h1 className="text-sm sm:text-base font-bold font-display text-white">Visual Memory Map</h1>
          </div>

          <div className="relative flex-1 max-w-xs">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Find node..."
              className="input-field py-1.5 pl-8 text-xs"
            />
          </div>

          {data && (
            <span className="hidden xl:inline-flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>{data.stats.nodeCount} nodes</span>
              <span>•</span>
              <span>{data.stats.edgeCount} links</span>
              <span>•</span>
              <span className="text-violet-300">{data.stats.manualEdgeCount} manual</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`btn-secondary py-1.5 px-3 text-xs ${showFilters ? 'border-violet-400/50 bg-violet-500/20 text-white' : ''}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>

          {selectedNodeId && (
            <button
              type="button"
              onClick={() => setHideUnrelated((h) => !h)}
              className={`btn-secondary py-1.5 px-3 text-xs ${hideUnrelated ? 'border-sky-400/50 bg-sky-500/20 text-sky-100' : ''}`}
            >
              {hideUnrelated ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideUnrelated ? 'Show All' : 'Focus'}
            </button>
          )}

          <button
            type="button"
            onClick={handleResetLayout}
            className="btn-secondary py-1.5 px-3 text-xs"
            title="Reset positions and zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="btn-primary py-1.5 px-3 text-xs"
          >
            <Link2 className="h-3.5 w-3.5" />
            Connect Nodes
          </button>
        </div>
      </div>

      {/* Collapsible Filter Bar */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="z-20 overflow-hidden border-b border-white/[0.08] bg-[#080d22]/95 backdrop-blur-xl"
          >
            <div className="px-4 py-3 flex flex-wrap items-center gap-3">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field py-1.5 text-xs w-36">
                <option value="" className="bg-[#090f24]">All categories</option>
                {facets?.categories.map((c) => (
                  <option key={c.name} value={c.name} className="bg-[#090f24]">{c.name}</option>
                ))}
              </select>

              <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="input-field py-1.5 text-xs w-40">
                <option value="" className="bg-[#090f24]">All collections</option>
                {collectionsData?.collections.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#090f24]">{c.name}</option>
                ))}
              </select>

              <select value={tag} onChange={(e) => setTag(e.target.value)} className="input-field py-1.5 text-xs w-36">
                <option value="" className="bg-[#090f24]">All tags</option>
                {facets?.tags.map((t) => (
                  <option key={t.id} value={t.name} className="bg-[#090f24]">#{t.name}</option>
                ))}
              </select>

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="input-field py-1.5 text-xs w-36"
                title="Saved after date"
              />

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <span className="text-[11px] text-slate-400 mr-1">Edges:</span>
                {(['manual', 'tag', 'collection', 'domain', 'category'] as const).map((edgeKey) => (
                  <button
                    key={edgeKey}
                    type="button"
                    onClick={() => toggleEdgeType(edgeKey)}
                    className={`text-[11px] px-2 py-1 rounded-full border transition-all capitalize ${
                      enabledEdges[edgeKey]
                        ? 'text-white bg-white/[0.1] border-white/25'
                        : 'text-slate-500 bg-transparent border-white/[0.06]'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full mr-1.5"
                      style={{ backgroundColor: EDGE_COLORS[edgeKey], opacity: enabledEdges[edgeKey] ? 1 : 0.3 }}
                    />
                    {edgeKey}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Graph Canvas */}
      <div className="flex-1 relative bg-[#040714]">
        {isLoading ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            Building your visual knowledge graph...
          </div>
        ) : !data?.nodes.length ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6">
            <Network className="h-12 w-12 text-violet-400/50 mb-3" />
            <h2 className="text-lg font-semibold font-display text-white">No nodes match this view</h2>
            <p className="text-sm text-slate-400 max-w-sm mt-1">
              Save resources or clear your filters to visualize your connected internet memory.
            </p>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            onNodeClick={(_evt, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setHideUnrelated(false);
            }}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            minZoom={0.18}
            maxZoom={2.2}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={26}
              size={1.2}
              color="rgba(148, 163, 184, 0.16)"
            />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const rt = (n.data as unknown as GraphNodeData)?.resourceType;
                return RESOURCE_TYPE_MAP[rt]?.color || '#8b5cf6';
              }}
              maskColor="rgba(5, 8, 22, 0.72)"
            />
          </ReactFlow>
        )}

        {/* Legend pill */}
        <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 glass rounded-full px-4 py-1.5 items-center gap-4 text-[11px] text-slate-300 pointer-events-none">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" />Article</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" />Docs</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" />Research</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pink-400" />Video</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-indigo-400" />Website</span>
        </div>

        {/* Node Details Slide-Over Panel */}
        <AnimatePresence>
          {selectedNode && (
            <motion.aside
              initial={{ x: 360, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 360, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="absolute top-3 right-3 bottom-3 w-[340px] max-w-[calc(100%-1.5rem)] z-30 glass-strong rounded-2xl flex flex-col overflow-hidden border border-violet-500/25"
            >
              <div className="p-4 border-b border-white/[0.08] flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <ResourceFavicon src={selectedNode.data.favicon} domain={selectedNode.data.domain} size="md" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                      {selectedNode.data.title}
                    </h3>
                    <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      {selectedNode.data.domain}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="flex gap-2">
                  <a
                    href={safeExternalUrl(selectedNode.data.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary flex-1 py-2 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open URL
                  </a>
                  <Link
                    to={`/resources/${selectedNode.id}`}
                    className="btn-secondary flex-1 py-2 text-xs"
                  >
                    Details <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {selectedNode.data.description && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Summary</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{selectedNode.data.description}</p>
                  </div>
                )}

                {selectedNode.data.personalNotes && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Personal Notes</div>
                    <p className="text-xs text-slate-300 bg-white/[0.04] border border-white/[0.07] rounded-xl p-2.5 leading-relaxed whitespace-pre-wrap">
                      {selectedNode.data.personalNotes}
                    </p>
                  </div>
                )}

                {selectedNode.data.tags.length > 0 && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Tags</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.data.tags.map((t) => (
                        <span key={t.id} className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/25">
                          #{t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500">
                      Connections ({selectedEdges.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setConnectOpen(true)}
                      className="text-[11px] text-violet-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <Link2 className="h-3 w-3" /> Add link
                    </button>
                  </div>

                  {selectedEdges.length === 0 ? (
                    <p className="text-xs text-slate-500">Isolated node — connect it to another resource!</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedEdges.map((edge) => (
                        <div
                          key={edge.id}
                          className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-2.5 py-2 flex items-center gap-2"
                        >
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: EDGE_COLORS[edge.edgeType] }}
                          />
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(edge.otherNode!.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="text-xs text-white truncate hover:text-violet-300">
                              {edge.otherNode!.data.title}
                            </div>
                            <div className="text-[10px] text-slate-400 capitalize">
                              {edge.edgeType}: {edge.label}
                            </div>
                          </button>
                          {edge.edgeType === 'manual' && edge.relationshipId && (
                            <button
                              type="button"
                              onClick={() => deleteRelMutation.mutate(edge.relationshipId!)}
                              className="p-1 text-slate-500 hover:text-rose-300"
                              title="Remove manual link"
                            >
                              <Unlink className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <ConnectModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        defaultSourceId={selectedNodeId || undefined}
      />
    </div>
  );
}

export function MemoryMapPage() {
  return (
    <ReactFlowProvider>
      <MemoryMapInner />
    </ReactFlowProvider>
  );
}
