import { defineConfig } from 'vite';

// VITE_BASE is set by the deploy workflow (GitHub Pages serves from /<repo>/).
export default defineConfig({
  base: process.env['VITE_BASE'] ?? './',
});
