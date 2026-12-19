// Loads the app's plain browser scripts into a sandbox so their pure logic can be tested in Node.
const vm = require('vm'); const fs = require('fs'); const path = require('path');
module.exports = function load(files = ['util', 'store', 'runner', 'audit']) {
  const ctx = { console, URL, setTimeout, clearTimeout, Date, Math, JSON, navigator: {}, document: { querySelector: () => null, addEventListener() {} }, addEventListener() {} };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '../../app/js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
  return ctx;
};
