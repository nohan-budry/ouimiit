import path from 'node:path';
import { defineConfig } from 'vite';
import { normalizeBasePath } from './src/server/base-path.js';

const projectRoot = import.meta.dirname;

export default defineConfig(({ command }) => {
    const dev = command === 'serve';
    const serverBase = normalizeBasePath(dev ? process.env.OUIMIIT_BASE_PATH : '', 'OUIMIIT_BASE_PATH');
    const devBaseOverride = dev ? process.env.OUIMIIT_DEV_BASE_PATH : undefined;
    const devBase = devBaseOverride === undefined
        ? serverBase
        : normalizeBasePath(devBaseOverride, 'OUIMIIT_DEV_BASE_PATH');
    const apiPrefix = `${devBase}api`;

    return {
        root: path.join(projectRoot, 'src', 'frontend'),
        // Relative build URLs let Express choose the production mount at startup.
        base: dev ? devBase : './',
        publicDir: dev ? path.join(projectRoot, 'public') : false,
        build: {
            outDir: path.join(projectRoot, 'dist', 'frontend'),
            emptyOutDir: true,
            assetInlineLimit: 0
        },
        server: {
            host: '127.0.0.1',
            allowedHosts: true,
            proxy: {
                [apiPrefix]: {
                    target: `http://127.0.0.1:${Number(process.env.PORT) || 3000}`,
                    rewrite: (url) => `${serverBase}api${url.slice(apiPrefix.length)}`
                }
            }
        }
    };
});
