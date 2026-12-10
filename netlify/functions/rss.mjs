const BLOG_RSS_URL = 'https://rss.blog.naver.com/kimpo_no1.xml';

function decodeHtmlEntities(input) {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeHtmlEntities(m[1]).trim() : '';
}

function stripHtml(html) {
  return decodeHtmlEntities(html)
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export async function handler(event) {
  const host = event.headers?.host || 'ssunnykim.netlify.app';
  const proto = event.headers?.['x-forwarded-proto'] || 'https';
  const baseUrl = `${proto}://${host}`;
  const escapeCdata = (text) => text.replace(/\]\]>/g, ']]]]><![CDATA[>');

  let itemsXml = [];
  try {
    const res = await fetch(BLOG_RSS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const xml = await res.text();
      const blocks = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];
      itemsXml = blocks.slice(0, 20).map((block) => {
        const title = extractTag(block, 'title') || '김포 경동미르웰공인중개사 매물';
        const guid = extractTag(block, 'guid') || extractTag(block, 'link');
        const idMatch = guid.match(/kimpo_no1\/(\d+)/);
        const postId = idMatch?.[1] || encodeURIComponent(title).slice(0, 20);
        const category = extractTag(block, 'category') || '김포부동산';
        const description = stripHtml(extractTag(block, 'description'));
        const pubDate = extractTag(block, 'pubDate') || new Date().toUTCString();
        const link = `${baseUrl}/?post=${encodeURIComponent(postId)}`;

        return `    <item>
      <title><![CDATA[${escapeCdata(title)}]]></title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <category><![CDATA[${escapeCdata(category)}]]></category>
      <author>ssunny7844@naver.com (김선희)</author>
      <description><![CDATA[${escapeCdata(description)}]]></description>
      <pubDate>${pubDate}</pubDate>
    </item>`;
      });
    }
  } catch {
    // Serve channel metadata even if upstream RSS times out
  }

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
    body: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title><![CDATA[김포 경동미르웰공인중개사사무소 | 김포 장기동 지식산업센터 경동미르웰부동산]]></title>
    <link>${baseUrl}/</link>
    <atom:link href="${baseUrl}/rss.xml" rel="self" type="application/rss+xml" />
    <description><![CDATA[김포 장기동 지식산업센터 경동미르웰부동산입니다. 경기도 김포부동산, 장기동부동산, 김포사무실, 지식산업센터사무실, 구래동·운양동 사무실 및 상가·창고 매매·임대 소식.]]></description>
    <language>ko</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml.join('\n')}
  </channel>
</rss>`,
  };
}
