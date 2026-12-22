import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.ts';
import { getDb } from './server/db.ts';
import { seedDatabase } from './server/seed.ts';
import {
  createProductionSpaHandler,
  registerPrecompressedAssetsMiddleware,
} from './server/staticProd.ts';

async function startServer() {
  const db = getDb();
  seedDatabase(db);

  const app = createApp(db);
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const hashedAssetsDir = path.join(distDir, 'assets');

    // Serve pre-compressed Brotli/gzip hashed JS/CSS/SVG assets directly from memory
    registerPrecompressedAssetsMiddleware(app, distDir);

    app.use(
      '/assets',
      express.static(hashedAssetsDir, {
        maxAge: '1y',
        immutable: true,
        etag: true,
      }),
    );
    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        setHeaders: (res, filePath) => {
          const ext = path.extname(filePath).toLowerCase();
          if (ext === '.html') {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (
            ext === '.webp' ||
            ext === '.avif' ||
            ext === '.jpg' ||
            ext === '.jpeg' ||
            ext === '.png' ||
            ext === '.ico' ||
            ext === '.svg'
          ) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          } else if (ext === '.txt' || ext === '.xml') {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );

    app.get('*', createProductionSpaHandler(distDir));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Verve Language Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Verve Language Studio server:', err);
  process.exit(1);
});
