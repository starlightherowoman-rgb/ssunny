import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BLOG_ID = 'kimpo_no1';
const BLOG_URL = `https://blog.naver.com/${BLOG_ID}`;
const BLOG_RSS_URL = `https://rss.blog.naver.com/${BLOG_ID}.xml`;
const BLOG_MOBILE_URL = `https://m.blog.naver.com/${BLOG_ID}`;
const PORT = Number(process.env.PORT || 3000);

const ALLOWED_IMAGE_HOSTS = new Set([
  'blogthumb.pstatic.net',
  'postfiles.pstatic.net',
  'blogpfthumb-phinf.pstatic.net',
  'mblogthumb-phinf.pstatic.net',
  'ssl.pstatic.net',
]);

interface AgencyProfile {
  blogId: string;
  blogUrl: string;
  name: string;
  shortName: string;
  ceo: string;
  registrationNo: string;
  businessLicenseNo: string;
  address: string;
  addressDetail: string;
  phone: string;
  mobile: string;
  email: string;
  intro: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  lastSyncedAt: string;
}

interface BlogPostItem {
  id: string;
  title: string;
  link: string;
  category: string;
  summary: string;
  thumbnail: string | null;
  pubDate: string;
  formattedDate: string;
  tags: string[];
}

interface InquiryRecord {
  id: string;
  name: string;
  phone: string;
  inquiryType: string;
  propertyTitle: string;
  message: string;
  submittedAt: string;
}

const DEFAULT_PROFILE: AgencyProfile = {
  blogId: BLOG_ID,
  blogUrl: BLOG_URL,
  name: '김포 경동미르웰공인중개사사무소',
  shortName: '경동미르웰공인중개사',
  ceo: '김선희',
  registrationNo: '41570-2024-00136',
  businessLicenseNo: '795-60-00698',
  address: '경기도 김포시 태장로 741, 1층 115호',
  addressDetail: '김포 한강신도시 장기동 경동미르웰시티 1층 115호',
  phone: '031-990-2424',
  mobile: '010-3980-8972',
  email: 'ssunny7844@naver.com',
  intro:
    '김포지식산업센터의 중심 경동미르웰부동산중개입니다. 장기동·구래동·한강신도시 일대 지식산업센터, 사무실, 드라이브인 창고, 상가 매매·임대 및 세안고 수익형 부동산을 현장 중심으로 정확하게 중개합니다.',
  coordinates: {
    lat: 37.6414499,
    lng: 126.6844685,
  },
  lastSyncedAt: new Date().toISOString(),
};

const BLOG_SYNC_INTERVAL_MS = 60 * 1000;
const INQUIRY_SMS_NUMBER = '010-3980-8972';

let cachedPosts: { data: BlogPostItem[]; syncedAt: string; expiresAt: number } | null = null;
let cachedProfile: { data: AgencyProfile; expiresAt: number } | null = null;
let lastPostsSignature = '';
const recentInquiries: InquiryRecord[] = [];
const blogStreamClients = new Set<express.Response>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function extractTagContent(block: string, tagName: string): string {
  const pattern = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(pattern);
  if (!match) return '';
  return decodeHtmlEntities(match[1]).trim();
}

