const test = require('node:test'); const assert = require('node:assert/strict');
const { S, R } = require('./load')();

const ws = { brand: { name: 'Skullcandy', domain: 'skullcandy.com', aliases: ['Skully'] }, competitors: [{ name: 'Sony', domain: 'sony.com' }, { name: 'JBL', domain: 'jbl.com' }] };
const brands = S.brandsOf(ws);
// Values made inside the sandbox have its own Array prototype; compare plain copies.
const plain = (v) => JSON.parse(JSON.stringify(v));

test('detect finds whole-word mentions in order of first appearance', () => {
  const hits = R.detect('Top picks: Sony WF-1000XM5, then JBL. Skullcandy is cheaper; sony again.', brands);
  assert.deepEqual(plain(hits.map((h) => [h.name, h.pos])), [['Sony', 1], ['JBL', 2], ['Skullcandy', 3]]);
});

test('detect matches domains and aliases, not parts of other words', () => {
  assert.deepEqual(plain(R.detect('See skullcandy.com for deals', brands).map((h) => h.name)), ['Skullcandy']);
  assert.deepEqual(plain(R.detect('Skully makes fun buds', brands).map((h) => h.name)), ['Skullcandy']);
  assert.deepEqual(plain(R.detect('Sonya and JBLX are not brands here', brands)), []);
  assert.deepEqual(plain(R.detect('', brands)), []);
});

test('namesYou and isBranded: whole words, case-insensitive, overridable per prompt', () => {
  S.st.ws = ws;
  assert.equal(S.namesYou('Skullcandy vs JLab: which is better?'), true);
  assert.equal(S.namesYou('best skully earbuds'), true);
  assert.equal(S.namesYou('best skullcandyish earbuds'), false);
  assert.equal(S.namesYou('best earbuds under $100'), false);
  assert.equal(S.isBranded({ text: 'Skullcandy vs JLab', branded: false }), false);
  assert.equal(S.isBranded({ text: 'best earbuds', branded: true }), true);
});

// entries: {promptId: {model: {b: [[brand, position, sentiment]], d: [domains], n}}}
const run = { entries: {
  p1: { haiku: { b: [['Sony', 1, 0.5], ['JBL', 2, null]], d: ['rtings.com', 'rtings.com', 'sony.com'], n: 3 }, sonnet: { b: [['JBL', 1, 0.2]], d: [], n: 0 } },
  p2: { haiku: { b: [['Skullcandy', 1, 0.8], ['Sony', 2, 0.1]], d: ['skullcandy.com'], n: 1 } }
} };

test('agg and brandRow: share of voice, visibility, position and sentiment', () => {
  S.st.ws = ws; S.st.prompts = [{ id: 'p1', text: 'best earbuds', topic: 'Buds' }, { id: 'p2', text: 'is skullcandy good?', topic: 'Brand' }];
  S.st.includeBranded = true;
  const a = S.agg(run);
  assert.equal(a.answers, 3); assert.equal(a.totalMentions, 5); assert.equal(a.withSources, 2);
  assert.equal(a.domains['rtings.com'].c, 2); assert.equal(a.domains['rtings.com'].a, 1);
  const sony = S.brandRow(a, 'Sony');
  assert.equal(sony.sov, 40); assert.ok(Math.abs(sony.vis - 66.667) < 0.01); assert.equal(sony.pos, 1.5); assert.equal(sony.sent, 0.3);
  assert.equal(S.brandRow(a, 'Nobody').sov, 0);
  assert.equal(S.brandRow(S.agg({ entries: {} }), 'Sony').sov, null);
});

test('branded prompts are left out of share of voice unless included', () => {
  S.st.ws = ws; S.st.prompts = [{ id: 'p1', text: 'best earbuds', topic: 'Buds' }, { id: 'p2', text: 'is skullcandy good?', topic: 'Brand' }];
  S.st.includeBranded = false;
  const a = S.agg(run);
  assert.equal(a.answers, 2); assert.equal(S.brandRow(a, 'Skullcandy').m, 0); assert.ok(Math.abs(S.brandRow(a, 'JBL').sov - 66.667) < 0.01, 'JBL: 2 of the 3 unbranded mentions');
  assert.equal(S.agg(run, { branded: true }).answers, 3);
  assert.equal(S.agg(run, { prompt: 'p2' }).answers, 1, 'looking at one prompt always counts it');
});

test('filters by topic and model', () => {
  S.st.includeBranded = true;
  assert.equal(S.agg(run, { topic: 'Buds' }).answers, 2);
  assert.equal(S.agg(run, { model: 'haiku' }).answers, 2);
  assert.equal(S.agg(run, { model: 'sonnet', topic: 'Brand' }).answers, 0);
});

test('missingOf lists the prompt/model pairs a stopped run still needs', () => {
  const r = { promptIds: ['p1', 'p2'], models: ['haiku', 'sonnet'], entries: run.entries };
  assert.deepEqual(plain(R.missingOf(r)), [['p2', 'sonnet']]);
  assert.deepEqual(plain(R.missingOf({ promptIds: ['p1'], models: ['opus'] })), [['p1', 'opus']]);
});

test('aggregation never edits the run it reads (database data is read-only)', () => {
  const frozen = JSON.parse(JSON.stringify(run));
  const deepFreeze = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };
  assert.doesNotThrow(() => S.agg(deepFreeze(frozen)));
});
