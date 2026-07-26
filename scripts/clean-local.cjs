#!/usr/bin/env node
/**
 * Don dep artifact build/log cuc bo (khong dung repo, khong dung node_modules).
 * Chi xoa cac muc da nam trong .gitignore: dist/, dist-ssr/, .vite/, .edge-profile/
 * va cac file log *.out / *.err / vite-dev.log o thu muc goc.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const DIRECTORIES = ['dist', 'dist-ssr', '.vite', '.edge-profile'];
const FILE_PATTERNS = [/\.out$/i, /\.err$/i, /^vite-dev\.log$/i];

let removed = 0;

for (const dir of DIRECTORIES) {
    const target = path.join(ROOT, dir);
    if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
        console.log(`removed ${dir}/`);
        removed += 1;
    }
}

for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (FILE_PATTERNS.some((pattern) => pattern.test(entry.name))) {
        fs.rmSync(path.join(ROOT, entry.name), { force: true });
        console.log(`removed ${entry.name}`);
        removed += 1;
    }
}

console.log(removed === 0 ? 'Nothing to clean.' : `Done. Removed ${removed} item(s).`);
