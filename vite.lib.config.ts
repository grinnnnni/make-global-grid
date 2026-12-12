import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/library',
    emptyOutDir: true,
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'erp-data-grid',
    },
    rollupOptions: {
      external: (id) => /^(react|react-dom|lucide-react)(\/.*)?$/.test(id),
    },
  },
});