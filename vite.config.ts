import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' zodat de build ook vanuit een submap (bijv. GitHub Pages of een intranetpad) werkt.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, host: true },
  test: { environment: 'node' },
});
