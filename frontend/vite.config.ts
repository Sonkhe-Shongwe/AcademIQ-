import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: '/_academiq/',
  build: {
    outDir: path.resolve(__dirname, '../src/portable/workspace/bundle'),
    emptyOutDir: true,
    assetsDir: 'fonts',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/main.tsx'),
      output: {
        format: 'iife',
        name: 'AcademIQv2',
        inlineDynamicImports: true,
        entryFileNames: 'academiq-v2.js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] ?? '';
          if (name.endsWith('.css')) return 'academiq-v2.css';
          if (/\.(woff2?|ttf|otf)$/i.test(name)) return 'fonts/[name][extname]';
          return 'assets/[name][extname]';
        }
      }
    }
  }
});
