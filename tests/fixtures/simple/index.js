
const utils = require('./utils');
const path = require('path'); // Built-in, should be ignored by default if strictly filtering libs, but usually built-ins are fine or ignored depending on config. My config says ignores 'path'.
const fs = require('fs-extra'); // External lib, should be ignored.

function main() {
    utils.log('Hello');
    console.log(path.sep);
}
main();
