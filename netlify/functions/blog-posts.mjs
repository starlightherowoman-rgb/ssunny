const BLOG_ID = 'kimpo_no1';
const BLOG_URL = `https://blog.naver.com/${BLOG_ID}`;
const BLOG_RSS_URL = `https://rss.blog.naver.com/${BLOG_ID}.xml`;

const ALLOWED_IMAGE_HOSTS = new Set([
  'blogthumb.pstatic.net',
  'postfiles.pstatic.net',
  'blogpfthumb-phinf.pstatic.net',
  'mblogthumb-phinf.pstatic.net',
  'ssl.pstatic.net',
]);

function decodeHtmlEntities(input) {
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

function extractTagContent(block, tagName) {
  const pattern = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(pattern);
  if (!match) return '';
  return decodeHtmlEntities(match[1]).trim();
}

function extractImageUrl(rawDescription) {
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

function stripHtmlToSummary(rawDescription) {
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

function formatKoreanDate(pubDateStr) {
  const parsed = new Date(pubDateStr);
  if (Number.isNaN(parsed.getTime())) return pubDateStr;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

function extractLogNo(guidOrLink) {
  const match = guidOrLink.match(/kimpo_no1\/(\d+)/);
  if (match) return match[1];
  return encodeURIComponent(guidOrLink).slice(0, 24);
}

function parseNaverRss(xmlText) {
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

export async function handler() {
  try {
    const response = await fetch(BLOG_RSS_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        body: JSON.stringify({ error: `Naver RSS error (${response.status})`, posts: [], categories: [], syncedAt: null, sourceUrl: BLOG_URL }),
      };
    }

    const xmlText = await response.text();
    const posts = parseNaverRss(xmlText);
    const categories = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));
    const syncedAt = new Date().toISOString();

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ posts, categories, syncedAt, sourceUrl: BLOG_URL }),
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: JSON.stringify({
        error: '네이버 블로그 RSS 연동 중 오류가 발생했습니다.',
        detail: error instanceof Error ? error.message : 'Unknown error',
        posts: [],
        categories: [],
        syncedAt: null,
        sourceUrl: BLOG_URL,
      }),
    };
  }
}
