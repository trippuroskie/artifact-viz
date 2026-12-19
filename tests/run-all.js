// Runs every browser check against app/test.html (sample data from tests/mock.js) and fails if any check fails.
const { execFileSync } = require('child_process'); const path = require('path');
const suites = ['phone', 'desk', 'drawer', 'tabbar', 'status', 'branded', 'heal', 'qa2'];
let failed = 0;
for (const s of suites) {
  let out = '';
  try { out = execFileSync(process.execPath, [path.join(__dirname, s + '.js')], { encoding: 'utf8', timeout: 300000 }); } catch (e) { out = (e.stdout || '') + (e.stderr || ''); failed++; console.log(`✗ ${s}: crashed`); console.log(out.split('\n').slice(0, 8).join('\n')); continue; }
  const fails = out.split('\n').filter((l) => /^FAIL/.test(l)); const passes = out.split('\n').filter((l) => /^PASS/.test(l)).length;
  if (fails.length) { failed++; console.log(`✗ ${s}: ${fails.length} failed`); fails.forEach((l) => console.log('  ' + l)); } else console.log(`✓ ${s}${passes ? `: ${passes} passed` : ''}`);
}
process.exit(failed ? 1 : 0);
