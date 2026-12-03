import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

const webDir = __dirname;
const repoRoot = resolve(webDir, '..');
const srcDir = resolve(webDir, 'src');

// Sources (y compris les pages HTML) dans web/src.
// Le .env est partagé avec le bridge, à la racine du dépôt.
export default defineConfig({
  root: srcDir,
  envDir: repoRoot,
  publicDir: resolve(webDir, 'public'),
  plugins: [react()],
  server: {
    // printers.json est à la racine du dépôt, hors du dossier web/.
    fs: { allow: [repoRoot] },
  },
  build: {
    outDir: resolve(webDir, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(srcDir, 'index.html'),
        camera: resolve(srcDir, 'camera/index.html'),
      },
    },
  },
});
