import app from './index.js';
import { isDownloadRequest, legacyRedirect } from './routes.js';

// Service bindings also expose RPC methods. Hide them from the preset's Images detector.
function blogEnv({ DOWNLOADS, ...env }) { return env; }

export default {
  scheduled(event, env, ctx) { return app.scheduled(event, blogEnv(env), ctx); },
  queue(batch, env, ctx) { return app.queue(batch, blogEnv(env), ctx); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (isDownloadRequest(request.method, url.pathname)) {
      const headers = new Headers(request.headers);
      headers.delete('cookie');
      headers.delete('authorization');
      return env.DOWNLOADS.fetch(new Request(request, { headers }));
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      const target = legacyRedirect(url);
      if (target) return Response.redirect(target.href, 302);
    }
    const response = await app.fetch(request, blogEnv(env), ctx);
    if (request.method !== 'GET' || response.status !== 200 || url.pathname.startsWith('/admin') ||
        !response.headers.get('content-type')?.includes('text/html')) return response;
    return new HTMLRewriter().on('head', {
      element(head) {
        head.append('<script defer src="/__DOWNLOAD_SCRIPT__"></script>', { html: true });
      },
    }).transform(response);
  },
};
