import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

function previewConfig(mode: string, building: boolean) {
  const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  const url = env.VITE_SUPABASE_URL?.trim();
  if (key && !/^sb_publishable_[\w-]+$/.test(key)) {
    // Older Supabase projects can use a public anon JWT. Never bundle a service-role key.
    try {
      const parts = key.split('.');
      if (parts.length !== 3 || JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role !== 'anon') {
        throw new Error();
      }
    } catch {
      throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY doit contenir une clé publique Supabase ou une clé anon.');
    }
  }
  if (url && key) return {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(key),
  };
  if (building && mode === 'production') {
    throw new Error('Configuration Supabase manquante. Définissez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY avant la compilation de production.');
  }
  console.warn('Supabase non configuré. Aperçu public uniquement, connexion et paiements désactivés.');
  return {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:54321'),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('local-preview-no-backend'),
  };
}

export default defineConfig(({ mode, command }) => ({
  define: previewConfig(mode, command === 'build'),
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
