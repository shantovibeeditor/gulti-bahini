// Dev server for the art baker only. The game itself never loads any of this.
import { defineConfig } from 'vite'; import { fileURLToPath } from 'url';
const up = p => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({ root: up('./'), cacheDir: '/private/tmp/iku-bake-cache', resolve: { alias: [{ find: /^three$/, replacement: up('../../../elakar-neta/node_modules/three/build/three.module.js') }, { find: /^three\/addons\//, replacement: up('../../../elakar-neta/node_modules/three/examples/jsm/') }] }, server: { port: 5199, strictPort: true, fs: { allow: [up('../../'), up('../../../elakar-neta/node_modules')] } } });
