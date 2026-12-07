import { defineConfig } from 'vite';

export default defineConfig({
  base: '/incili-gastronomi-rehberi-harita/',
  test: {
    environment: 'jsdom',
  },
} as any);
