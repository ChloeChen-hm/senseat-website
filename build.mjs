// Publish the controls with the page so a failed script request can't leave a static model.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const read = file => readFileSync(file, 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="styles\.css[^"]*">/, () => '<style>\n' + read('styles.css') + '\n</style>')
  .replace(/<script src="site\.js[^"]*" defer><\/script>/, '')
  .replace('</body>', () => '<script>\n(() => {\n' + read('site.js') + '\n})();\n</script>\n</body>');
if (!html.includes('function setupTurntable') || !html.includes('.led-hit {')) throw Error('Missing model controls');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
for (const file of ['images','fonts','audio','film.mp4','logo.png']) cpSync(file, 'dist/' + file, { recursive: true });