function extractImageUrl(rawDescription: string): string | null {
  const decoded = decodeHtmlEntities(rawDescription);
  const imgMatch = decoded.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!imgMatch) return null;
  const rawUrl = imgMatch[1].trim();
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      return `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
    }
  } catch {
    return null;
  }
  return null;
}

function stripHtmlToSummary(rawDescription: string): string {
  const decoded = decodeHtmlEntities(rawDescription);
  const cleaned = decoded
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[━─═✨✔▶■◆●★☆]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= 185) return cleaned;
  return `${cleaned.slice(0, 182).trim()}...`;
}

function formatKoreanDate(pubDateStr: string): string {
  const parsed = new Date(pubDateStr);
  if (Number.isNaN(parsed.getTime())) return pubDateStr;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

function extractLogNo(guidOrLink: string): string {
  const match = guidOrLink.match(/kimpo_no1\/(\d+)/);
  if (match) return match[1];
  return encodeURIComponent(guidOrLink).slice(0, 24);
}

function parseNaverRss(xmlText: string): BlogPostItem[] {
  const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/gi) || [];
  return itemMatches.map((itemBlock) => {
    const title = extractTagContent(itemBlock, 'title') || '제목 없음';
    const rawLink = extractTagContent(itemBlock, 'link') || BLOG_URL;
    const guid = extractTagContent(itemBlock, 'guid') || rawLink;
    const logNo = extractLogNo(guid || rawLink);
    const cleanLink = logNo && /^\d+$/.test(logNo) ? `${BLOG_URL}/${logNo}` : rawLink;
    const category = extractTagContent(itemBlock, 'category') || '블로그 소식';
    const rawDescriptionMatch = itemBlock.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
    const rawDescription = rawDescriptionMatch ? rawDescriptionMatch[1] : '';
    const thumbnail = extractImageUrl(rawDescription);
    const summary = stripHtmlToSummary(rawDescription);
    const pubDate = extractTagContent(itemBlock, 'pubDate');
    const formattedDate = formatKoreanDate(pubDate);
    const rawTags = extractTagContent(itemBlock, 'tag');
    const tags = rawTags
      ? rawTags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];

    return {
      id: logNo,
      title,
      link: cleanLink,
      category,
      summary,
      thumbnail,
      pubDate,
      formattedDate,
      tags,
    };
  });
}

function computePostsSignature(posts: BlogPostItem[]): string {
  return posts.map((post) => `${post.id}:${post.title}:${post.pubDate}`).join('|');
}

function broadcastBlogUpdate(posts: BlogPostItem[], syncedAt: string): void {
  if (blogStreamClients.size === 0) return;
  const categories = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));
  const payload = JSON.stringify({
    posts,
    categories,
    syncedAt,
    sourceUrl: BLOG_URL,
  });
  const frame = `event: posts-updated\ndata: ${payload}\n\n`;
  for (const client of blogStreamClients) {
    client.write(frame);
  }
}

async function fetchLiveBlogPosts(forceRefresh = false): Promise<{
  posts: BlogPostItem[];
  syncedAt: string;
}> {
  const now = Date.now();
  if (!forceRefresh && cachedPosts && cachedPosts.expiresAt > now) {
    return {
      posts: cachedPosts.data,
      syncedAt: cachedPosts.syncedAt,
    };
  }

  const response = await fetch(BLOG_RSS_URL, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)',
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Naver RSS responded with status ${response.status}`);
  }

  const xmlText = await response.text();
  const posts = parseNaverRss(xmlText);
  const syncedAt = new Date().toISOString();
  const nextSignature = computePostsSignature(posts);
  const hasChanged = lastPostsSignature !== '' && nextSignature !== lastPostsSignature;

  lastPostsSignature = nextSignature;
  cachedPosts = {
    data: posts,
    syncedAt,
    expiresAt: now + BLOG_SYNC_INTERVAL_MS,
  };

  if (hasChanged) {
    broadcastBlogUpdate(posts, syncedAt);
  }

  return { posts, syncedAt };
}

