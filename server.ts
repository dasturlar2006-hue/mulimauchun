import path from 'node:path';
import express from 'express';
import { app, IS_PRODUCTION, IS_VERCEL } from './api/_app.js';

const PORT = Number(process.env.PORT) || 3000;

export type { DraftStep, SessionDraft, StoredSubmission, VisitorSessionState } from './api/_app.js';
export { app };

async function startStandaloneServer(): Promise<void> {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startStandaloneServer().catch((err) => {
    console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
    process.exit(1);
  });
}

export default app;
