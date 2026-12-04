import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bookmark,
  Network,
  Search,
  Compass,
  Sparkles,
  FileText,
  Globe,
  PlayCircle,
  BookOpen,
  FlaskConical,
  ChevronDown,
  Shield,
  Puzzle,
  Layers,
} from 'lucide-react';
import { WebMemoryLogo } from '@/components/branding/WebMemoryLogo';
import { useAuth } from '@/lib/auth';

const FAQS = [
  {
    q: 'Does WebMemory require any paid API or external AI subscription?',
    a: 'No. WebMemory runs completely locally using SQLite FTS5 for instant full-text search, deterministic graph algorithms for knowledge connections, and transparent rule-based rediscovery. Zero paid APIs or subscriptions required.',
  },
  {
    q: 'How is WebMemory different from browser bookmarks?',
    a: 'Bookmarks bury URLs inside nested folders where they are forgotten. WebMemory lets you capture notes, highlights, tags, collections, and manual relationships—turning everything into an interactive visual knowledge graph you can search and rediscover.',
  },
  {
    q: 'Is my data private and secure?',
    a: 'Yes. Every account has isolated data enforced by JWT authentication and strict backend user-scoping. Passwords are hashed with bcrypt, and metadata fetching uses strict SSRF protections that block internal network addresses.',
  },
  {
    q: 'Can I import my existing browser bookmarks?',
    a: 'Absolutely. Export your bookmarks from Chrome, Edge, or Firefox as an HTML file (or prepare a CSV) and import them straight into WebMemory with automatic duplicate detection and folder-to-collection mapping.',
  },
  {
    q: 'How does the Chrome extension work?',
    a: 'Load the included Manifest V3 extension locally in Chrome Developer Mode. Click the WebMemory icon on any webpage to capture the URL, title, description, tags, collection, and quick notes directly to your account.',
  },
];

const GRAPH_PREVIEW_NODES = [
  { id: 1, x: '50%', y: '48%', label: 'Transformers Paper', type: 'Research', color: '#34d399' },
  { id: 2, x: '22%', y: '24%', label: 'Illustrated Transformer', type: 'Article', color: '#a78bfa' },
  { id: 3, x: '78%', y: '22%', label: 'Build GPT Video', type: 'Video', color: '#f472b6' },
  { id: 4, x: '20%', y: '74%', label: 'SQLite FTS5 Docs', type: 'Docs', color: '#38bdf8' },
  { id: 5, x: '80%', y: '72%', label: 'Evergreen Notes', type: 'Article', color: '#a78bfa' },
  { id: 6, x: '50%', y: '14%', label: 'React Flow Guide', type: 'Docs', color: '#38bdf8' },
];

