import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const habilitarDuploClique = () => ({
  name: 'habilitar-duplo-clique',
  transformIndexHtml(html) {
    return html
      .replace(/type="module"\s*/g, 'defer ')
      .replace(/crossorigin\s*/g, '');
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile(), habilitarDuploClique()],
});