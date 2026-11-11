import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 3003 },
  preview: { port: 4173 },
  build: {
    chunkSizeWarningLimit: 1800, // Phaser itself is ~1.2 MB; it lives in its own lazily loaded chunk
    rollupOptions: { output: { manualChunks: (id) => (id.includes('/node_modules/phaser/') ? 'phaser' : undefined) } },
  },
});
