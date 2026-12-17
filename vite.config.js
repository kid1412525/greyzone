// GitHub Pages serves the game under /<repo>/ — the deploy workflow sets GZ_BASE (e.g. "/greyzone/").
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GZ_BASE || '/',
});
