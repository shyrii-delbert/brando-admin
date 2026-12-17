import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';
import { defaultAppEnvironment, getAppConfig } from './app-env.config';

const appConfig = getAppConfig(process.env.APP_ENV ?? defaultAppEnvironment);
const devServerPort = Number(process.env.DEV_SERVER_PORT ?? '8083');
const devHmrPort = Number(process.env.DEV_HMR_PORT ?? '8083');

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: devServerPort,
    hmr: {
      port: devHmrPort,
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  define: {
    API_END_POINT: JSON.stringify(appConfig.API_END_POINT),
  },
});
