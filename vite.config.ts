import { defineConfig } from 'vite';
export default defineConfig({ base: '/app-motion-lab/', build: { target: 'es2022', chunkSizeWarningLimit: 300 } });
