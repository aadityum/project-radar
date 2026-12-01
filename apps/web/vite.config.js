import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Content-Security-Policy is added to the production build only (the dev server needs inline scripts).
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.github.com; base-uri 'none'; object-src 'none'; form-action 'none'";
const cspPlugin = { name: 'csp', apply: 'build', transformIndexHtml: (html) => html.replace('</head>', `<meta http-equiv="Content-Security-Policy" content="${csp}">\n</head>`) };
// BASE_PATH is set to /<repo-name>/ when deploying to GitHub Pages.
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [react(), cspPlugin] });
