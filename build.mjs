// Packs everything into one file: index.html
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync } from 'node:fs';
const b64 = p => read(p).toString('base64');
const { outputFiles } = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false });
const css = read('src/style.css', 'utf8')
  .replace('FONT', () => `data:font/woff2;base64,${b64('src/fraunces-soft.woff2')}`)
  .replace('WALNUT', () => `data:image/jpeg;base64,${b64('src/walnut.jpg')}`);
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = read('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync('index.html', html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
