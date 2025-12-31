
const fs = require('fs-extra');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const resolve = require('resolve');
const { parse: parseVue } = require('@vue/compiler-sfc');
const BaseAnalyzer = require('./BaseAnalyzer');
const config = require('../config');
const { shouldIgnoreLib } = require('../utils/filter');
const pathResolver = require('../utils/pathResolver');

class JSAnalyzer extends BaseAnalyzer {
    async getDependencies(filePath) {
        const content = await fs.readFile(filePath, 'utf-8');
        const ext = path.extname(filePath);
        let codeToParse = content;

        // Handle Vue files specifically
        if (ext === '.vue') {
            const { descriptor } = parseVue(content);
            if (descriptor.script || descriptor.scriptSetup) {
                codeToParse = (descriptor.script && descriptor.script.content) ||
                    (descriptor.scriptSetup && descriptor.scriptSetup.content) ||
                    '';
            } else {
                // No script in vue file, no dependencies to trace from script
                codeToParse = '';
            }
        }

        if (!codeToParse.trim()) return [];

        const deps = new Set();
        const importSources = new Set();

        try {
            const plugins = [
                'jsx',
                'typescript',
                'classProperties',
                'decorators-legacy',
                'dynamicImport'
            ];

            const ast = parser.parse(codeToParse, {
                sourceType: 'module',
                plugins: plugins
            });

            traverse(ast, {
                ImportDeclaration({ node }) {
                    importSources.add(node.source.value);
                },
                CallExpression({ node }) {
                    if (
                        node.callee.name === 'require' &&
                        node.arguments.length > 0 &&
                        node.arguments[0].type === 'StringLiteral'
                    ) {
                        importSources.add(node.arguments[0].value);
                    }
                    // Handle dynamic import()
                    if (node.callee.type === 'Import' && node.arguments.length > 0 && node.arguments[0].type === 'StringLiteral') {
                        importSources.add(node.arguments[0].value);
                    }
                },
                ExportNamedDeclaration({ node }) {
                    if (node.source) {
                        importSources.add(node.source.value);
                    }
                },
                ExportAllDeclaration({ node }) {
                    if (node.source) {
                        importSources.add(node.source.value);
                    }
                }
            });

        } catch (err) {
            console.warn(`Failed to parse ${filePath}: ${err.message}`);
            // Fallback: simple regex for when babel fails on some weird syntax
            const regex = /from\s+['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\)|import\s+['"]([^'"]+)['"]/g;
            let match;
            while ((match = regex.exec(codeToParse)) !== null) {
                if (match[1]) importSources.add(match[1]);
                if (match[2]) importSources.add(match[2]);
                if (match[3]) importSources.add(match[3]);
            }
        }

        // Resolve paths
        const basedir = path.dirname(filePath);
        const resolveExtensions = config.extensions.web.concat(config.extensions.node);

        for (const src of importSources) {
            if (shouldIgnoreLib(src)) continue;

            let resolvedPath = null;

            try {
                // 1. Try standard resolution first
                resolvedPath = resolve.sync(src, {
                    basedir,
                    extensions: resolveExtensions,
                    preserveSymlinks: false
                });
            } catch (e) {
                // 2. Try Alias Resolution if standard fails
                try {
                    resolvedPath = await pathResolver.resolveAlias(src, basedir);
                } catch (ex) {
                    // ignore
                }

                // 3. Fallback: Naive relative
                if (!resolvedPath && src.startsWith('.')) {
                    try {
                        // Try exact
                        const naivePath = path.resolve(basedir, src);
                        if (!resolvedPath) {
                            for (const ext of resolveExtensions) {
                                const p = naivePath + ext;
                                if (await fs.pathExists(p)) {
                                    resolvedPath = p;
                                    break;
                                }
                                const indexP = path.join(naivePath, 'index' + ext);
                                if (await fs.pathExists(indexP)) {
                                    resolvedPath = indexP;
                                    break;
                                }
                            }
                        }
                    } catch (ignore) { }
                }
            }

            if (resolvedPath) {
                // Only include if it is not in node_modules
                if (!resolvedPath.includes('node_modules')) {
                    deps.add(resolvedPath);
                }
            }
        }

        return Array.from(deps);
    }
}

module.exports = JSAnalyzer;
