import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'manifest.json'), 'utf-8').trim());
const pluginNs = manifest.UUID;
const { version: pluginVersion } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'));

const outBase = path.join(root, 'dist', `${pluginNs}.sdPlugin`);
const outJs = path.join(outBase, 'js');

const isDev = process.argv.includes('--dev');
const isWatch = process.argv.includes('--watch');

// Replaces @alienfast/i18next-loader: reads locale JSON files from a directory
// and emits them as a single structured i18next resources object.
const i18nextPlugin = {
    name: 'i18next-loader',
    setup(build) {
        build.onResolve({ filter: /\/locales$/ }, args => ({
            path: path.resolve(args.resolveDir, args.path),
            namespace: 'i18next-locales',
        }));

        build.onLoad({ filter: /.*/, namespace: 'i18next-locales' }, args => {
            const localesDir = args.path;
            const resources = {};
            const watchFiles = [];

            for (const lang of fs.readdirSync(localesDir)) {
                const langDir = path.join(localesDir, lang);
                if (!fs.statSync(langDir).isDirectory()) continue;
                resources[lang] = {};
                for (const file of fs.readdirSync(langDir)) {
                    if (!file.endsWith('.json')) continue;
                    const filePath = path.join(langDir, file);
                    watchFiles.push(filePath);
                    resources[lang][path.basename(file, '.json')] = JSON.parse(
                        fs.readFileSync(filePath, 'utf-8')
                    );
                }
            }

            return {
                contents: `export default ${JSON.stringify(resources)};`,
                loader: 'js',
                watchFiles,
            };
        });
    },
};

function copyAssets() {
    fs.rmSync(outBase, { recursive: true, force: true });
    fs.mkdirSync(outJs, { recursive: true });
    fs.cpSync(path.join(root, 'assets'), outBase, { recursive: true });

    const rawManifest = fs.readFileSync(path.join(root, 'assets', 'manifest.json'), 'utf-8')
        .replace(/^﻿/, '')
        .replaceAll('assets/', '');
    const transformedManifest = JSON.parse(rawManifest);
    transformedManifest.Version = pluginVersion;
    fs.writeFileSync(
        path.join(outBase, 'manifest.json'),
        JSON.stringify(transformedManifest, null, 2),
        'utf-8'
    );

    for (const file of fs.readdirSync(path.join(root, 'assets'))) {
        if (!file.endsWith('.html')) continue;
        const content = fs.readFileSync(path.join(root, 'assets', file), 'utf-8')
            .replaceAll('{{ PLUGIN_NS }}', pluginNs)
            .replaceAll('{{ PLUGIN_VERSION }}', pluginVersion);
        fs.writeFileSync(path.join(outBase, file), content, 'utf-8');
    }
}

const buildOptions = {
    entryPoints: {
        plugin: path.join(root, 'build/entries/PluginEntry.ts'),
        propertyInspector: path.join(root, 'build/entries/PropertyInspectorEntry.ts'),
    },
    bundle: true,
    platform: 'browser',
    target: 'esnext',
    outdir: outJs,
    sourcemap: isDev,
    minify: !isDev,
    // Matches webpack's library:'connectElgatoStreamDeckSocket' + libraryExport:'default'
    format: 'iife',
    globalName: 'connectElgatoStreamDeckSocket',
    footer: { js: 'connectElgatoStreamDeckSocket = connectElgatoStreamDeckSocket["default"];' },
    plugins: [i18nextPlugin],
};

const deployDir = '/var/home/terry/.var/app/me.amankhanna.opendeck/config/opendeck/plugins';

function deploy() {
    if (!fs.existsSync(deployDir)) return;
    fs.cpSync(outBase, path.join(deployDir, path.basename(outBase)), { recursive: true });
    console.log(`Deployed -> ${deployDir}`);
}

copyAssets();

if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    console.log('Watching for changes...');
} else {
    await esbuild.build(buildOptions);
    console.log(`Built -> dist/${pluginNs}.sdPlugin/`);
    deploy();
}
