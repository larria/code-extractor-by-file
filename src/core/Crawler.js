
const fs = require('fs-extra');
const path = require('path');
const JSAnalyzer = require('../analyzers/JSAnalyzer');
const PythonAnalyzer = require('../analyzers/PythonAnalyzer');
const { shouldIgnoreFile, shouldIgnoreDir } = require('../utils/filter');

class Crawler {
    constructor(options = {}) {
        this.options = options; // { maxDepth: 2, rootDir: ... }
        this.visited = new Set();
        this.results = new Set();
        this.failed = []; // List of files that failed to process

        this.analyzers = {
            js: new JSAnalyzer(),
            py: new PythonAnalyzer()
        };
    }

    getAnalyzer(filePath) {
        const ext = path.extname(filePath);
        if (['.js', '.jsx', '.ts', '.tsx', '.vue', '.mjs', '.cjs'].includes(ext)) return this.analyzers.js;
        if (ext === '.py') return this.analyzers.py;
        return null;
    }

    async crawl(entryFile) {
        // Reset
        this.visited.clear();
        this.results.clear();
        this.failed = [];

        const absEntry = path.resolve(entryFile);

        if (!await fs.pathExists(absEntry)) {
            throw new Error(`Entry file does not exist: ${absEntry}`);
        }

        // BFS queue: { file: path, depth: 0 }
        const queue = [{ file: absEntry, depth: 0 }];
        this.visited.add(absEntry);
        this.results.add(absEntry);

        while (queue.length > 0) {
            const { file, depth } = queue.shift();

            if (depth >= this.options.maxDepth) {
                continue;
            }

            const analyzer = this.getAnalyzer(file);
            if (!analyzer) {
                // Can't analyze this type, but we keep it in results if it was imported
                continue;
            }

            try {
                const deps = await analyzer.getDependencies(file);

                for (const dep of deps) {
                    if (this.visited.has(dep)) continue;
                    if (shouldIgnoreFile(dep)) continue;

                    this.visited.add(dep);
                    this.results.add(dep);

                    // Enqueue for next level
                    queue.push({ file: dep, depth: depth + 1 });
                }
            } catch (err) {
                console.error(`Error processing ${file}: ${err.message}`);
                this.failed.push({ file, error: err.message });
            }
        }

        return {
            files: Array.from(this.results),
            failed: this.failed
        };
    }
}

module.exports = Crawler;
