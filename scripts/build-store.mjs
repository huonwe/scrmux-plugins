// scripts/build-store.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PLUGINS_DIR = path.join(ROOT_DIR, 'plugins');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const ALLOWED_PERMISSIONS = new Set([
    'input:mouse',
    'input:keyboard',
    'input:touch',
    'input:gamepad',
    'clipboard:read',
    'clipboard:write',
    'net:custom',
    'net:raw',
    'screen:read',
    'ui:toolbar',
    'ui:overlay',
    'storage',
]);

function parseArgs() {
    const args = process.argv.slice(2);
    let baseUrl = process.env.STORE_BASE_URL || '.';
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--base-url' && args[i + 1]) {
            baseUrl = args[i + 1];
            i++;
        }
    }
    return { baseUrl: baseUrl.replace(/\/+$/, '') };
}

function validateManifest(manifest, dirName) {
    const errors = [];
    if (!manifest.id || typeof manifest.id !== 'string') {
        errors.push('Missing valid "id"');
    } else if (manifest.id.startsWith('scrmux.builtin.')) {
        errors.push('Namespace "scrmux.builtin.*" is reserved for core plugins');
    }

    for (const field of ['name', 'version', 'description', 'author']) {
        if (!manifest[field] || typeof manifest[field] !== 'string') {
            errors.push(`Missing required string field "${field}"`);
        }
    }

    if (manifest.permissions !== undefined) {
        if (!Array.isArray(manifest.permissions)) {
            errors.push('"permissions" must be an array');
        } else {
            for (const perm of manifest.permissions) {
                if (!ALLOWED_PERMISSIONS.has(perm)) {
                    errors.push(`Unknown permission "${perm}"`);
                }
            }
        }
    }

    if (errors.length > 0) {
        throw new Error(`[${dirName}/manifest.json] Validation failed:\n  - ${errors.join('\n  - ')}`);
    }
}

async function computeSriHash(filePath) {
    const content = await fs.readFile(filePath);
    const hash = crypto.createHash('sha384').update(content).digest('base64');
    return `sha384-${hash}`;
}

async function buildStore() {
    const { baseUrl } = parseArgs();

    await fs.rm(DIST_DIR, { recursive: true, force: true });
    await fs.mkdir(path.join(DIST_DIR, 'plugins'), { recursive: true });

    const entries = await fs.readdir(PLUGINS_DIR, { withFileTypes: true });
    const pluginDirs = entries.filter((d) => d.isDirectory()).map((d) => d.name).sort();

    const seenIds = new Set();
    const registryItems = [];

    for (const dirName of pluginDirs) {
        const pluginRoot = path.join(PLUGINS_DIR, dirName);
        const manifestPath = path.join(pluginRoot, 'manifest.json');

        let rawManifest;
        try {
            rawManifest = await fs.readFile(manifestPath, 'utf8');
        } catch {
            console.warn(`Skipping "${dirName}": no manifest.json found.`);
            continue;
        }

        const manifest = JSON.parse(rawManifest);
        validateManifest(manifest, dirName);

        if (seenIds.has(manifest.id)) {
            throw new Error(`Duplicate plugin ID "${manifest.id}" found in "${dirName}".`);
        }
        seenIds.add(manifest.id);

        const entryFile = path.resolve(pluginRoot, manifest.entry || './index.js');
        const outDir = path.join(DIST_DIR, 'plugins', dirName);
        const outFile = path.join(outDir, 'index.js');

        // 使用 esbuild 打包为浏览器单文件 ESM，保持 @scrmux/sdk 为外部 importmap 依赖
        await esbuild.build({
            entryPoints: [entryFile],
            bundle: true,
            format: 'esm',
            target: ['es2022'],
            minify: true,
            sourcemap: false,
            outfile: outFile,
            external: ['@scrmux/sdk'],
            loader: {
                '.css': 'text',
                '.svg': 'text',
            },
        });

        const integrity = await computeSriHash(outFile);
        const relativePath = `plugins/${dirName}/index.js`;
        const entryUrl = baseUrl === '.' ? `./${relativePath}` : `${baseUrl}/${relativePath}`;

        registryItems.push({
            id: manifest.id,
            name: manifest.name,
            version: manifest.version,
            description: manifest.description,
            author: manifest.author,
            category: manifest.category || 'general',
            tags: Array.isArray(manifest.tags) ? manifest.tags : [],
            icon: manifest.icon || '',
            exclusiveSlots: manifest.exclusiveSlots || false,
            scope: manifest.scope || 'session',
            iconPath: manifest.iconPath || '',
            match: manifest.match || {},
            permissions: manifest.permissions || [],
            settings: manifest.settings || [],
            toolbarButtons: manifest.toolbarButtons || [],
            entryUrl,
            integrity,
        });

        console.log(`✓ Built ${manifest.id}@${manifest.version} -> ${relativePath}`);
    }

    const registry = {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        total: registryItems.length,
        plugins: registryItems,
    };

    const registryPath = path.join(DIST_DIR, 'registry.json');
    await fs.writeFile(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');
    console.log(`\nStore index generated at dist/registry.json (${registryItems.length} plugins).`);
}

buildStore().catch((err) => {
    console.error('\nBuild failed:', err.message);
    process.exit(1);
});