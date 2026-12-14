import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [{
    name: 'aurelia-preview-pages',
    configurePreviewServer(server) {
      const dist = resolve(server.config.root, server.config.build.outDir);
      server.middlewares.use((request, response, next) => {
        if (!['GET', 'HEAD'].includes(request.method)) return next();
        const path = new URL(request.url, 'http://localhost').pathname;
        if (path !== '/' && !path.endsWith('/') && existsSync(resolve(dist, '.' + path, 'index.html'))) {
          request.url = path + '/index.html';
        }
        next();
      });
      return () => server.middlewares.use((request, response, next) => {
        if (!['GET', 'HEAD'].includes(request.method) || !request.headers.accept?.includes('text/html')) return next();
        const path = new URL(request.url, 'http://localhost').pathname;
        if (existsSync(resolve(dist, '.' + path))) return next();
        response.statusCode = 404;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(request.method === 'HEAD' ? undefined : readFileSync(resolve(dist, '404.html')));
      });
    },
  }],
}));
