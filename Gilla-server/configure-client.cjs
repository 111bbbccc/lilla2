const fs = require('node:fs');
const path = require('node:path');

function configureClient(target, server) {
  const url = new URL(server);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw Error('Use the public HTTPS origin only, such as https://your-game.onrender.com.');
  }
  const htmlPath = path.join(target, 'index.html');
  const svgPath = path.join(target, 'index.svg');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const svg = fs.readFileSync(svgPath, 'utf8');
  const htmlSetting = /^window\.GILLA_SERVER = (?:'[^']*'|"[^"]*");$/m;
  const svgSetting = /window\.GILLA_SERVER = (?:'[^']*'|&quot;[^;]*?&quot;);/;
  if (!htmlSetting.test(html) || !svgSetting.test(svg)) throw Error('Expected the clean Gilla HTML and SVG.');
  fs.writeFileSync(htmlPath, html.replace(htmlSetting, () => 'window.GILLA_SERVER = ' + JSON.stringify(url.origin) + ';'));
  fs.writeFileSync(svgPath, svg.replace(svgSetting, () => "window.GILLA_SERVER = '" + url.origin + "';"));
}

const [server, folder] = process.argv.slice(2);
if (!server) throw Error('Usage: node configure-client.cjs https://your-game.onrender.com [frontend-folder]');
configureClient(folder || path.resolve(__dirname, '../Gilla-clean'), server);
console.log('Updated index.html and index.svg.');
