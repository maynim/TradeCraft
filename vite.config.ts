import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { version } from './package.json';
import { loadDatabase } from './scripts/catalog';

const read = (name: string) => readFileSync('src/' + name, 'utf8').replace(/\r\n/g, '\n');
export default defineConfig({
  test: { include: ['tests/**/*.test.{js,ts}'], testTimeout: 30000 },
  build: {
    target: 'es2022',
    outDir: 'docs',
    emptyOutDir: false,
    lib: { entry: 'src/main.ts', formats: ['iife'], name: 'TradeCraft' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'tradecraft-offline',
      apply: 'build',
      generateBundle(_, bundle) {
        const files = Object.values(bundle);
        const entry = files[0];
        if (files.length !== 1 || entry.type !== 'chunk') throw Error('Expected a self-contained script');
        const data = loadDatabase();
        const html = read('index.html')
          .replace('{{VERSION}}', version)
          .replace('{{DATA}}', data.patch + ' · ' + data.date.split('-').reverse().join('.'))
          .replace('/*STYLE*/', () => read('style.css'))
          .replace('/*DB*/', () => JSON.stringify(data).replace(/</g, '\\u003c'))
          .replace('/*JS*/', () => entry.code.replace(/<\/script/gi, '<\\/script'));
        delete bundle[entry.fileName];
        this.emitFile({ type: 'asset', fileName: 'index.html', source: html });
        this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
      },
    },
  ],
});
