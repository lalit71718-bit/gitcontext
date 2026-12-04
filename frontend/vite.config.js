import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The backend only accepts requests from port 5173, so the port is fixed
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
