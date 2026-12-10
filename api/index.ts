import type { IncomingMessage, ServerResponse } from 'node:http';
import app from './_app.js';

type VercelRequest = IncomingMessage & {
  url?: string;
  originalUrl?: string;
  body?: unknown;
  _body?: boolean;
};

export default function handler(req: VercelRequest, res: ServerResponse): void {
  try {
    const rawUrl = req.url || '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    const forwardedPath = parsed.searchParams.get('__vercel_path');

    if (forwardedPath !== null) {
      parsed.searchParams.delete('__vercel_path');
      const cleanSubpath = forwardedPath.replace(/^\/+/, '');
      const queryString = parsed.searchParams.toString();
      const normalizedUrl = `/api/${cleanSubpath}${queryString ? `?${queryString}` : ''}`;
      req.url = normalizedUrl;
      if ('originalUrl' in req) {
        req.originalUrl = normalizedUrl;
      }
    } else if (!parsed.pathname.startsWith('/api/')) {
      const cleanPath = parsed.pathname === '/api' ? '/' : parsed.pathname;
      if (cleanPath !== '/') {
        const normalizedUrl = `/api${cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`}${parsed.search}`;
        req.url = normalizedUrl;
        if ('originalUrl' in req) {
          req.originalUrl = normalizedUrl;
        }
      }
    }

    app(req as unknown as Parameters<typeof app>[0], res as unknown as Parameters<typeof app>[1]);
  } catch (err) {
    console.error('[vercel-handler] Fatal request error:', {
      method: req.method,
      url: req.url,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'Server xizmati vaqtincha ishlamayapti. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
        }),
      );
    }
  }
}