async function fetchLiveAgencyProfile(forceRefresh = false): Promise<AgencyProfile> {
  const now = Date.now();
  if (!forceRefresh && cachedProfile && cachedProfile.expiresAt > now) {
    return cachedProfile.data;
  }

  const profile: AgencyProfile = { ...DEFAULT_PROFILE, lastSyncedAt: new Date().toISOString() };

  try {
    const response = await fetch(BLOG_MOBILE_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
      signal: AbortSignal.timeout(6000),
    });

    if (response.ok) {
      const html = await response.text();
      const blogNameMatch = html.match(/"blogName":"([^"]+)"/);
      if (blogNameMatch?.[1]) {
        profile.name = blogNameMatch[1];
      }

      const businessMatch = html.match(/"businessView":(\{[^}]+\})/);
      if (businessMatch?.[1]) {
        const parsed = JSON.parse(businessMatch[1]) as {
          ceo?: string;
          address?: string;
          email?: string;
          businessLicenseNo?: string;
        };
        if (parsed.ceo) profile.ceo = parsed.ceo;
        if (parsed.email) profile.email = parsed.email;
        if (parsed.businessLicenseNo) profile.businessLicenseNo = parsed.businessLicenseNo;
      }

      const regMatch = html.match(/등록번호[:\s]*(\d{5}-\d{4}-\d{5})/);
      if (regMatch?.[1]) {
        profile.registrationNo = regMatch[1];
      }
    }
  } catch {
    // Keep verified DEFAULT_PROFILE when upstream mobile page is unavailable
  }

  cachedProfile = {
    data: profile,
    expiresAt: now + 30 * 60 * 1000,
  };

  return profile;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/agency-profile', async (req, res) => {
    try {
      const refresh = req.query.refresh === 'true';
      const profile = await fetchLiveAgencyProfile(refresh);
      res.json(profile);
    } catch {
      res.json(DEFAULT_PROFILE);
    }
  });

  app.get('/api/blog-posts', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Blog-Stream', 'sse');
    try {
      const refresh = req.query.refresh === 'true';
      const { posts, syncedAt } = await fetchLiveBlogPosts(refresh);
      const categories = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));
      res.json({
        posts,
        categories,
        syncedAt,
        sourceUrl: BLOG_URL,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown RSS fetch error';
      res.status(502).json({
        error: '네이버 블로그 RSS 연동 중 일시적인 오류가 발생했습니다.',
        detail: message,
        posts: cachedPosts?.data ?? [],
        categories: [],
        syncedAt: cachedPosts?.syncedAt ?? null,
        sourceUrl: BLOG_URL,
      });
    }
  });

  app.get('/api/blog-stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    blogStreamClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ intervalMs: BLOG_SYNC_INTERVAL_MS })}\n\n`);

    const keepaliveTimer = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepaliveTimer);
      blogStreamClients.delete(res);
    });
  });

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Missing image url');
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid image url');
      return;
    }

    if (parsedUrl.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsedUrl.hostname)) {
      res.status(403).send('Disallowed image host');
      return;
    }

    try {
      const upstream = await fetch(parsedUrl.toString(), {
        headers: {
          Referer: `${BLOG_URL}/`,
          'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!upstream.ok) {
        res.status(upstream.status).send('Image unavailable');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported content type');
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(504).send('Image proxy timeout');
    }
  });

  app.post('/api/inquiries', async (req, res) => {
    const body = req.body as {
      name?: unknown;
      phone?: unknown;
      inquiryType?: unknown;
      propertyTitle?: unknown;
      message?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const inquiryType = typeof body.inquiryType === 'string' ? body.inquiryType.trim() : '매물 상담';
    const propertyTitle = typeof body.propertyTitle === 'string' ? body.propertyTitle.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2) {
      res.status(400).json({ error: '성함을 2자 이상 입력해 주세요.' });
      return;
    }

    const phoneDigits = phone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 12) {
      res.status(400).json({ error: '연락 가능한 전화번호를 정확히 입력해 주세요.' });
      return;
    }

    if (message.length < 5) {
      res.status(400).json({ error: '문의 내용을 5자 이상 간단히 작성해 주세요.' });
      return;
    }

    const record: InquiryRecord = {
      id: `INQ-${Date.now().toString(36).toUpperCase()}`,
      name,
      phone,
      inquiryType,
      propertyTitle,
      message,
      submittedAt: new Date().toISOString(),
    };

    recentInquiries.unshift(record);
    if (recentInquiries.length > 50) {
      recentInquiries.pop();
    }

    const smsLines = [
      '[경동미르웰부동산 상담문의]',
      `구분: ${inquiryType}`,
      `성함: ${name}`,
      `연락처: ${phone}`,
      propertyTitle ? `관심매물: ${propertyTitle}` : '',
      `내용: ${message}`,
    ].filter(Boolean);
    const smsBody = smsLines.join('\n');

    let serverSmsDispatched = false;
    const smsWebhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
    if (smsWebhookUrl) {
      try {
        const webhookRes = await fetch(smsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: INQUIRY_SMS_NUMBER,
            text: smsBody,
            inquiry: record,
          }),
          signal: AbortSignal.timeout(5000),
        });
        serverSmsDispatched = webhookRes.ok;
      } catch {
        serverSmsDispatched = false;
      }
    }

    res.status(201).json({
      ok: true,
      inquiry: record,
      smsRecipient: INQUIRY_SMS_NUMBER,
      smsBody,
      serverSmsDispatched,
      confirmationMessage: serverSmsDispatched
        ? `${INQUIRY_SMS_NUMBER} 번호로 상담 문의 문자가 자동 전송되었습니다.`
        : `상담 문의가 접수되었으며 ${INQUIRY_SMS_NUMBER} 번호로 문자 전송 창이 열립니다. PC 환경에서는 아래 버튼이나 내용 복사를 이용해 주세요.`,
    });
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain; charset=utf-8');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        '',
        'User-agent: Yeti',
        'Allow: /',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const today = new Date().toISOString().split('T')[0];

    let posts: BlogPostItem[] = cachedPosts?.data ?? [];
    try {
      const result = await fetchLiveBlogPosts(false);
      posts = result.posts;
    } catch {
      // Fallback to cached posts if upstream RSS is temporarily unavailable
    }

    const postUrls = posts.slice(0, 20).map((post) => {
      const parsed = post.pubDate ? new Date(post.pubDate) : null;
      const lastmod =
        parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().split('T')[0] : today;
      return `  <url>
    <loc>${baseUrl}/?post=${encodeURIComponent(post.id)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

    res.type('application/xml; charset=utf-8');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${postUrls.join('\n')}
</urlset>`,
    );
  });

  app.get('/rss.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const escapeCdata = (text: string) => text.replace(/\]\]>/g, ']]]]><![CDATA[>');

    let posts: BlogPostItem[] = cachedPosts?.data ?? [];
    try {
      const result = await fetchLiveBlogPosts(false);
      posts = result.posts;
    } catch {
      // Fallback to cached posts
    }

    const itemsXml = posts.slice(0, 20).map((post) => {
      const itemLink = `${baseUrl}/?post=${encodeURIComponent(post.id)}`;
      const pubDate = post.pubDate || new Date().toUTCString();
      return `    <item>
      <title><![CDATA[${escapeCdata(post.title)}]]></title>
      <link>${itemLink}</link>
      <guid isPermaLink="true">${itemLink}</guid>
      <category><![CDATA[${escapeCdata(post.category)}]]></category>
      <author>${DEFAULT_PROFILE.email} (${DEFAULT_PROFILE.ceo})</author>
      <description><![CDATA[${escapeCdata(post.summary)}]]></description>
      <pubDate>${pubDate}</pubDate>
    </item>`;
    });

    res.type('application/rss+xml; charset=utf-8');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title><![CDATA[${DEFAULT_PROFILE.name} | 김포 장기동 지식산업센터 경동미르웰부동산]]></title>
    <link>${baseUrl}/</link>
    <atom:link href="${baseUrl}/rss.xml" rel="self" type="application/rss+xml" />
    <description><![CDATA[김포 장기동 지식산업센터 경동미르웰부동산입니다. 경기도 김포부동산, 장기동부동산, 김포사무실, 지식산업센터사무실, 구래동·운양동 사무실 및 상가·창고 매매·임대 소식.]]></description>
    <language>ko</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml.join('\n')}
  </channel>
</rss>`,
    );
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    fetchLiveBlogPosts(true).catch(() => {});
    setInterval(() => {
      fetchLiveBlogPosts(true).catch(() => {});
    }, BLOG_SYNC_INTERVAL_MS);
  });
}

startServer();
