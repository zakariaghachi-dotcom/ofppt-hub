// copies the web app (repo root) into www/ for the Android shell
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
for (const f of ['index.html', 'ops.js', 'native.js', 'core.js', 'classeur.js', 'topics.js', 'tests.js', 'features.js', 'omr.js', 'exams.js', 'analysis.js', 'homework.js', 'classroom.js', 'office.js', 'module.js', 'growth.js', 'ui.js', 'official.js', 'online.js', 'sheet.js', 'listen.js', 'teams.js', 'share.html', 'icons/ofppt.png', 'views.js', 'style.css', 'icons/icon-192.png', 'icons/icon-512.png'])
  fs.copyFileSync(path.join(root, f), path.join(out, f));
// the Android build has no service worker / web manifest
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').replace(/<link rel="manifest"[^>]*>\n?/, '');
fs.writeFileSync(path.join(out, 'index.html'), html);
