
module.exports = {
  // Directories to ignore during traversal
  ignoreDirs: [
    'node_modules',
    '.git',
    '.svn',
    '.idea',
    '.vscode',
    'dist',
    'build',
    'coverage',
    '__pycache__',
    'venv',
    '.env'
  ],
  // Libraries/Modules to ignore (not crawl into)
  ignoreLibs: [
    // Common JS/Web
    'react',
    'react-dom',
    'vue',
    'vue-router',
    'vuex',
    'pinia',
    'jquery',
    'echarts',
    'lodash',
    'underscore',
    'moment',
    'dayjs',
    'axios',
    'fs', 'path', 'os', 'http', 'https', 'util', 'events', 'stream', 'buffer', // Node built-ins
    
    // Common Python
    'os', 'sys', 're', 'math', 'json', 'datetime', 'time', 'random',
    'numpy', 'pandas', 'requests', 'flask', 'django'
  ],
  // Common file extensions we care about
  extensions: {
    web: ['.js', '.jsx', '.ts', '.tsx', '.vue', '.mjs', '.cjs'],
    node: ['.js', '.mjs', '.cjs', '.ts', '.json'],
    python: ['.py']
  }
};
