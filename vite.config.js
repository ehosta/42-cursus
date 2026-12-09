import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { viteSingleFile } from "vite-plugin-singlefile";

// Single-file build: dist/index.html embeds JS, CSS and data, so it can be hosted as one static page.
// Your intra profile (src/data/me.local.json, git-ignored) is included only if the file exists: the CI build is anonymous.
export default defineConfig({
  plugins: [svelte(), viteSingleFile()],
  build: { target: "es2022" },
});
