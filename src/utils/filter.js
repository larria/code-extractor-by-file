
const config = require('../config');
const path = require('path');

/**
 * Checks if a directory should be ignored.
 * @param {string} dirName - The name of the directory (basename).
 * @returns {boolean}
 */
function shouldIgnoreDir(dirName) {
    return config.ignoreDirs.includes(dirName);
}

/**
 * Checks if a library/module should be ignored.
 * @param {string} libName - The name of the imported library.
 * @returns {boolean}
 */
function shouldIgnoreLib(libName) {
    // Check exact match
    if (config.ignoreLibs.includes(libName)) return true;

    // Check if it starts with known prefixes or is a sub-module of ignored lib
    // e.g. 'react/jsx-runtime' should be ignored if 'react' is ignored.
    // Also common node internals like 'node:fs'
    if (libName.startsWith('node:')) return true;

    const rootLib = libName.split('/')[0];
    if (config.ignoreLibs.includes(rootLib)) return true;

    return false;
}

/**
 * Checks if a absolute file path contains any ignored directories.
 * @param {string} filePath 
 * @returns {boolean}
 */
function shouldIgnoreFile(filePath) {
    const parts = filePath.split(path.sep);
    return parts.some(part => config.ignoreDirs.includes(part));
}

module.exports = {
    shouldIgnoreDir,
    shouldIgnoreLib,
    shouldIgnoreFile
};
