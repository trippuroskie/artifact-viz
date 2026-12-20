const test = require('node:test'); const assert = require('node:assert/strict');
const { R } = require('./load')();

const run = (web, byModel) => ({ webSearch: web, usage: { answer: 1, byModel } });

test('secsPerAnswer averages measured answers per model and web setting', () => {
  const runs = [
    run(true, { 'claude-haiku-5-5': { n: 4, ms: 40000, chars: 1 } }),
    run(true, { 'claude-haiku-5-5': { n: 4, ms: 80000, chars: 1 } }),
    run(false, { 'claude-haiku-5-5': { n: 10, ms: 50000, chars: 1 } })
  ];
  assert.equal(R.secsPerAnswer(runs, 'claude-haiku-5-5', true), 15);
  assert.equal(R.secsPerAnswer(runs, 'claude-haiku-5-5', false), 5);
});

test('secsPerAnswer needs a few answers and ignores runs without usage', () => {
  assert.equal(R.secsPerAnswer([run(true, { m: { n: 2, ms: 1000, chars: 1 } })], 'm', true), null);
  assert.equal(R.secsPerAnswer([{ webSearch: true }, run(true, {})], 'm', true), null);
});