export function LandingPage() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100 overflow-x-clip">
      {/* Subtle animated ambient orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-600/18 blur-[120px] animate-pulse-soft" />
        <div className="absolute top-1/4 -right-32 h-[480px] w-[480px] rounded-full bg-sky-500/14 blur-[120px] animate-pulse-soft" />
        <div className="absolute bottom-0 left-1/3 h-[420px] w-[420px] rounded-full bg-indigo-600/15 blur-[120px]" />
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#050816]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <WebMemoryLogo size="md" />
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors">How it Works</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#memory-map" className="hover:text-white transition-colors">Memory Map</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard" className="btn-primary text-sm px-4 py-2">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary text-sm px-4 py-2">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary text-sm px-4 py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-20">
        <div className="text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full bg-violet-500/10 border border-violet-400/25 px-3.5 py-1.5 text-xs font-medium text-violet-200 mb-6"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            <span>Your internet history should become your personal knowledge map</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-bold font-display tracking-tight leading-[1.06] text-white"
          >
            Never lose a piece of the{' '}
            <span className="gradient-text">internet again.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mt-6 text-base sm:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed"
          >
            Turn everything you discover online into a personal knowledge network.
            Save, annotate, connect, search, and rediscover your digital memory — with zero paid APIs.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          >
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary px-7 py-3.5 text-base w-full sm:w-auto">
              Start Building Your Memory
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#features" className="btn-secondary px-7 py-3.5 text-base w-full sm:w-auto">
              Explore Features
            </a>
          </motion.div>
        </div>

        {/* Interactive Graph Preview Hero Canvas */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.28 }}
          className="mt-16 max-w-5xl mx-auto glass rounded-3xl p-4 sm:p-6 border border-violet-500/20 relative overflow-hidden"
        >
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-500/70" />
              <span className="h-3 w-3 rounded-full bg-amber-400/70" />
              <span className="h-3 w-3 rounded-full bg-emerald-400/70" />
              <span className="ml-3 text-xs font-mono text-slate-400">webmemory://visual-memory-map</span>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/25">
              Interactive Graph Preview
            </span>
          </div>

          <div className="relative h-[300px] sm:h-[380px] rounded-2xl bg-[#060a1c] overflow-hidden border border-white/[0.05]">
            {/* Grid pattern */}
            <div
              className="absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)',
                backgroundSize: '26px 26px',
              }}
            />
            {/* Connecting lines SVG */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <line x1="50%" y1="48%" x2="22%" y2="24%" stroke="#8b5cf6" strokeOpacity="0.45" strokeWidth="1.5" />
              <line x1="50%" y1="48%" x2="78%" y2="22%" stroke="#f472b6" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="5 5" />
              <line x1="50%" y1="48%" x2="20%" y2="74%" stroke="#38bdf8" strokeOpacity="0.4" strokeWidth="1.5" />
              <line x1="50%" y1="48%" x2="80%" y2="72%" stroke="#a78bfa" strokeOpacity="0.45" strokeWidth="1.5" />
              <line x1="22%" y1="24%" x2="50%" y2="14%" stroke="#38bdf8" strokeOpacity="0.3" strokeWidth="1.5" />
              <line x1="78%" y1="22%" x2="50%" y2="14%" stroke="#818cf8" strokeOpacity="0.3" strokeWidth="1.5" />
              <line x1="20%" y1="74%" x2="80%" y2="72%" stroke="#34d399" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="4 4" />
            </svg>

            {GRAPH_PREVIEW_NODES.map((node, i) => (
              <motion.div
                key={node.id}
                animate={{ y: [0, i % 2 === 0 ? -7 : 7, 0] }}
                transition={{ duration: 4.5 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                style={{ left: node.x, top: node.y }}
                className="absolute -translate-x-1/2 -translate-y-1/2 glass px-3.5 py-2.5 rounded-xl border min-w-[130px] sm:min-w-[165px]"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 shadow-[0_0_10px_currentColor]"
                    style={{ backgroundColor: node.color, color: node.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] sm:text-xs font-semibold text-white truncate">{node.label}</div>
                    <div className="text-[9px] sm:text-[10px] text-slate-400">{node.type}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* How WebMemory Works */}
      <section id="how-it-works" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold font-display text-white">
            How <span className="gradient-text">WebMemory</span> Works
          </h2>
          <p className="text-slate-400 mt-3">Three effortless habits that compound into a lifelong personal knowledge base.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: Bookmark,
              title: 'Capture Anything',
              desc: 'Save webpages, papers, videos, and docs in one click via the Chrome extension or smart URL form with safe metadata extraction.',
            },
            {
              step: '02',
              icon: Network,
              title: 'Connect Ideas',
              desc: 'Organize with collections, Markdown notes, and tags—then visualize automatic and manual relationships inside your Memory Map.',
            },
            {
              step: '03',
              icon: Compass,
              title: 'Search & Rediscover',
              desc: 'Find anything instantly with Ctrl+K powered by SQLite FTS5, and resurface forgotten gems with transparent rule-based rediscovery.',
            },
          ].map((item) => (
            <div key={item.step} className="glass glass-hover rounded-2xl p-6 relative overflow-hidden">
              <span className="font-mono text-xs text-violet-400/70">{item.step}</span>
              <div className="h-11 w-11 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mt-3 mb-4">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold font-display text-white">{item.title}</h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Save Anything Section */}
      <section id="features" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-sky-400">Save Anything</span>
            <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mt-2">
              Every corner of the web, organized automatically.
            </h2>
            <p className="text-slate-400 mt-4 leading-relaxed">
              WebMemory classifies resources into clean visual node types—websites, research papers, documentation, articles, videos, and learning guides—with duplicate detection and safe metadata extraction.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-6">
              {[
                { icon: Globe, label: 'Websites & Tools', color: '#818cf8' },
                { icon: FileText, label: 'Articles & Blogs', color: '#a78bfa' },
                { icon: PlayCircle, label: 'YouTube & Videos', color: '#f472b6' },
                { icon: BookOpen, label: 'Documentation', color: '#38bdf8' },
                { icon: FlaskConical, label: 'Research Papers', color: '#34d399' },
                { icon: Puzzle, label: 'Chrome MV3 Extension', color: '#fbbf24' },
              ].map((t) => (
                <div key={t.label} className="glass rounded-xl p-3 flex items-center gap-2.5 text-sm text-slate-200">
                  <t.icon className="h-4 w-4 shrink-0" style={{ color: t.color }} />
                  <span>{t.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: Search, title: 'Instant FTS5 Search', desc: 'Hit Ctrl+K to search titles, URLs, domains, tags, collections, and notes with BM25 ranking.' },
              { icon: Layers, title: 'Rich Collections', desc: 'Color-coded workspaces for GATE prep, full-stack dev, AI research, and project ideas.' },
              { icon: FileText, title: 'Markdown Notes', desc: 'Write standalone or resource-linked notes with highlights, takeaways, and note-to-note links.' },
              { icon: Shield, title: 'Private & Secure', desc: 'Bcrypt, JWT, rate limits, strict per-user isolation, and SSRF-guarded metadata fetching.' },
            ].map((f) => (
              <div key={f.title} className="glass rounded-2xl p-5">
                <f.icon className="h-5 w-5 text-violet-300 mb-3" />
                <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Connect & Rediscover Highlight */}
      <section id="memory-map" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass rounded-3xl p-8 relative overflow-hidden">
            <div className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-violet-600/20 blur-3xl" />
            <Network className="h-8 w-8 text-violet-300 mb-4" />
            <h3 className="text-2xl font-bold font-display text-white">Connect Your Knowledge</h3>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">
              Automatically cluster resources by shared tags, domains, categories, and collections—or draw explicit manual relationships like prerequisite, follow-up, supports, and inspired-by.
            </p>
            <ul className="mt-5 space-y-2 text-xs text-slate-300">
              <li>• Drag, pan, zoom, and filter nodes smoothly</li>
              <li>• Highlight connected clusters and hide unrelated nodes</li>
              <li>• Click any node for instant notes, URLs, and link controls</li>
            </ul>
          </div>

          <div className="glass rounded-3xl p-8 relative overflow-hidden">
            <div className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-sky-500/20 blur-3xl" />
            <Compass className="h-8 w-8 text-sky-300 mb-4" />
            <h3 className="text-2xl font-bold font-display text-white">Rediscover Information</h3>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">
              Stop letting great articles vanish into archive limbo. WebMemory surfaces unvisited saves, random spotlights, old notes, and related clusters using transparent local rules.
            </p>
            <ul className="mt-5 space-y-2 text-xs text-slate-300">
              <li>• Random saved resource spotlight</li>
              <li>• Forgotten resources not visited recently</li>
              <li>• Real analytics charts tracking your weekly learning pace</li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold font-display text-white">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="glass rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white hover:bg-white/[0.03] transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-violet-300' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-sm text-slate-400 leading-relaxed">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer CTA */}
      <footer className="relative z-10 border-t border-white/[0.07] mt-16 py-12 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <WebMemoryLogo size="sm" />
            <p className="text-xs text-slate-500 mt-2">
              Your internet history should become your personal knowledge map.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-white transition-colors">Create Account</Link>
            <span className="text-slate-600">•</span>
            <span>Local-First · Zero Paid APIs</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
