const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');
const catalog = require('./catalog.cjs');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8').replace(/\r\n/g, '\n');

function render() {
  const js = ['gems.js', 'core.js', 'groups.js', 'ui.js'].map(read).join('\n');
  const data = JSON.stringify(catalog).replace(/</g, '\\u003c');

  return read('index.html')
    .replace('{{VERSION}}', version)
    .replace('/*STYLE*/', () => read('style.css'))
    .replace('/*DB*/', () => data)
    .replace('/*JS*/', () => js);
}

if (require.main === module) {
  const output = path.join(root, 'docs');
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'index.html'), render());
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  console.log('TradeCraft ' + version + ' → docs/index.html');
}

module.exports = { render };
