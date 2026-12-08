import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const project = new URL('../', import.meta.url);

await rm(new URL('dist/', project), { recursive: true, force: true });
await build({ configFile: fileURLToPath(new URL('vite.config.mjs', project)) });
await Promise.all([
    cp(new URL('src/server/', project), new URL('dist/server/', project), { recursive: true }),
    cp(new URL('public/', project), new URL('dist/public/', project), { recursive: true })
]);
