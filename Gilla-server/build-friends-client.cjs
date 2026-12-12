const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'Gilla-clean');
const out = path.join(root, 'Gilla-friends');
let html = fs.readFileSync(path.join(sourceDir, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
function replace(from, to) {
  if (html.split(from).length !== 2) throw Error('Unexpected clean frontend near ' + from);
  html = html.replace(from, () => to);
}
const menu = fs.readFileSync(path.join(__dirname, 'friends-ui.js'), 'utf8');
replace('\nsetupTouch();\npreloadMap();', '\n' + menu + '\nsetupTouch();\npreloadMap();');
replace('function onNet(m) {', 'function onNet(m) {\n  if (friendsUI.message(m)) return;');
replace('async function enterGame() {', 'async function enterGame() {\n  if (friendsUI.blocked) return;');
replace("  if (modes[kind].phase === 0) { net.send({ t: 'vote', m: kind, map });",
  "  if (kind === 'monster' && (inMonsterLobby() || pressedLobby === 'monster')) net.send({ t: 'area', a: 'monster' });\n  if (modes[kind].phase === 0) { net.send({ t: 'vote', m: kind, map });");
replace('g && g.count ? g.count : remotes.size + 1;   // the mode\'s own room: its lobby and its game',
  "g ? (g.count ?? 0) : 0;   // BTM participants in this server's room");
replace('  const everyone = [myId, ...remotes.keys()];\n  let pool = everyone.filter',
  '  const everyone = g.who || [];\n  let pool = everyone.filter');
replace('peerFor(info.id); }', 'if (!info.bot) peerFor(info.id); }');
replace("this.title = info.title || ''; this.label = nameSprite(info.name, this.title);",
  "this.rgb = info.rgb === true; this.bot = info.bot === true; this.title = info.title || ''; this.label = nameSprite(info.name, this.title);");
replace("case 'profile': { const r = remotes.get(m.id); if (r) { r.setProfile(",
  "case 'profile': { const r = remotes.get(m.id); if (r) {\n      if (m.rgb !== undefined) { r.rgb = m.rgb === true; if (!r.rgb && m.color) r.ape.setColor(m.color); }\n      r.setProfile(");
replace('  for (const r of remotes.values()) { r.voice = levelOf(r.analyser); r.update(dt); }',
  '  for (const r of remotes.values()) {\n    if (r.rgb) r.ape.setColor(rgbHex(((Date.now() % 4000) / 4000 + (r.bot ? Math.abs(r.id % 7) / 7 : 0)) % 1));\n    r.voice = levelOf(r.analyser); r.update(dt);\n  }');
replace("MODELER: ['#9dff8a', '#21b04a'] };",
  "MODELER: ['#9dff8a', '#21b04a'], VIP: ['#ffbaff', '#bd69ff'], BUILDER: ['#adffcf', '#38c987'] };");
replace("this.open = true; myArea = ''; if (this.wantJoin)", "this.open = true; friendsUI.connect(); myArea = ''; if (this.wantJoin)");
replace('this.open = false; const code = e ?', 'this.open = false; friendsUI.disconnect(); const code = e ?');
replace(" + (ownerKey() ? '&o=' + ownerKey() : '')", '');
replace('const ground = raycast(head, DOWN, walk.head * SIZE + 0.5);',
  'if (friendsUI.fly(mv, dt)) return;\n  const ground = raycast(head, DOWN, walk.head * SIZE + 0.5);');
replace('  const change = wish.sub(', '  wish.multiplyScalar(friendsUI.speed());\n  const change = wish.sub(');
replace(" * 4.3 * (mods && MOD.superJump", " * 4.3 * friendsUI.jump() * (mods && MOD.superJump");
replace('  input.jump = false;\n  moveBody(dt);', '  friendsUI.step(grounded, dt);\n  input.jump = false;\n  moveBody(dt);');
replace("  pt('myApe');", "  friendsUI.visuals();\n  pt('myApe');");
replace('  updateLookHint();\n}\nfunction backToMenu()', '  friendsUI.graphics();\n  updateLookHint();\n}\nfunction backToMenu()');
replace('    r.visible = r.getWorldPosition(new V3()).distanceTo(h) < 8;',
  '    r.visible = friendsUI.reflections && r.getWorldPosition(new V3()).distanceTo(h) < 8;');
replace('if (h.y < killY || INTER.pits.some(b => inBounds(b, h)))',
  'if (!friendsUI.flying && (h.y < killY || INTER.pits.some(b => inBounds(b, h))))');
replace('  } else if (STICKS.on) {\n    sticksStep(dt);',
  '  } else if (STICKS.on && !friendsUI.flightMode) {\n    sticksStep(dt);');
replace("  Infinite: true, owned:", "  Infinite: false, owned:");
replace('  get Balance() { return this.Infinite ? 2147483647 : this.balance; },',
  '  get Balance() { return 999999999; },');
replace("bolts: store('gilla.bolts') ?? 0, listeners: [],",
  "get bolts() { return 999999999; }, set bolts(_value) {}, listeners: [],");
replace("if (!this.Infinite) this.balance -= total;", "this.balance = this.Balance;");
const embedded = html.replace('<head>', '<head>\n<base href="https://raw.githubusercontent.com/111bbbccc/lilla2/main/">');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll('\n', '&#10;').replaceAll('\r', '&#13;');
const oldSvg = fs.readFileSync(path.join(sourceDir, 'index.svg'), 'utf8');
const svg = oldSvg.replace(/srcdoc="[\s\S]*?"(?=><\/iframe>)/, () => 'srcdoc="' + escape(embedded) + '"');
if (svg === oldSvg) throw Error('Could not replace the iframe document.');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'index.svg'), svg);
