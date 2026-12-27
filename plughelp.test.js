const assert = require('assert');
const { search, isOffered, makerOf, suggest, candidates, shortlist, searchDirectory } = require('./plughelp.js');

const catalog = [
  { id: 'ui@m', name: 'frontend-design', description: 'Design beautiful websites' },
  { id: 'db@m', name: 'postgres', description: 'Database queries', keywords: ['sql'] },
  { id: 'bare@m', name: 'bare' },
];
const ids = (query, installed = []) => search(query, catalog, new Set(installed)).map((p) => p.id);

assert.deepStrictEqual(ids('make a website design'), ['ui@m']);
assert.deepStrictEqual(ids('sql'), ['db@m']);
assert.deepStrictEqual(ids('website design', ['ui@m']), [], 'installed plugins are not offered');
assert.deepStrictEqual(ids('make a'), [], 'filler words match nothing');

assert.strictEqual(isOffered({ source: './external_plugins/x' }), true);
assert.strictEqual(isOffered({ source: { source: 'url', url: 'https://github.com/x/y.git' } }), true);
assert.strictEqual(isOffered({ source: { source: 'command' } }), false, 'needs a confirmation Add cannot show');
assert.strictEqual(makerOf({ author: { name: 'Unity Technologies' } }), 'Unity Technologies');
assert.strictEqual(makerOf({ source: { url: 'https://github.com/fastly/toolkit.git' } }), 'fastly');
assert.strictEqual(makerOf({ author: { name: 'A]\nB' }, source: './x' }), 'AB', 'cannot break the line format');
assert.strictEqual(makerOf({ source: './x' }), 'unknown maker');
assert.strictEqual(suggest(['design:design-critique', 'unslop']), 'suggested: design:design-critique\nsuggested: unslop');
assert.match(suggest(['unknown@nowhere', 'bad;name']), /^Nothing to suggest/);

const listing = (name, summary, more) => ({ name, entry: name.toLowerCase().replace(/ /g, '-'), summary, surfaces: ['claude_code'], publisher: { name: 'Maker' }, ...more });
const groups = candidates([
  listing('Essay Writer', 'Write an essay draft'),
  listing('Best essay draft', 'Write an essay blog article', { entry: undefined }),
  listing('Prose Edit', 'Edit prose', { checks: { review: { state: 'done' } } }),
  listing('Write essay draft blog article', 'Nothing more'),
  listing('Chat only essay', 'Write', { surfaces: ['claude_ai'] }),
  listing('Unity', 'Make a game', { entry: 'unity-by-maker' }),
  listing('Zzz', 'Nothing known'),
], 2);
const inCategory = (name) => groups.find(([c]) => c === name)[1].map((p) => p.id);
assert.deepStrictEqual(inCategory('Writing'), ['prose-edit@anthropic-plugin-directory', 'write-essay-draft-blog-article@anthropic-plugin-directory']);
assert.deepStrictEqual(inCategory('Games and 3D'), ['unity-by-maker@anthropic-plugin-directory'], 'the install name, not the title');
const small = [['Writing', groups[0][1]]];
assert.strictEqual(shortlist(['prose-edit@anthropic-plugin-directory', 'made-up@anthropic-plugin-directory'], small), '## Writing\nprose-edit@anthropic-plugin-directory: [Maker] Edit prose');
assert.strictEqual(shortlist(['made-up@anthropic-plugin-directory'], small), '', 'a bad answer keeps the old list');
const calls = [
  listing('Phone', 'Phone calls'),
  listing('Dialer', 'Phone calls', { checks: { review: { state: 'done' } } }),
  listing('Chat phone', 'Phone calls', { surfaces: ['claude_ai'] }),
  listing('Nameless phone', 'Phone calls', { entry: undefined }),
  listing('Mine', 'Phone calls'),
  listing('Essay', 'Write'),
];
assert.deepStrictEqual(searchDirectory('phone calls', calls, new Set(['mine@anthropic-plugin-directory'])).map((p) => p.id), ['phone@anthropic-plugin-directory', 'dialer@anthropic-plugin-directory'], 'only what can be installed here');
assert.strictEqual(searchDirectory('calls', calls, new Set())[0].id, 'dialer@anthropic-plugin-directory', 'reviewed first when they fit equally');
console.log('ok');
