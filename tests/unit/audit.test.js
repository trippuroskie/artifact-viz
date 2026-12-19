const test = require('node:test'); const assert = require('node:assert/strict');
const { A } = require('./load')();

const facts = (over = {}) => A.fromPastedJson(JSON.stringify({
  robots: { status: 'ok', text: 'User-agent: *\nAllow: /\nSitemap: https://acme.com/sitemap.xml' }, llms: { status: 'ok', text: '# Acme' },
  sitemap: true, https: true, httpRedirect: true, status200: true, title: 'Acme', description: 'Acme makes analytics for startups', canonical: 'https://acme.com/',
  h1Count: 1, lang: 'en', words: 900, jsShell: false, jsonld: { blocks: 2, allParse: true, org: { name: true, url: true, logo: true }, sameAs: true, website: true },
  headings: ['What is Acme?', 'Pricing'], definition: true, answerFirst: true, specificFacts: true, faq: true, author: true, dates: true, about: true, contact: true, social: true, ...over
}));

test('a well-built site scores high and gets a Strong or Good label', () => {
  const s = A.score(facts());
  assert.ok(s.overall >= 85, String(s.overall)); assert.match(s.label, /Strong|Good/);
});

test('blocking AI crawlers and missing basics lowers the score', () => {
  const good = A.score(facts()).overall;
  const bad = A.score(facts({ robots: { status: 'ok', text: 'User-agent: GPTBot\nDisallow: /\nUser-agent: ClaudeBot\nDisallow: /' }, llms: { status: 'absent', text: '' }, sitemap: false, jsonld: { blocks: 0 }, definition: false })).overall;
  assert.ok(bad < good - 10, `${bad} vs ${good}`);
  assert.ok(A.score(facts({ robots: { status: 'ok', text: 'User-agent: ClaudeBot\nDisallow: /' } })).crawlers.some((c) => c.status === 'Blocked'));
});

test('score is stable for the same facts', () => {
  assert.equal(A.score(facts()).overall, A.score(facts()).overall);
});

test('pasted JSON is checked and capped, never trusted as-is', () => {
  assert.throws(() => A.fromPastedJson('no json here'), /No JSON/);
  assert.throws(() => A.fromPastedJson('{"hello": 1}'), /audit facts/);
  const f = A.fromPastedJson('Here you go:\n```json\n{"title": "' + 'x'.repeat(5000) + '", "https": "yes", "robots": {"status": "hacked", "text": "x"}, "headings": [' + '"h",'.repeat(100) + '"h"]}\n```');
  assert.equal(f.title.length, 400); assert.equal(f.https, null); assert.equal(f.robots, null); assert.equal(f.headings.length, 40);
});
