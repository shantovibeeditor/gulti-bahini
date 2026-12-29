import { defineConfig } from 'vite'; import { readdirSync, statSync, writeFileSync } from 'fs'; import { join } from 'path'; import { SHOWN } from './src/config.js';
const BUILD = +process.env.BUILD_TIME || Math.floor(Date.now() / 1000);
/** version.json tells running games what the newest build is and which files it has. Raise `apk` only when an update needs a newly installed Android app. */
const version = { name: 'version-list', apply: 'build', closeBundle() { const dir = version.dir, files = readdirSync(join(dir, 'assets')).map(n => ['assets/' + n, statSync(join(dir, 'assets', n)).size]); writeFileSync(join(dir, 'version.json'), JSON.stringify({ build: BUILD, shown: SHOWN, apk: 2, page: statSync(join(dir, 'index.html')).size, files })); }, configResolved(c) { version.dir = c.build.outDir; } };
export default defineConfig(({ command }) => ({ base: './', plugins: [version], define: { __BUILD__: command === 'build' ? BUILD : 0 }, build: { target: 'es2020', assetsInlineLimit: 0 } }));
