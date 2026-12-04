import dns from 'dns/promises';
import net from 'net';
import * as cheerio from 'cheerio';
import { AppError } from './errors';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 6000;
const MAX_RESPONSE_BYTES = 512 * 1024; // 512 KB

export function validateWebUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AppError('URL is required.', 400, 'INVALID_URL');
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new AppError('Please enter a valid URL (e.g., https://example.com).', 400, 'INVALID_URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only http:// and https:// URLs are allowed.', 400, 'UNSUPPORTED_PROTOCOL');
  }

  if (parsed.username || parsed.password) {
    throw new AppError('URLs with embedded credentials are not allowed.', 400, 'INVALID_URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host.length > 253) {
    throw new AppError('Invalid hostname in URL.', 400, 'INVALID_URL');
  }

  return parsed;
}

export function normalizeUrl(rawUrl: string): { url: string; normalizedUrl: string; domain: string } {
  const parsed = validateWebUrl(rawUrl);
  const trackingParams = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'ref',
    'fbclid',
    'gclid',
    'mc_cid',
    'mc_eid',
  ];

  const clean = new URL(parsed.toString());
  clean.hash = '';
  for (const param of trackingParams) {
    clean.searchParams.delete(param);
  }

  // Sort query params for consistent duplicate detection
  const sortedParams = [...clean.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  clean.search = '';
  for (const [k, v] of sortedParams) {
    clean.searchParams.append(k, v);
  }

  const domain = clean.hostname.toLowerCase().replace(/^www\./, '');
  let normalized = `${clean.protocol}//${domain}${clean.pathname}`;
  if (normalized.endsWith('/') && clean.pathname !== '/') {
    normalized = normalized.slice(0, -1);
  } else if (clean.pathname === '/') {
    normalized = `${clean.protocol}//${domain}`;
  }
  if (clean.search) {
    normalized += clean.search;
  }

  return {
    url: parsed.toString(),
    normalizedUrl: normalized.toLowerCase(),
    domain,
  };
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // Loopback 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && parts[2] === 0) return true; // IETF protocol
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIp(mapped);
    }
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA fc00::/7
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (lower.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export async function assertSafePublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('Only HTTP and HTTPS URLs can be fetched.', 400, 'SSRF_BLOCKED');
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new AppError('Fetching internal or local network addresses is blocked.', 400, 'SSRF_BLOCKED');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError('Fetching private or reserved IP addresses is blocked.', 400, 'SSRF_BLOCKED');
    }
    return;
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new AppError('Could not resolve domain name.', 422, 'DNS_FAILED');
  }

  if (!addresses.length) {
    throw new AppError('Domain resolved to no addresses.', 422, 'DNS_FAILED');
  }

  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new AppError('Fetching URLs that resolve to private or local IP addresses is blocked.', 400, 'SSRF_BLOCKED');
    }
  }
}

export interface ExtractedMetadata {
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  description: string;
  favicon: string | null;
  thumbnail: string | null;
  suggestedType: string;
  suggestedCategory: string;
  fetched: boolean;
  warning?: string;
}

export function inferResourceTypeAndCategory(url: string, domain: string, title: string, description: string): {
  suggestedType: string;
  suggestedCategory: string;
} {
  const combined = `${url} ${domain} ${title} ${description}`.toLowerCase();

  if (domain.includes('youtube.com') || domain.includes('youtu.be') || domain.includes('vimeo.com')) {
    return { suggestedType: 'video', suggestedCategory: 'Learning' };
  }
  if (
    domain.includes('arxiv.org') ||
    domain.includes('scholar.google') ||
    domain.includes('acm.org') ||
    domain.includes('ieee.org') ||
    domain.includes('nature.com') ||
    domain.includes('sciencedirect') ||
    combined.includes('research paper') ||
    combined.includes('abstract')
  ) {
    return { suggestedType: 'research', suggestedCategory: 'Research' };
  }
  if (
    domain.startsWith('docs.') ||
    domain.includes('developer.mozilla.org') ||
    domain.includes('devdocs.io') ||
    domain.includes('readthedocs') ||
    combined.includes('/docs/') ||
    combined.includes('documentation') ||
    combined.includes('api reference')
  ) {
    return { suggestedType: 'documentation', suggestedCategory: 'Engineering' };
  }
  if (
    domain.includes('coursera.org') ||
    domain.includes('udemy.com') ||
    domain.includes('edx.org') ||
    domain.includes('khanacademy') ||
    domain.includes('geeksforgeeks.org') ||
    domain.includes('leetcode.com') ||
    domain.includes('freecodecamp')
  ) {
    return { suggestedType: 'learning', suggestedCategory: 'Learning' };
  }
  if (
    domain.includes('medium.com') ||
    domain.includes('dev.to') ||
    domain.includes('substack.com') ||
    domain.includes('hashnode') ||
    combined.includes('/blog/') ||
    combined.includes('article')
  ) {
    return { suggestedType: 'article', suggestedCategory: 'Reading' };
  }
  if (domain.includes('github.com') || domain.includes('gitlab.com') || domain.includes('stackoverflow.com')) {
    return { suggestedType: 'reference', suggestedCategory: 'Engineering' };
  }
  if (combined.includes('design') || domain.includes('figma.com') || domain.includes('dribbble.com')) {
    return { suggestedType: 'website', suggestedCategory: 'Design' };
  }
  if (combined.includes('ai ') || combined.includes('machine learning') || combined.includes('neural') || combined.includes('llm')) {
    return { suggestedType: 'article', suggestedCategory: 'AI & ML' };
  }

  return { suggestedType: 'website', suggestedCategory: 'General' };
}

