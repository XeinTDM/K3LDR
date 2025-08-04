import { defineConfig } from 'vite';
import { resolve } from 'path'

export default defineConfig({
  root: 'src',
  server: {
    port: 5173,
  },
  build: {
    outDir: '../dist'
  },
  resolve: {
    alias: { 
      '@tauri-apps/api': resolve(__dirname, 'node_modules/@tauri-apps/api') 
    } 
  },
  optimizeDeps: {
    include: [
      '@tauri-apps/api',
      '@tauri-apps/api/fs',
      '@tauri-apps/api/path',
      '@tauri-apps/api/tauri',
      '@tauri-apps/api/event'
    ]
  }
});
