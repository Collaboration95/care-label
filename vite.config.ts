import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore plain ESM module shared with the production server
import { handleApi } from './server/api.mjs';

function apiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'care-label-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        try {
          const handled = await handleApi(req, res, env);
          if (!handled) next();
        } catch {
          res.statusCode = 500;
          res.end('{"error":"server"}');
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ''); // server-side only, never exposed to the client
  return {
    plugins: [react(), apiPlugin(env)],
    server: { port: 5184, strictPort: true },
    preview: { port: 5184, strictPort: true },
  };
});
