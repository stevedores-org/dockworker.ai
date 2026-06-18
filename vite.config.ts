import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  return {
    server: {
      port: 3000,
      host: '0.0.0.0'
    },
    plugins: [react(), tailwindcss()],
    // SECURITY: Never embed API keys in client bundles. Use VITE_* prefix
    // only for non-secret config. Gemini calls should go through a backend proxy.
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.')
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-motion': ['framer-motion']
          }
        }
      },
      sourcemap: mode !== 'production',
      minify: 'esbuild',
      target: 'es2020',
      cssMinify: true
    }
  };
});
