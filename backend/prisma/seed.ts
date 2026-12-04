import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { rebuildAllFts } from '../src/lib/fts';
import { fallbackFavicon, normalizeUrl } from '../src/lib/url';

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

async function seed() {
  console.log('Seeding WebMemory database...');

  const demoEmail = 'demo@webmemory.app';
  let user = await prisma.user.findUnique({ where: { email: demoEmail } });

  if (user) {
    console.log('Demo user already exists. Skipping duplicate seed (delete dev.db to re-seed cleanly).');
    await rebuildAllFts();
    return;
  }

  const passwordHash = await bcrypt.hash('WebMemory123!', 12);
  user = await prisma.user.create({
    data: {
      email: demoEmail,
      name: 'Alex Mercer',
      bio: 'Software engineer mapping systems design, full-stack web dev, and AI research.',
      avatarColor: '#8b5cf6',
      passwordHash,
    },
  });

  const collectionDefs = [
    { name: 'Full Stack Development', description: 'React, TypeScript, Express, API architecture, and web performance.', icon: 'Code2', color: '#8b5cf6' },
    { name: 'AI Research', description: 'Papers, architectures, transformers, retrieval, and ML fundamentals.', icon: 'Brain', color: '#06b6d4' },
    { name: 'GATE Preparation', description: 'Algorithms, operating systems, DBMS, computer networks, and theory.', icon: 'GraduationCap', color: '#10b981' },
    { name: 'Software Engineering', description: 'Distributed systems, design patterns, databases, and reliability.', icon: 'Layers', color: '#3b82f6' },
    { name: 'Project Ideas', description: 'Inspiration, design references, and open-source tools to build from.', icon: 'Sparkles', color: '#f59e0b' },
    { name: 'Personal Learning', description: 'Evergreen guides on focus, writing, and knowledge management.', icon: 'BookOpen', color: '#ec4899' },
  ];

  const collections = new Map<string, string>();
  for (const col of collectionDefs) {
    const created = await prisma.collection.create({
      data: { userId: user.id, ...col },
    });
    collections.set(col.name, created.id);
  }

  const tagDefs = [
    { name: 'react', color: '#38bdf8' },
    { name: 'typescript', color: '#3b82f6' },
    { name: 'databases', color: '#10b981' },
    { name: 'sqlite', color: '#14b8a6' },
    { name: 'transformers', color: '#8b5cf6' },
    { name: 'papers', color: '#a78bfa' },
    { name: 'algorithms', color: '#f59e0b' },
    { name: 'system-design', color: '#6366f1' },
    { name: 'performance', color: '#ec4899' },
    { name: 'security', color: '#ef4444' },
    { name: 'ui-ux', color: '#d946ef' },
    { name: 'knowledge-graphs', color: '#06b6d4' },
  ];

  const tags = new Map<string, string>();
  for (const t of tagDefs) {
    const created = await prisma.tag.create({
      data: { userId: user.id, ...t },
    });
    tags.set(t.name, created.id);
  }

  const resourceDefs = [
    {
      url: 'https://react.dev/learn/thinking-in-react',
      title: 'Thinking in React — Official Docs',
      description: 'The canonical mental model for breaking UIs into component hierarchies and managing state cleanly.',
      resourceType: 'documentation',
      category: 'Engineering',
      collection: 'Full Stack Development',
      tags: ['react', 'typescript', 'ui-ux'],
      importance: 5,
      visitCount: 8,
      savedDaysAgo: 2,
      visitedDaysAgo: 1,
      notes: 'Start with a static version, identify minimal UI state, then decide where state should live.',
      takeaways: '- Break UI into single-responsibility components\n- Keep derived values computed during render\n- Inverse data flow via callbacks',
    },
    {
      url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
      title: 'TypeScript Handbook',
      description: 'Comprehensive guide to TypeScript type system, narrowing, generics, and utility types.',
      resourceType: 'documentation',
      category: 'Engineering',
      collection: 'Full Stack Development',
      tags: ['typescript', 'react'],
      importance: 5,
      visitCount: 6,
      savedDaysAgo: 9,
      visitedDaysAgo: 3,
      notes: 'Revisit conditional types and mapped types when designing generic API wrappers.',
      takeaways: '- Prefer discriminated unions over loose optional flags\n- Use `unknown` over `any` at API boundaries',
    },
    {
      url: 'https://arxiv.org/abs/1706.03762',
      title: 'Attention Is All You Need (Transformer Paper)',
      description: 'Seminal research paper introducing the Transformer architecture based solely on attention mechanisms.',
      resourceType: 'research',
      category: 'AI & ML',
      collection: 'AI Research',
      tags: ['transformers', 'papers'],
      importance: 5,
      visitCount: 11,
      savedDaysAgo: 34,
      visitedDaysAgo: 12,
      notes: 'Scaled dot-product attention divides by sqrt(d_k) to prevent vanishing softmax gradients.',
      takeaways: '- Self-attention replaces recurrence with parallelizable matrix ops\n- Multi-head attention attends to multiple representation subspaces\n- Positional encoding injects sequence order',
    },
    {
      url: 'https://jalammar.github.io/illustrated-transformer/',
      title: 'The Illustrated Transformer',
      description: 'Visual step-by-step walkthrough of encoder-decoder blocks, Q/K/V matrices, and attention heads.',
      resourceType: 'article',
      category: 'AI & ML',
      collection: 'AI Research',
      tags: ['transformers', 'papers', 'ui-ux'],
      importance: 5,
      visitCount: 9,
      savedDaysAgo: 28,
      visitedDaysAgo: 7,
      notes: 'Best intuitive companion to the original Vaswani et al. paper.',
      takeaways: '- Query, Key, Value intuition made crystal clear\n- Visualized softmax weighting across tokens',
    },
    {
      url: 'https://www.sqlite.org/fts5.html',
      title: 'SQLite FTS5 Extension Documentation',
      description: 'Official reference for full-text search virtual tables, BM25 ranking, tokenizers, and prefix queries.',
      resourceType: 'documentation',
      category: 'Engineering',
      collection: 'Software Engineering',
      tags: ['sqlite', 'databases', 'performance'],
      importance: 5,
      visitCount: 7,
      savedDaysAgo: 6,
      visitedDaysAgo: 2,
      notes: 'Porter tokenizer handles stemming great for personal knowledge search without external infrastructure.',
      takeaways: '- Use `UNINDEXED` for ID/tenant columns\n- Sanitize MATCH expressions to avoid syntax injection',
    },
    {
      url: 'https://use-the-index-luke.com/',
      title: 'Use The Index, Luke — SQL Indexing Guide',
      description: 'Practical guide to B-tree indexes, execution plans, and query performance for developers.',
      resourceType: 'learning',
      category: 'Engineering',
      collection: 'GATE Preparation',
      tags: ['databases', 'performance', 'algorithms'],
      importance: 4,
      visitCount: 4,
      savedDaysAgo: 22,
      visitedDaysAgo: 18,
      notes: 'Column order in composite indexes matters tremendously for range filters.',
      takeaways: '- Leftmost prefix rule for B-tree indexes\n- Covering indexes eliminate heap lookups',
    },
    {
      url: 'https://github.com/donnemartin/system-design-primer',
      title: 'The System Design Primer',
      description: 'Learn how to design large-scale distributed systems with caching, sharding, load balancers, and queues.',
      resourceType: 'reference',
      category: 'Engineering',
      collection: 'Software Engineering',
      tags: ['system-design', 'databases', 'performance'],
      importance: 5,
      visitCount: 10,
      savedDaysAgo: 15,
      visitedDaysAgo: 4,
      notes: 'Great checklist for latency numbers, CAP theorem, and consistency trade-offs.',
      takeaways: '- Always clarify read/write ratios first\n- Cache-aside works cleanly for read-heavy workloads',
    },
    {
      url: 'https://developer.mozilla.org/en-US/docs/Web/Security',
      title: 'MDN Web Security Guide',
      description: 'Essential browser and server security topics including CSP, CORS, XSS prevention, and HTTPS.',
      resourceType: 'documentation',
      category: 'Security',
      collection: 'Full Stack Development',
      tags: ['security', 'performance'],
      importance: 4,
      visitCount: 3,
      savedDaysAgo: 18,
      visitedDaysAgo: null,
      notes: 'Use Helmet headers and never render untrusted HTML without sanitization.',
      takeaways: '- Validate URLs against SSRF allow/deny rules\n- Strict CORS policies prevent unauthorized cross-origin reads',
    },
    {
      url: 'https://owasp.org/www-community/attacks/Server_Side_Request_Forgery',
      title: 'OWASP SSRF Prevention Reference',
      description: 'How Server-Side Request Forgery attacks work and how to defend metadata fetchers and proxies.',
      resourceType: 'research',
      category: 'Security',
      collection: 'Software Engineering',
      tags: ['security', 'system-design'],
      importance: 5,
      visitCount: 5,
      savedDaysAgo: 12,
      visitedDaysAgo: 5,
      notes: 'Must resolve DNS and validate every hop on HTTP redirects.',
      takeaways: '- Block loopback, link-local, RFC1918, and cloud metadata IPs\n- Use manual redirect handling',
    },
    {
      url: 'https://cp-algorithms.com/',
      title: 'Algorithms for Competitive Programming',
      description: 'Detailed explanations and implementations of graphs, DP, trees, and number theory algorithms.',
      resourceType: 'learning',
      category: 'Learning',
      collection: 'GATE Preparation',
      tags: ['algorithms', 'knowledge-graphs'],
      importance: 4,
      visitCount: 6,
      savedDaysAgo: 31,
      visitedDaysAgo: 14,
      notes: 'Review Dijkstra, Bellman-Ford, and strongly connected components before mock tests.',
      takeaways: '- Graph traversals form the backbone of recommendation & layout engines',
    },
    {
      url: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
      title: "Let's build GPT: from scratch, in code, spelled out",
      description: 'Hands-on video lecture building a generative pre-trained transformer from first principles.',
      resourceType: 'video',
      category: 'AI & ML',
      collection: 'AI Research',
      tags: ['transformers', 'algorithms'],
      importance: 5,
      visitCount: 4,
      savedDaysAgo: 25,
      visitedDaysAgo: 19,
      notes: 'Pause and implement each attention mask manually for best retention.',
      takeaways: '- Causal self-attention uses a lower-triangular mask',
    },
    {
      url: 'https://www.youtube.com/watch?v=8pTEmbeENF4',
      title: 'The Future of Programming — Bret Victor',
      description: 'Classic talk exploring direct manipulation, immediate feedback loops, and visual thinking tools.',
      resourceType: 'video',
      category: 'Design',
      collection: 'Project Ideas',
      tags: ['ui-ux', 'knowledge-graphs'],
      importance: 4,
      visitCount: 2,
      savedDaysAgo: 40,
      visitedDaysAgo: null,
      notes: 'Core inspiration for making knowledge tools spatial and interactive.',
      takeaways: '- Creators need an immediate connection to what they create',
    },
    {
      url: 'https://notes.andymatuschak.org/Evergreen_notes',
      title: 'Evergreen Notes — Andy Matuschak',
      description: 'Principles for writing atomic, concept-oriented, densely linked personal knowledge notes.',
      resourceType: 'article',
      category: 'Reading',
      collection: 'Personal Learning',
      tags: ['knowledge-graphs', 'ui-ux'],
      importance: 5,
      visitCount: 7,
      savedDaysAgo: 19,
      visitedDaysAgo: 6,
      notes: 'Atomic notes are far easier to link across unrelated projects.',
      takeaways: '- Atomic: one idea per note\n- Concept-oriented: organize by topic, not source\n- Densely linked across domains',
    },
    {
      url: 'https://reactflow.dev/learn',
      title: 'React Flow — Building Interactive Node Graphs',
      description: 'Documentation for building customizable node-based editors and visual knowledge graphs in React.',
      resourceType: 'documentation',
      category: 'Engineering',
      collection: 'Project Ideas',
      tags: ['react', 'knowledge-graphs', 'ui-ux'],
      importance: 4,
      visitCount: 5,
      savedDaysAgo: 4,
      visitedDaysAgo: 1,
      notes: 'Great fit for WebMemory Visual Memory Map with custom nodes and minimap.',
      takeaways: '- Use memoized custom node components for smooth panning',
    },
    {
      url: 'https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3',
      title: 'Chrome Extensions Manifest V3 Guide',
      description: 'Official overview of Manifest V3 service workers, permissions, storage API, and security model.',
      resourceType: 'documentation',
      category: 'Engineering',
      collection: 'Project Ideas',
      tags: ['security', 'typescript'],
      importance: 4,
      visitCount: 3,
      savedDaysAgo: 11,
      visitedDaysAgo: null,
      notes: 'Request only activeTab, tabs, and storage permissions for clean user trust.',
      takeaways: '- Service workers replace persistent background pages\n- Use chrome.storage.local for extension settings',
    },
    {
      url: 'https://www.geeksforgeeks.org/operating-systems/',
      title: 'Operating Systems Notes — Processes & Scheduling',
      description: 'Core OS revision covering deadlocks, paging, virtual memory, and CPU scheduling algorithms.',
      resourceType: 'learning',
      category: 'Learning',
      collection: 'GATE Preparation',
      tags: ['algorithms', 'system-design'],
      importance: 4,
      visitCount: 3,
      savedDaysAgo: 27,
      visitedDaysAgo: 21,
      notes: 'Focus on page replacement anomalies (Belady) and banker’s algorithm.',
      takeaways: '- Thrashing occurs when working set exceeds available frames',
    },
    {
      url: 'https://martinfowler.com/architecture/',
      title: 'Software Architecture Guide — Martin Fowler',
      description: 'Essays on evolutionary architecture, modularity, microservices trade-offs, and technical debt.',
      resourceType: 'article',
      category: 'Engineering',
      collection: 'Software Engineering',
      tags: ['system-design', 'performance'],
      importance: 4,
      visitCount: 2,
      savedDaysAgo: 38,
      visitedDaysAgo: null,
      notes: 'Start with a well-structured modular monolith before splitting services.',
      takeaways: '- Architecture is about decisions that are hard to change later',
    },
    {
      url: 'https://linear.app/method',
      title: 'The Linear Method — Principles for Building Software',
      description: 'Design philosophy behind fast, focused, high-craft developer and productivity tools.',
      resourceType: 'website',
      category: 'Design',
      collection: 'Personal Learning',
      tags: ['ui-ux', 'performance'],
      importance: 4,
      visitCount: 5,
      savedDaysAgo: 14,
      visitedDaysAgo: 8,
      notes: 'Keyboard-first command palettes (Ctrl+K) dramatically reduce navigation friction.',
      takeaways: '- Speed is a feature\n- Reduce visual noise so content shines',
    },
  ];

  const createdResources = new Map<string, string>();

  for (const r of resourceDefs) {
    const { url, normalizedUrl, domain } = normalizeUrl(r.url);
    const created = await prisma.resource.create({
      data: {
        userId: user.id,
        collectionId: collections.get(r.collection) || null,
        url,
        normalizedUrl,
        title: r.title,
        domain,
        description: r.description,
        favicon: fallbackFavicon(domain),
        resourceType: r.resourceType,
        category: r.category,
        personalNotes: r.notes,
        keyTakeaways: r.takeaways,
        importance: r.importance,
        visitCount: r.visitCount,
        savedAt: daysAgo(r.savedDaysAgo),
        lastVisitedAt: r.visitedDaysAgo !== null ? daysAgo(r.visitedDaysAgo) : null,
        tags: {
          create: r.tags
            .map((t) => tags.get(t))
            .filter((id): id is string => Boolean(id))
            .map((tagId) => ({ tagId })),
        },
      },
    });
    createdResources.set(r.title, created.id);
  }

  // Manual relationships to enrich the Visual Memory Map
  const relationshipDefs = [
    ['Attention Is All You Need (Transformer Paper)', 'The Illustrated Transformer', 'supports', 'Visual intuition explaining Q/K/V math'],
    ['Attention Is All You Need (Transformer Paper)', "Let's build GPT: from scratch, in code, spelled out", 'follow-up', 'Code implementation of the paper architecture'],
    ['Thinking in React — Official Docs', 'TypeScript Handbook', 'prerequisite', 'Strong typing makes React component APIs resilient'],
    ['Thinking in React — Official Docs', 'React Flow — Building Interactive Node Graphs', 'prerequisite', 'Component state patterns used in graph nodes'],
    ['SQLite FTS5 Extension Documentation', 'Use The Index, Luke — SQL Indexing Guide', 'related', 'Compare inverted indexes vs B-tree indexes'],
    ['MDN Web Security Guide', 'OWASP SSRF Prevention Reference', 'supports', 'Deep dive into backend fetcher defenses'],
    ['Evergreen Notes — Andy Matuschak', 'The Linear Method — Principles for Building Software', 'inspired-by', 'Speed + linked thinking principles for WebMemory'],
    ['The System Design Primer', 'Software Architecture Guide — Martin Fowler', 'related', 'High-level distributed vs modular design trade-offs'],
    ['Algorithms for Competitive Programming', 'Operating Systems Notes — Processes & Scheduling', 'related', 'GATE core CS syllabus connection'],
    ['Evergreen Notes — Andy Matuschak', 'React Flow — Building Interactive Node Graphs', 'inspired-by', 'Turning linked notes into a spatial visual graph'],
  ];

  for (const [srcTitle, tgtTitle, relType, note] of relationshipDefs) {
    const sourceResourceId = createdResources.get(srcTitle);
    const targetResourceId = createdResources.get(tgtTitle);
    if (sourceResourceId && targetResourceId) {
      await prisma.resourceRelationship.create({
        data: {
          userId: user.id,
          sourceResourceId,
          targetResourceId,
          relationshipType: relType,
          note,
        },
      });
    }
  }

  // Standalone & linked notes
  const note1 = await prisma.note.create({
    data: {
      userId: user.id,
      title: 'WebMemory Architecture Checklist',
      content: `# WebMemory System Design\n\n- **Search Engine:** SQLite FTS5 virtual tables with porter stemming\n- **Graph Engine:** React Flow with radial cluster layout + manual relationships\n- **Security:** JWT auth, bcrypt hashing, strict user scoping, SSRF-guarded metadata fetcher\n- **Zero Paid APIs:** Runs 100% locally with zero external subscriptions.`,
      keyPoints: '- Local-first FTS5 keeps search instant\n- Rule-based rediscovery is transparent and reliable',
      tags: 'architecture, sqlite, react, knowledge-graphs',
      isPinned: true,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(2),
    },
  });

  const note2 = await prisma.note.create({
    data: {
      userId: user.id,
      resourceId: createdResources.get('Attention Is All You Need (Transformer Paper)') || null,
      title: 'Transformer Self-Attention Notes',
      content: `## Core Formula\n\n\`Attention(Q, K, V) = softmax((Q · K^T) / sqrt(d_k)) · V\`\n\n### Why scale by sqrt(d_k)?\nFor large dimensions, dot products grow large in magnitude, pushing softmax into regions with extremely small gradients.`,
      keyPoints: '- Multi-head attention learns diverse syntactic/semantic links\n- Residual connections stabilize deep training',
      tags: 'transformers, ai, papers',
      isPinned: false,
      createdAt: daysAgo(24),
      updatedAt: daysAgo(15),
    },
  });

  const note3 = await prisma.note.create({
    data: {
      userId: user.id,
      title: 'GATE CS Revision Strategy',
      content: `### Weekly Rotation\n1. **Mon–Tue:** Algorithms & Data Structures (graph problems, DP)\n2. **Wed:** Operating Systems (paging, deadlocks, sync)\n3. **Thu:** DBMS (normalization, indexing, B+ trees)\n4. **Fri:** Computer Networks + Theory of Computation\n5. **Weekend:** Full-length mock test & error log review`,
      keyPoints: '- Track weak topics as connected resources\n- Revisit old notes every 2 weeks',
      tags: 'gate, study, algorithms',
      isPinned: false,
      createdAt: daysAgo(32),
      updatedAt: daysAgo(29),
    },
  });

  await prisma.noteLink.create({
    data: {
      userId: user.id,
      sourceNoteId: note1.id,
      targetNoteId: note2.id,
      label: 'related',
    },
  });

  // Activity timeline entries
  const activityItems = [
    { type: 'collection_created', entityType: 'collection', title: 'Created collection "Full Stack Development"', days: 40 },
    { type: 'collection_created', entityType: 'collection', title: 'Created collection "AI Research"', days: 35 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "Attention Is All You Need (Transformer Paper)"', details: 'arxiv.org', days: 34 },
    { type: 'note_created', entityType: 'note', title: 'Created note "GATE CS Revision Strategy"', days: 32 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "The Illustrated Transformer"', details: 'jalammar.github.io', days: 28 },
    { type: 'relationship_added', entityType: 'relationship', title: 'Connected "Attention Is All You Need" → "The Illustrated Transformer"', details: 'supports', days: 26 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "The System Design Primer"', details: 'github.com', days: 15 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "OWASP SSRF Prevention Reference"', details: 'owasp.org', days: 12 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "SQLite FTS5 Extension Documentation"', details: 'sqlite.org', days: 6 },
    { type: 'note_created', entityType: 'note', title: 'Created note "WebMemory Architecture Checklist"', days: 5 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "React Flow — Building Interactive Node Graphs"', details: 'reactflow.dev', days: 4 },
    { type: 'resource_saved', entityType: 'resource', title: 'Saved "Thinking in React — Official Docs"', details: 'react.dev', days: 2 },
  ];

  for (const a of activityItems) {
    await prisma.activity.create({
      data: {
        userId: user.id,
        type: a.type,
        entityType: a.entityType,
        title: a.title,
        details: a.details || '',
        createdAt: daysAgo(a.days),
      },
    });
  }

  // Search history samples
  for (const s of [
    { query: 'transformer attention', resultCnt: 3 },
    { query: 'sqlite fts5', resultCnt: 2 },
    { query: 'react typescript', resultCnt: 4 },
    { query: 'ssrf security', resultCnt: 2 },
  ]) {
    await prisma.searchHistory.create({
      data: { userId: user.id, query: s.query, resultCnt: s.resultCnt },
    });
  }

  await rebuildAllFts();
  console.log('Seed completed! Demo login: demo@webmemory.app / WebMemory123!');
  console.log(`Created ${resourceDefs.length} resources, ${collectionDefs.length} collections, ${relationshipDefs.length} manual links, 3 notes.`);
}

seed()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
