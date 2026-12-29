import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' تا فایل‌های build داخل APK (file://) هم درست لود شوند
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, host: '127.0.0.1' },
});
