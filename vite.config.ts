import macrosPlugin from "@insertish/vite-plugin-babel-macros";
import replace from "@rollup/plugin-replace";
import legacy from "@vitejs/plugin-legacy";
import { readFileSync } from "fs";
import { resolve } from "path";
import { defineConfig } from "vite";import { VitePWA } from "vite-plugin-pwa";

import preact from "@preact/preset-vite";

function getGitRevision() {
    try {
        const rev = readFileSync(".git/HEAD").toString().trim();
        if (rev.indexOf(":") === -1) {
            return rev;
        }

        return readFileSync(`.git/${rev.substring(5)}`)
            .toString()
            .trim();
    } catch (err) {
        console.error("Failed to get Git revision.");
        return "?";
    }
}

function getGitBranch() {
    try {
        const rev = readFileSync(".git/HEAD").toString().trim();
        if (rev.indexOf(":") === -1) {
            return "DETACHED";
        }

        return rev.split("/").pop();
    } catch (err) {
        console.error("Failed to get Git branch.");
        return "?";
    }
}

function getVersion() {
    return JSON.parse(readFileSync("package.json").toString()).version;
}

export default defineConfig({
    plugins: [
        preact(),
        macrosPlugin(),
        legacy({
            targets: ["defaults", "not IE 11"],
        }),
        VitePWA({
            srcDir: "src",
            filename: "sw.ts",
            strategies: "injectManifest",
            manifest: {
                name: "Ocelot",
                short_name: "Ocelot",
                description: "User-first, privacy-focused chat platform.",
                categories: ["communication", "chat", "messaging"],
                start_url: "/",
                orientation: "portrait",
                /*display_override: ["window-controls-overlay"],*/
                display: "standalone",
                background_color: "#101823",
                theme_color: "#101823",
                icons: [
                    {
                        src: `/assets/icons/android-chrome-192x192.png`,
                        type: "image/png",
                        sizes: "192x192",
                    },
                    {
                        src: `/assets/icons/android-chrome-512x512.png`,
                        type: "image/png",
                        sizes: "512x512",
                    },
                    {
                        src: `/assets/icons/monochrome.svg`,
                        type: "image/svg+xml",
                        sizes: "48x48 72x72 96x96 128x128 256x256",
                        purpose: "monochrome",
                    },
                    {
                        src: `/assets/icons/masking-512-512.png`,
                        type: "image/png",
                        sizes: "512x512",
                        purpose: "maskable",
                    },
                ],
            },
        }),
        replace({
            __GIT_REVISION__: getGitRevision(),
            __GIT_BRANCH__: getGitBranch(),
            __APP_VERSION__: getVersion(),
            preventAssignment: true,
        }) as any,
        {
            name: 'stub-otel',
            enforce: 'pre',
            resolveId(id) {
                if (id === '@opentelemetry/api') return '\0stub-otel';
            },
            load(id) {
                if (id === '\0stub-otel') {
                    return 'const noop=()=>{};const noopObj=new Proxy({},()=>({get:()=>noopObj}));export default{context:{active:()=>noopObj,with:(_,fn)=>fn()},propagation:{inject:noop,extract:()=>undefined,fields:()=>({})},trace:{getTracer:()=>({startSpan:()=>noopObj,withSpan:(_,fn)=>fn(),bind:(_,fn)=>fn})},metrics:{getMeter:()=>({createCounter:()=>noopObj,createHistogram:()=>noopObj})},diag:{warn:noop,error:noop,info:noop,debug:noop,verbose:noop}};';
                }
            },
        },
        {
            name: 'resolve-vfile-imports',
            enforce: 'pre',
            resolveId(id, importer) {
                if (id === '#minpath' || id === '#minproc' || id === '#minurl') {
                    const browserFiles = {
                        '#minpath': 'node_modules/rehype-parse/node_modules/vfile/lib/minpath.browser.js',
                        '#minproc': 'node_modules/rehype-parse/node_modules/vfile/lib/minproc.browser.js',
                        '#minurl': 'node_modules/rehype-parse/node_modules/vfile/lib/minurl.browser.js',
                    };
                    return resolve(__dirname, browserFiles[id]);
                }
            },
        },
    ],
    server: {
        proxy: {
            "/api/upload": {
                target: "https://0x0.st",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api\/upload/, ""),
            },
        },
    },
    build: {
        base: './',
        sourcemap: false,
        rollupOptions: {
            input: {
                main: resolve(__dirname, "index.html"),
            },
            external: (id) => false,
        },
        minify: 'esbuild',
    },
    optimizeDeps: {
        exclude: ["revolt.js", "preact-context-menu"],
        include: ["vfile", "rehype-parse", "remark-rehype", "@revoltchat/ui", "prop-types"],
    },
    resolve: {
        preserveSymlinks: true,
        alias: {
            "ws": resolve(__dirname, "src/shims/ws.ts"),
            "@opentelemetry/api": resolve(__dirname, "src/shims/opentelemetry-api.ts"),
        },
    },
});
