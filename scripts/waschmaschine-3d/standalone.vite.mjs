import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const config = {
  plugins: [react()],
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'build/washer-offline-bundle',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve('scripts/waschmaschine-3d/standalone.tsx'),
      name: 'BibWasherOffline',
      formats: ['iife'],
      fileName: () => 'washer.js',
      cssFileName: 'washer',
    },
    rolldownOptions: { output: { codeSplitting: false } },
  },
};

export default config;
