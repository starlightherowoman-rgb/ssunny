const BLOG_RSS_URL = 'https://rss.blog.naver.com/kimpo_no1.xml';

export async function handler(event) {
  const host = event.headers?.host || 'ssunnykim.netlify.app';
  const proto = event.headers?.['x-forwarded-proto'] || 'https';
  const baseUrl = `${proto}://${host}`;
  const today = new Date().toISOString().split('T')[0];

  let postUrls = [];
  try {
    const res = await fetch(BLOG_RSS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const xml = await res.text();
      const blocks = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];
      postUrls = blocks
        .slice(0, 20)
        .map((block) => {
          const guidMatch = block.match(/<(?:guid|link)[^>]*>([\s\S]*?)<\/(?:guid|link)>/i);
          const idMatch = guidMatch?.[1]?.match(/kimpo_no1\/(\d+)/);
          if (!idMatch?.[1]) return null;
          const pubMatch = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
          const parsed = pubMatch?.[1] ? new Date(pubMatch[1]) : null;
          const lastmod =
            parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().split('T')[0] : today;
          return `  <url>
    <loc>${baseUrl}/?post=${encodeURIComponent(idMatch[1])}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
        })
        .filter(Boolean);
    }
  } catch {
    // Keep root URL in sitemap if upstream RSS times out
  }

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
    body: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${postUrls.join('\n')}
</urlset>`,
  };
}
