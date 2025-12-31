const fs = require('fs-extra');
const path = require('path');
const { parse } = require('json5');




class PathResolver {
    constructor() {
        this.cache = new Map(); // root -> config
    }

    /**
     * Finds the project root by looking for package.json, tsconfig.json, or jsconfig.json
     */
    async findProjectRoot(startDir) {
        let current = startDir;
        while (true) {
            if (await fs.pathExists(path.join(current, 'package.json')) ||
                await fs.pathExists(path.join(current, 'tsconfig.json')) ||
                await fs.pathExists(path.join(current, 'jsconfig.json'))) {
                return current;
            }
            const parent = path.dirname(current);
            if (parent === current) return null; // Root reached
            current = parent;
        }
    }

    /**
     * Loads tsconfig or jsconfig paths.
     */
    async loadConfig(root) {
        if (this.cache.has(root)) return this.cache.get(root);

        let config = { paths: {}, baseUrl: '.' };

        // Try tsconfig then jsconfig
        const files = ['tsconfig.json', 'jsconfig.json'];
        for (const f of files) {
            const p = path.join(root, f);
            try {
                const content = await fs.readFile(p, 'utf-8');
                const json = parse(content);
                if (json.compilerOptions) {
                    config.baseUrl = json.compilerOptions.baseUrl || '.';
                    config.paths = json.compilerOptions.paths || {};
                    // Handle "extends" roughly? Ignoring for now to keep simple.
                }
                break;
            } catch (e) {
                console.warn(`Failed to parse ${f}: ${e.message}`);
            }
        }


        // If no config found, populate default heuristics
        if (Object.keys(config.paths).length === 0) {
            // Standard Vue/Webpack conventions
            config.paths['@/*'] = ['src/*'];
            config.paths['~/*'] = ['src/*'];
        }

        this.cache.set(root, config);
        return config;
    }

    /**
     * Attempts to resolve an aliased path.
     */
    async resolveAlias(importPath, currentDir) {
        // 1. Find root
        const root = await this.findProjectRoot(currentDir);
        if (!root) return null;

        // 2. Load config
        const { paths, baseUrl } = await this.loadConfig(root);

        // 3. Match keys in paths
        // paths: { "@/*": ["src/*"], ... }
        for (const pattern of Object.keys(paths)) {
            // pattern: @/*
            // prefix: @/
            const prefix = pattern.replace('*', '');

            if (importPath.startsWith(prefix)) {
                // suffix: store/hqDbs
                const suffix = importPath.substring(prefix.length);

                // candidates: ["src/*"]
                const candidates = paths[pattern] || [];

                for (const candidate of candidates) {
                    // target: src/
                    const targetPrefix = candidate.replace('*', '');
                    // fullTarget: src/store/hqDbs
                    let resolvedCandidate = path.join(root, baseUrl, targetPrefix, suffix);

                    // Try extensions
                    const exts = ['.js', '.jsx', '.ts', '.tsx', '.vue', '.json', '/index.js', '/index.vue', '/index.ts'];

                    if (await fs.pathExists(resolvedCandidate) && (await fs.stat(resolvedCandidate)).isFile()) {
                        return resolvedCandidate;
                    }

                    for (const ext of exts) {
                        if (await fs.pathExists(resolvedCandidate + ext)) return resolvedCandidate + ext;
                    }

                    // Also handle the case whereresolvedCandidate is a folder implying index
                    // (Covered by /index.js in exts check if attached, but let's be explicit if needed)
                }
            }
        }

        // 4. Fallback Heuristics checking if config didn't catch it
        // @components -> root/src/components
        if (importPath.startsWith('@components/')) {
            const potential = path.join(root, 'src', 'components', importPath.replace('@components/', ''));
            const exts = ['.js', '.jsx', '.ts', '.tsx', '.vue'];
            for (const ext of exts) {
                if (await fs.pathExists(potential + ext)) return potential + ext;
            }
        }

        return null;
    }
}

module.exports = new PathResolver();
