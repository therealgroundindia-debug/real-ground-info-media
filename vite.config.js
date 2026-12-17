import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY
    || env.SUPABASE_PUBLISHABLE_KEY
    || env.VITE_SUPABASE_ANON_KEY
    || "";

  return {
    define: {
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publishableKey)
    },
    build: {
      rollupOptions: {
        input: {
          main: "index.html",
          admin: "admin.html",
          employees: "employees.html",
          story: "story.html",
          browse: "browse.html",
          politicalChessboard: "political-chessboard.html"
        }
      }
    }
  };
});