function resolveSafeAssetUrl(asset: string | undefined, baseUrl: URL): string | null {
  if (!asset) return null;
  const trimmed = asset.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

export function fallbackFavicon(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

export async function extractMetadataSafely(rawUrl: string): Promise<ExtractedMetadata> {
  const { url, normalizedUrl, domain } = normalizeUrl(rawUrl);
  const defaultTitle = domain
    .split('.')[0]
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  let currentUrl = new URL(url);
  await assertSafePublicUrl(currentUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let response: Response | null = null;
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'WebMemoryMetadataBot/1.0 (+personal-knowledge-manager)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Language': 'en-US,en;q=0.8',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || i === MAX_REDIRECTS) break;
        const nextUrl = new URL(location, currentUrl);
        await assertSafePublicUrl(nextUrl);
        currentUrl = nextUrl;
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      const inferred = inferResourceTypeAndCategory(url, domain, defaultTitle, '');
      return {
        url,
        normalizedUrl,
        domain,
        title: defaultTitle,
        description: '',
        favicon: fallbackFavicon(domain),
        thumbnail: null,
        ...inferred,
        fetched: false,
        warning: response ? `Site returned HTTP ${response.status}. You can fill in details manually.` : 'Could not reach site.',
      };
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      const inferred = inferResourceTypeAndCategory(url, domain, defaultTitle, '');
      return {
        url,
        normalizedUrl,
        domain,
        title: defaultTitle,
        description: '',
        favicon: fallbackFavicon(domain),
        thumbnail: null,
        ...inferred,
        fetched: false,
        warning: 'URL does not return an HTML page. Details saved with defaults.',
      };
    }

    // Read body up to MAX_RESPONSE_BYTES
    const reader = response.body?.getReader();
    let html = '';
    if (reader) {
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        chunks.push(value);
        if (total >= MAX_RESPONSE_BYTES) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
      const combined = new Uint8Array(Math.min(total, MAX_RESPONSE_BYTES));
      let offset = 0;
      for (const c of chunks) {
        const remaining = combined.length - offset;
        if (remaining <= 0) break;
        combined.set(c.subarray(0, remaining), offset);
        offset += Math.min(c.length, remaining);
      }
      html = new TextDecoder('utf-8', { fatal: false }).decode(combined);
    }

    const $ = cheerio.load(html);
    const title = (
      $('meta[property="og:title"]').attr('content') ||
      $('meta[name="twitter:title"]').attr('content') ||
      $('title').first().text() ||
      defaultTitle
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);

    const description = (
      $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') ||
      $('meta[name="twitter:description"]').attr('content') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);

    const rawIcon =
      $('link[rel="icon"]').attr('href') ||
      $('link[rel="shortcut icon"]').attr('href') ||
      $('link[rel="apple-touch-icon"]').attr('href');
    const favicon = resolveSafeAssetUrl(rawIcon, currentUrl) || fallbackFavicon(domain);

    const rawThumb =
      $('meta[property="og:image"]').attr('content') ||
      $('meta[name="twitter:image"]').attr('content');
    const thumbnail = resolveSafeAssetUrl(rawThumb, currentUrl);

    const inferred = inferResourceTypeAndCategory(url, domain, title, description);

    return {
      url,
      normalizedUrl,
      domain,
      title: title || defaultTitle,
      description,
      favicon,
      thumbnail,
      ...inferred,
      fetched: true,
    };
  } catch (err) {
    if (err instanceof AppError && err.code === 'SSRF_BLOCKED') {
      throw err;
    }
    const inferred = inferResourceTypeAndCategory(url, domain, defaultTitle, '');
    return {
      url,
      normalizedUrl,
      domain,
      title: defaultTitle,
      description: '',
      favicon: fallbackFavicon(domain),
      thumbnail: null,
      ...inferred,
      fetched: false,
      warning: 'Could not extract metadata automatically. You can edit the details manually.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function cleanText(value: string | undefined | null, maxLen = 5000): string {
  if (!value) return '';
  return value.trim().slice(0, maxLen);
}
