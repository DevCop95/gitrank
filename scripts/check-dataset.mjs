// Fails the build when the committed dataset is missing or obviously broken,
// so a bad scraper run can never be published to GitHub Pages.
import { readFileSync } from 'node:fs';

const file = process.argv[2] || 'public/data/committers.json';
const MIN_COUNTRIES = 10;
const RANKING_SIZE = 30;

function fail(message) {
  console.error(`Dataset check failed: ${message}`);
  process.exit(1);
}

let dataset;
try {
  dataset = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  fail(`cannot read ${file}: ${error.message}`);
}

const countries = dataset.countries;
if (!countries || typeof countries !== 'object') fail('missing "countries" object');
if (Number.isNaN(Date.parse(dataset.last_updated))) fail('"last_updated" is not a valid date');

const codes = Object.keys(countries);
if (codes.length < MIN_COUNTRIES) fail(`only ${codes.length} countries (expected at least ${MIN_COUNTRIES})`);
if (!countries.World) fail('missing "World" entry');

let developers = 0;
for (const code of codes) {
  const country = countries[code];
  const list = country?.top_developers;
  if (!Array.isArray(list)) fail(`${code}: "top_developers" is not a list`);
  if (list.length !== RANKING_SIZE || country.count !== list.length) {
    fail(`${code}: expected ${RANKING_SIZE} profiles and a matching count`);
  }
  const logins = new Set();
  for (const [index, dev] of list.entries()) {
    if (typeof dev?.login !== 'string' || !dev.login) fail(`${code}: developer without login`);
    const expectedRank = index + 1;
    if (dev.rank !== expectedRank) {
      fail(`${code}/${dev.login}: expected rank ${expectedRank}, got ${dev.rank}`);
    }
    const login = dev.login.toLowerCase();
    if (logins.has(login)) fail(`${code}: duplicate login ${dev.login}`);
    logins.add(login);
  }
  developers += list.length;
}
if (developers === 0) fail('no developers in dataset');

console.log(`Dataset OK: ${codes.length} countries, ${developers} developers, updated ${dataset.last_updated}`);
