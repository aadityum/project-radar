import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// BASE_PATH is set to /<repo-name>/ when deploying to GitHub Pages.
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [react()] });
