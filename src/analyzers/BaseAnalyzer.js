
/**
 * Base class for all Dependency Analyzers.
 */
class BaseAnalyzer {
    constructor() { }

    /**
     * Parses the file at filePath and returns a list of absolute paths 
     * of its direct dependencies.
     * @param {string} filePath - Absolute path to the file.
     * @returns {Promise<string[]>} - List of absolute paths of dependencies.
     */
    async getDependencies(filePath) {
        throw new Error('Not implemented');
    }
}

module.exports = BaseAnalyzer;
