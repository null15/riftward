// Runs the balance bot (TypeScript) through Vite's module runner, so the bot can
// import the game rules from src/ without a build step.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const mod = await server.ssrLoadModule('/tools/balance/bot.ts');
  await mod.main(process.argv.slice(2));
} finally {
  await server.close();
}
