import { redact } from "@tanstack/redact/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vite";

export default mergeConfig(defineConfig({ plugins: [react()] }), {
  plugins: [redact()],
});
