// Check: a node named like an Object.prototype key must still be flagged as unwired.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { spawnSync } = require('child_process');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-'));
fs.mkdirSync(path.join(root, 'scripts')); fs.mkdirSync(path.join(root, 'workflows'));
fs.copyFileSync(path.join(__dirname, 'validate-workflows.js'), path.join(root, 'scripts', 'validate-workflows.js'));
const n = (name) => ({ name, type: 'x' });
fs.writeFileSync(path.join(root, 'workflows', 'a.json'), JSON.stringify({
  name: 'a', nodes: [n('A'), n('B'), n('constructor')],
  connections: { A: { main: [[{ node: 'B', type: 'main', index: 0 }]] } },
}));
const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'validate-workflows.js')], { encoding: 'utf8' });
assert.notStrictEqual(r.status, 0, 'orphan "constructor" node should fail validation');
assert.match(r.stderr, /unwired node\(s\): constructor/);
console.log('PASS orphan prototype-named node detected');
