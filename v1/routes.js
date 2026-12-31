const paths = new Map([
  ['/feed/1', '/about'], ['/feed/about', '/about'], ['/post/about', '/about'],
  ['/feed/2', '/post/2'], ['/timeline', '/archive'], ['/hashtags', '/tags'],
  ['/rss', '/rss.xml'], ['/login', '/admin/'],
]);

export function legacyRedirect(url) {
  const path = url.pathname.replace(/\/$/, '');
  const result = new URL(url);
  if (paths.has(path)) result.pathname = paths.get(path);
  else if (/^\/hashtag\/[^/]+$/.test(path)) result.pathname = path.replace('/hashtag/', '/tags/');
  else if (/^\/api\/blob\/images\/[\w.-]+\.(?:png|gif|webp|jpe?g)$/i.test(path)) result.pathname = path.slice(4);
  else return null;
  return result;
}

// Never make the old site's administrative API or arbitrary storage keys public.
export function isDownloadRequest(method, path) {
  if (method === 'POST') return path === '/api/storage/download-verify';
  return method === 'GET' && (path === '/api/storage/download-config' ||
    /^\/api\/blob\/images\/attachments\/[a-f0-9]{40}\.[a-z0-9]+$/i.test(path));
}
