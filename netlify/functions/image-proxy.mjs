const ALLOWED_IMAGE_HOSTS = new Set([
  'blogthumb.pstatic.net',
  'postfiles.pstatic.net',
  'blogpfthumb-phinf.pstatic.net',
  'mblogthumb-phinf.pstatic.net',
  'ssl.pstatic.net',
]);

export async function handler(event) {
  const rawUrl = event.queryStringParameters?.url || '';
  if (!rawUrl) {
    return { statusCode: 400, body: 'Missing image url' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return { statusCode: 400, body: 'Invalid image url' };
  }

  if (parsedUrl.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsedUrl.hostname)) {
    return { statusCode: 403, body: 'Disallowed image host' };
  }

  try {
    const upstream = await fetch(parsedUrl.toString(), {
      headers: {
        Referer: 'https://blog.naver.com/kimpo_no1/',
        'User-Agent': 'Mozilla/5.0 (compatible; GimpoMirwellWeb/1.0)',
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!upstream.ok) {
      return { statusCode: upstream.status, body: 'Image unavailable' };
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return { statusCode: 415, body: 'Unsupported content type' };
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    return {
      statusCode: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
      body: buffer.toString('base64'),
      isBase64Encoded: true,
    };
  } catch {
    return { statusCode: 504, body: 'Image proxy timeout' };
  }
}
