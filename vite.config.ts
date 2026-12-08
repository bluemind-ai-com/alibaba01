import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(() => ({
  plugins: [react()],
  // The restaurant's current ordering experience is client-side only.
  define: {
    __DEMO_MENU__: JSON.stringify(true),
  },
}));
