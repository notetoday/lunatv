import { NextResponse } from 'next/server';
import { DEFAULT_USER_AGENT } from '@/lib/user-agent';
import { validateProxyTargetUrl } from '@/lib/proxy-security';
import * as https from 'https';

export const runtime = 'nodejs';

// https agent with rejectUnauthorized: false for expired-cert image CDNs
const insecureHttpsAgent = new https.Agent({ rejectUnauthorized: false });

const IMAGE_CACHE_TTL_MS = 30 * 60 * 1000;
const IMAGE_CACHE_MAX_ENTRIES = 300;
const IMAGE_CACHE_MAX_BYTES = 32 * 1024 * 1024;
const IMAGE_CACHE_MAX_ITEM_BYTES = 2 * 1024 * 1024;

interface CachedImage {
  body: Buffer;
  contentType: string;
  cachedAt: number;
}

const imageCache = new Map<string, CachedImage>();
let imageCacheBytes = 0;
const imageInFlight = new Map<string, Promise<CachedImage>>();

class ImageProxyError extends Error {
  status: number;
  payload: Record<string, unknown>;

  constructor(status: number, payload: Record<string, unknown>) {
    super(String(payload.error || 'Image proxy error'));
    this.name = 'ImageProxyError';
    this.status = status;
    this.payload = payload;
  }
}

function deleteCacheEntry(imageUrl: string) {
  const existing = imageCache.get(imageUrl);
  if (!existing) return;
  imageCacheBytes -= existing.body.length;
  imageCache.delete(imageUrl);
}

function getCachedImage(imageUrl: string): CachedImage | null {
  const entry = imageCache.get(imageUrl);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > IMAGE_CACHE_TTL_MS) {
    deleteCacheEntry(imageUrl);
    return null;
  }
  // Refresh LRU order
  imageCache.delete(imageUrl);
  imageCache.set(imageUrl, entry);
  return entry;
}

function setCachedImage(imageUrl: string, entry: CachedImage) {
  if (entry.body.length > IMAGE_CACHE_MAX_ITEM_BYTES) return;
  deleteCacheEntry(imageUrl);
  imageCache.set(imageUrl, entry);
  imageCacheBytes += entry.body.length;

  while (
    imageCache.size > IMAGE_CACHE_MAX_ENTRIES ||
    imageCacheBytes > IMAGE_CACHE_MAX_BYTES
  ) {
    const oldestKey = imageCache.keys().next().value as string | undefined;
    if (!oldestKey) break;
    deleteCacheEntry(oldestKey);
  }
}

async function fetchWithInsecureHttps(imageUrl: string, fetchHeaders: HeadersInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(imageUrl);
    const options = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      agent: insecureHttpsAgent,
      headers: fetchHeaders as Record<string, string>,
    };
    const req = https.request(options, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const body = Buffer.concat(chunks);
        resolve(new Response(body, {
          status: res.statusCode ?? 200,
          headers: res.headers as Record<string, string>,
        }));
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function createImageResponse(entry: CachedImage): Response {
  const headers = new Headers();
  headers.set('Content-Type', entry.contentType);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Length', String(entry.body.length));

  // 缓存 7 天（604800 秒），允许重新验证
  headers.set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
  headers.set('CDN-Cache-Control', 'public, s-maxage=604800');
  headers.set('Vercel-CDN-Cache-Control', 'public, s-maxage=604800');
  headers.set('Netlify-Vary', 'query');

  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');

  return new Response(new Uint8Array(entry.body), {
    status: 200,
    headers,
  });
}

async function fetchImageToCache(imageUrl: string): Promise<CachedImage> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const imageUrlObj = new URL(imageUrl);
    const sourceOrigin = `${imageUrlObj.protocol}//${imageUrlObj.host}`;

    const fetchHeaders: HeadersInit = {
      'Referer': sourceOrigin + '/',
      'Origin': sourceOrigin,
      'User-Agent': DEFAULT_USER_AGENT,
      'Accept': 'image/avif,image/webp,image/jxl,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
    };

    let imageResponse: Response;
    try {
      imageResponse = await fetch(imageUrl, {
        signal: controller.signal,
        headers: fetchHeaders,
      });
    } catch (fetchError: any) {
      // SSL cert error (e.g. expired cert) - retry with rejectUnauthorized: false
      if (
        imageUrl.startsWith('https://') &&
        (fetchError.code === 'CERT_HAS_EXPIRED' ||
          fetchError.cause?.code === 'CERT_HAS_EXPIRED' ||
          fetchError.message?.includes('certificate'))
      ) {
        imageResponse = await fetchWithInsecureHttps(imageUrl, fetchHeaders);
      } else {
        throw fetchError;
      }
    }

    if (!imageResponse.ok) {
      void imageResponse.body?.cancel().catch(() => {});
      throw new ImageProxyError(imageResponse.status, {
        error: 'Failed to fetch image',
        status: imageResponse.status,
        statusText: imageResponse.statusText,
      });
    }

    const contentType = imageResponse.headers.get('content-type');

    // 安全检查：只转发真正的图片，避免上游返回 HTML 时在本站域名下被当作页面执行
    if (!contentType || !contentType.trim().toLowerCase().startsWith('image/')) {
      void imageResponse.body?.cancel().catch(() => {});
      throw new ImageProxyError(415, {
        error: 'Upstream response is not an image',
      });
    }

    if (!imageResponse.body) {
      throw new ImageProxyError(500, {
        error: 'Image response has no body',
      });
    }

    const body = Buffer.from(await imageResponse.arrayBuffer());
    if (body.length === 0) {
      throw new ImageProxyError(500, {
        error: 'Image response has no body',
      });
    }

    const entry: CachedImage = {
      body,
      contentType,
      cachedAt: Date.now(),
    };
    setCachedImage(imageUrl, entry);
    return entry;
  } finally {
    clearTimeout(timeoutId);
  }
}

// 图片代理接口 - 解决防盗链和 Mixed Content 问题
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get('url');

  if (!imageUrl) {
    return NextResponse.json({ error: 'Missing image URL' }, { status: 400 });
  }

  // SSRF 防护：验证目标 URL
  try {
    await validateProxyTargetUrl(imageUrl);
  } catch (error) {
    console.error('[Image Proxy] SSRF validation failed:', error);
    return NextResponse.json(
      { error: 'Invalid or blocked URL' },
      { status: 403 }
    );
  }

  const cached = getCachedImage(imageUrl);
  if (cached) {
    return createImageResponse(cached);
  }

  let inflight = imageInFlight.get(imageUrl);
  if (!inflight) {
    inflight = fetchImageToCache(imageUrl);
    imageInFlight.set(imageUrl, inflight);
  }

  try {
    const entry = await inflight;
    return createImageResponse(entry);
  } catch (error: any) {
    if (error instanceof ImageProxyError) {
      const errorResponse = NextResponse.json(error.payload, {
        status: error.status,
      });
      // 错误响应不缓存，避免缓存失效的图片链接
      errorResponse.headers.set(
        'Cache-Control',
        'no-cache, no-store, must-revalidate'
      );
      return errorResponse;
    }

    if (error.name === 'AbortError') {
      return NextResponse.json(
        { error: 'Image fetch timeout (15s)' },
        { status: 504 }
      );
    }

    console.error('[Image Proxy] Error fetching image:', error.message);
    return NextResponse.json(
      { error: 'Error fetching image', details: error.message },
      { status: 500 }
    );
  } finally {
    if (imageInFlight.get(imageUrl) === inflight) {
      imageInFlight.delete(imageUrl);
    }
  }
}

// 处理 CORS 预检请求
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    }
  });
}
