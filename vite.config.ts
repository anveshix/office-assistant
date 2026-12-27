import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The Gemini key stays on the server. Never add it to `define` here.
export default defineConfig({ plugins: [react(), tailwindcss()] });
