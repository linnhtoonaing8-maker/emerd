import { defineConfig } from 'vite';

// EmerD on Vite (Step 6 of the consolidated plan).
// Source lives in src/ (index.html is the entry); the build writes
// hashed files, so no manual ?v= cache-buster is needed anymore.
// Live deploy: base '/emerd/' -> outDir dist-live, copied to repo root.
// Test deploy: `vite build --base=/emerd/test/ --outDir=../dist-test`
// -> copied to test/. (Deploy mechanics are Step 5; this file is only
// the Step 1 skeleton.)
export default defineConfig({
  root: 'src',
  base: '/emerd/',
  build: {
    outDir: '../dist-live',
    emptyOutDir: true,
  },
});
