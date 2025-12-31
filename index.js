#!/usr/bin/env node
const { Command } = require('commander');
const path = require('path');
const fs = require('fs-extra');
const Crawler = require('./src/core/Crawler');

const program = new Command();

program
    .version('1.0.0')
    .requiredOption('-f, --file <path>', 'Input file path')
    .option('-d, --depth <number>', 'Traversal depth', '2')
    .option('-o, --output <path>', 'Output directory', './output')
    .parse(process.argv);

const options = program.opts();

async function main() {
    const entryFile = path.resolve(options.file);
    const maxDepth = parseInt(options.depth, 10);
    const outputDir = path.resolve(options.output);

    await fs.ensureDir(outputDir);

    const outputFile = path.join(outputDir, 'context.txt');
    const failedFile = path.join(outputDir, 'failed_log.json');

    // Clear previous output
    await fs.writeFile(outputFile, '');
    if (await fs.pathExists(failedFile)) await fs.remove(failedFile);

    console.log(`Starting analysis on ${entryFile}`);
    console.log(`Depth: ${maxDepth}`);
    console.log(`Output: ${outputDir}`);

    const crawler = new Crawler({ maxDepth });

    try {
        const { files, failed } = await crawler.crawl(entryFile);

        console.log(`Found ${files.length} unique files.`);

        // Write to output.txt
        const stream = fs.createWriteStream(outputFile, { flags: 'a' });

        for (const file of files) {
            try {
                const content = await fs.readFile(file, 'utf-8');
                stream.write(`\n\n//File: ${file}\n`);
                stream.write('//------------------------------------------------//\n');
                stream.write(content);
                stream.write('\n//------------------------------------------------//\n');
                console.log(`Wrote: ${path.basename(file)}`);
            } catch (e) {
                console.error(`Failed to read ${file}: ${e.message}`);
                failed.push({ file, error: `Read error: ${e.message}` });
            }
        }

        stream.end();

        // Write failed log if any
        if (failed.length > 0) {
            await fs.outputJson(failedFile, failed, { spaces: 2 });
            console.log(`\nErrors occurred. See ${failedFile}`);
        } else {
            console.log('\nSuccess! No errors.');
        }

    } catch (err) {
        console.error(`Fatal error: ${err.message}`);
        process.exit(1);
    }
}

main();
