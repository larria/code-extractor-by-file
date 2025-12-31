
const fs = require('fs-extra');
const path = require('path');
const BaseAnalyzer = require('./BaseAnalyzer');
const { shouldIgnoreLib } = require('../utils/filter');

class PythonAnalyzer extends BaseAnalyzer {
    async getDependencies(filePath) {
        const content = await fs.readFile(filePath, 'utf-8');
        const deps = new Set();
        const basedir = path.dirname(filePath);

        // Regexes
        // 1. from X import Y, Z
        const fromImportRegex = /^from\s+([a-zA-Z0-9_.]+)\s+import\s+([a-zA-Z0-9_, ]+)/gm;
        // 2. import X, Y
        const importRegex = /^import\s+([a-zA-Z0-9_, ]+)/gm;

        let match;

        // Handle "from X import Y"
        while ((match = fromImportRegex.exec(content)) !== null) {
            const modulePart = match[1]; // e.g. "utils", ".", ".sub"
            const importsPart = match[2]; // e.g. "helper", "foo, bar"
            const imports = importsPart.split(',').map(s => s.trim());

            await this.resolveFromImport(modulePart, imports, basedir, deps);
        }

        // Handle "import X, Y"
        while ((match = importRegex.exec(content)) !== null) {
            const parts = match[1].split(',').map(s => s.trim());
            for (const part of parts) {
                const name = part.split(' as ')[0];
                await this.resolveDirectImport(name, basedir, deps);
            }
        }

        return Array.from(deps);
    }

    async resolveFromImport(modulePart, imports, basedir, deps) {
        if (shouldIgnoreLib(modulePart.split('.')[0])) return;

        let lookupDir = basedir;

        // Handle Relative Imports
        if (modulePart.startsWith('.')) {
            let levels = 0;
            let p = 0;
            while (modulePart[p] === '.') {
                levels++;
                p++;
            }
            // levels=1 (.), same dir. levels=2 (..), parent.
            for (let i = 1; i < levels; i++) {
                lookupDir = path.dirname(lookupDir);
            }
            const subPath = modulePart.substring(p); // rest after dots
            if (subPath) {
                lookupDir = path.join(lookupDir, subPath.replace(/\./g, '/'));
            }
        } else {
            // Absolute import (relative to entry or project root)
            // We assume relative to basedir for simple projects, or just module resolution
            // Check if modulePart exists as a file or dir
            const relPath = modulePart.replace(/\./g, '/');
            const potentialPath = path.join(basedir, relPath);

            // If "from utils import foo", utils might be utils.py
            if (await this.checkAndAdd(potentialPath, deps)) {
                // If utils.py exists, then 'foo' is inside it. We are done (dependency is the module).
                // However, strictly speaking, if we import 'foo' from 'utils', we depend on utils.
                return;
            }
            // If utils is a dir, then maybe looking for utils/foo.py
            if (await fs.pathExists(potentialPath) && (await fs.stat(potentialPath)).isDirectory()) {
                lookupDir = potentialPath;
            }
        }

        // Now look for imported items in lookupDir
        for (const imp of imports) {
            const impName = imp.split(' as ')[0];
            const potentialFile = path.join(lookupDir, impName);
            // Try import.py
            if (await this.checkAndAdd(potentialFile, deps)) continue;

            // imports might be in __init__ of lookupDir?
            // If we didn't find specific file (e.g. other.py), but we are importing 'other' from '.',
            // then 'other.py' was checked.

            // If modulePart was just '.', lookupDir is basedir.
            // imp is 'other'. checkAndAdd(basedir/other) -> checks other.py and other/__init__.py

            // If imports might be inside __init__.py of the package?
            // If we fail to find a separate file, we assume it's defined in the package source (__init__)
            const initFile = path.join(lookupDir, '__init__');
            await this.checkAndAdd(initFile, deps);
        }
    }

    async resolveDirectImport(name, basedir, deps) {
        if (shouldIgnoreLib(name.split('.')[0])) return;
        const relPath = name.replace(/\./g, '/');
        const directPath = path.join(basedir, relPath);
        await this.checkAndAdd(directPath, deps);
    }

    async checkAndAdd(basePathStr, deps) {
        // Check .py
        if (await fs.pathExists(basePathStr + '.py')) {
            deps.add(basePathStr + '.py');
            return true;
        }
        // Check as directory with __init__.py
        if (await fs.pathExists(path.join(basePathStr, '__init__.py'))) {
            deps.add(path.join(basePathStr, '__init__.py'));
            return true;
        }
        // Check as exact file (unlikely for python import but possible if internal logic used elsewhere)
        return false;
    }
}

module.exports = PythonAnalyzer;
