import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // En développement, l'API Nest tourne sur le port 3000.
    proxy: { '/api': 'http://localhost:3000' },
  },
  build: { sourcemap: false },
});
