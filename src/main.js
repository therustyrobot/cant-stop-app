import { createTable, createFlatTable, PIPS } from './dice3d.js';
import { rollDice, pairings } from './rules.js';

const ROLL_MS = 1700;   // roll to results; keep under 3000
const GROUP_MS = 420;
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const dieSvg = v => `<svg class="die" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#f3e6c8"/>${
  PIPS[v].map(([x, y]) => `<circle cx="${16 + x * 8}" cy="${16 + y * 8}" r="3.3" fill="#251209"/>`).join('')}</svg>`;

// Outlined version for the results, so the totals stay the brightest thing in the row.
const dieOutline = v => `<svg class="mini" viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="6" fill="none" stroke="currentColor" stroke-width="2"/>${
  PIPS[v].map(([x, y]) => `<circle cx="${16 + x * 8}" cy="${16 + y * 8}" r="2.8" fill="currentColor"/>`).join('')}</svg>`;

let table;
try { table = createTable($('table'), $('stage')); }
catch { $('table').remove(); table = createFlatTable($('stage'), dieSvg); }

let values = [1, 5, 4, 6], options = [], rolling = false;
table.rest(values);

function show() {
  options = pairings(values);
  const pair = (a, b) => `<span class="pair">${dieOutline(values[a])}${dieOutline(values[b])}</span>`;
  $('pairings').innerHTML = options.map(({ sums, order: [a, b, c, d] }, i) =>
    `<button class="row" type="button" aria-pressed="false" data-i="${i}" aria-label="${sums.join(' and ')}">${
      pair(a, b)}<span class="sums">${sums[0]}<i>&amp;</i>${sums[1]}</span>${pair(c, d)}</button>`).join('');
  $('note').className = '';
  $('note').textContent = ['', 'This roll makes only one pairing.', 'This roll makes only two different pairings.', ''][options.length];
  $('live').textContent = `Rolled ${values.join(', ')}. You can make ${options.map(o => o.sums.join(' and ')).join('; or ')}.`;
}

async function roll() {
  if (rolling) return;
  rolling = true;
  $('roll').setAttribute('aria-disabled', 'true');
  $('pairings').innerHTML = $('note').textContent = '';
  values = rollDice();
  await table.roll(values, calm.matches ? 1 : ROLL_MS);
  show();
  rolling = false;
  $('roll').removeAttribute('aria-disabled');
}

$('roll').addEventListener('click', roll);
$('pairings').addEventListener('click', e => {
  const row = e.target.closest('.row');
  if (!row || rolling) return;
  for (const r of $('pairings').children) r.setAttribute('aria-pressed', r === row);
  table.group(options[row.dataset.i].order, calm.matches ? 1 : GROUP_MS, values);
});
$('note').className = 'lone';

const rules = $('rules');
$('help').addEventListener('click', () => { rules.showModal(); $('rules-text').scrollTop = 0; });
$('close').addEventListener('click', () => rules.close());
rules.addEventListener('click', e => { if (e.target === rules) rules.close(); });   // tap outside the sheet

// Keep the phone awake between turns, where the browser allows it.
const stayAwake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', stayAwake);
document.addEventListener('click', stayAwake, { once: true });
