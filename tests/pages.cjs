const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { render } = require('../scripts/build.cjs');

const docs = path.resolve(__dirname, '../docs');
const html = fs.readFileSync(path.join(docs, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

assert.ok(html === render(), 'docs/index.html needs a rebuild. Run npm run build.');
assert.ok(fs.existsSync(path.join(docs, '.nojekyll')));
assert.match(html, /<title>TradeCraft /);
assert.doesNotMatch(html, /\{\{VERSION\}\}|\/\*(STYLE|DB|JS)\*\//);
assert.doesNotMatch(html, /(?:src|href)=["'](?:\/|file:|[a-z]:\\)/i);
const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/gi));
assert.equal(scripts.length, 1);
new vm.Script(scripts[0][1], { filename: 'docs/index.html' });
console.log('GitHub Pages build is current and self-contained.');
