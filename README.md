
# Code Context Extractor

A Node.js tool to traverse dependencies of a code file (Web/Node.js/Python) and extract all relevant source code into a single text file. This is useful for providing context to LLMs.

## Features
- **Multi-language Support**:
    - JavaScript/TypeScript (React, Vue, Node.js)
    - Python
- **Smart Traversal**:
    - Configurable depth (default: 2)
    - Deduplicates files
    - Handles circular dependencies
- **Smart Filtering**:
    - Ignores `node_modules`, `.git`, `dist`, etc.
    - Ignores popular large libraries (React, Vue, jQuery, Echarts, etc.)
- **Output**:
    - Consolidated `context.txt` with clear file delimiters.
    - `failed_log.json` for any processing errors.

## Installation

```bash
npm install
```

## Usage

```bash
node index.js --file <path/to/entry/file> [options]
```

### Options

- `-f, --file <path>`: **(Required)** Full path to the entry file (e.g., `src/main.js`).
- `-d, --depth <number>`: Depth of dependency traversal. Default is `2`.
    - `0` means only the entry file.
    - `1` means entry file + its direct imports.
- `-o, --output <path>`: Directory to save the output files. Default is `./output`.

## Example

```bash
# Analyze a React component
node index.js --file /Users/me/projects/my-app/src/App.jsx --depth 3

# Analyze a Python script
node index.js --file /Users/me/projects/backend/main.py
```

## Architecture

- **`index.js`**: CLI entry point.
- **`src/core/Crawler.js`**: BFS traversal logic.
- **`src/analyzers/`**:
    - `JSAnalyzer.js`: Uses `@babel/parser` to extract ESM/CommonJS imports. Handles `.vue` SFCs.
    - `PythonAnalyzer.js`: Uses Regex to extract `import` and `from ... import`.
- **`src/config.js`**: Configure ignored directories and libraries.

## Extending

To add a new language:
1. Create `src/analyzers/MyLangAnalyzer.js` implementing `getDependencies(filePath)`.
2. Register it in `src/core/Crawler.js`.
3. Add extensions to `src/config.js`.

## License
MIT
