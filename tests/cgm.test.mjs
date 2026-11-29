/* Importing a CGM export is the one place where a file made by another
   program meets the game. The parser is tested on the two shapes people
   actually export (Dexcom Clarity and Libre View, one comma and one semicolon),
   on a file with no header, and on a file that is not a CGM at all. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { parseCgm, cgmSummary } from '../js/cgm.js';
import { dayLink, readDay } from '../js/share.js';

const dexcom = `Index,Timestamp (YYYY-MM-DDThh:mm:ss),Event Type,Event Subtype,Patient Info,Device Info,Source Device ID,Glucose Value (mg/dL),Insulin Value (u),Carb Value (grams),Duration (hh:mm:ss),Glucose Rate of Change (mg/dL/min),Transmitter Time (Long Integer),Transmitter ID
1,2026-11-28T07:02:00,EGV,,,,,112,0,0,,0.2,,
2,2026-11-28T07:07:00,EGV,,,,,118,0,0,,0.4,,
3,2026-11-28T07:12:00,EGV,,,,,126,0,0,,0.6,,
4,2026-11-28T07:17:00,EGV,,,,,137,0,0,,0.8,,
5,2026-11-28T07:22:00,EGV,,,,,149,0,0,,0.9,,
6,2026-11-28T07:27:00,EGV,,,,,161,0,0,,0.7,,
7,2026-11-28T07:32:00,EGV,,,,,172,0,0,,0.5,,
8,2026-11-28T07:37:00,EGV,,,,,181,0,0,,0.3,,
9,2026-11-28T07:42:00,EGV,,,,,190,0,0,,0.2,,
`;

const libre = `Device;Serial Number;Device Timestamp;Record Type;Historic Glucose mg/dL;Scan Glucose mg/dL
0;ABC;28-11-2026 07:00;0;96;
0;ABC;28-11-2026 07:15;0;104;
0;ABC;28-11-2026 07:30;0;118;
0;ABC;28-11-2026 07:45;0;131;
0;ABC;28-11-2026 08:00;0;142;
0;ABC;28-11-2026 08:15;0;150;
0;ABC;28-11-2026 08:30;0;156;
0;ABC;28-11-2026 08:45;0;162;
`;

test('a Dexcom export becomes one reading per row, with minutes from the start', () => {
  const parsed = parseCgm(dexcom);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.series.length, 9);
  assert.equal(parsed.series[0].t, 0);
  assert.equal(parsed.series.at(-1).t, 40);
  assert.equal(parsed.series[0].g, 112);
  assert.match(parsed.column, /Glucose Value/i);
});

test('a Libre export with semicolons works, and its numbers are in range', () => {
  const parsed = parseCgm(libre);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.series.length, 8);
  assert.equal(parsed.series.at(-1).t, 105);
  const s = cgmSummary(parsed.series);
  assert.equal(s.count, 8);
  assert.equal(s.tir, 100);
  assert.equal(s.high, 0);
});

test('a file of rubbish is refused with a sentence, not a crash', () => {
  assert.ok(parseCgm('').error);
  assert.ok(parseCgm('hello\nworld\n').error);
  const junk = Array.from({ length: 20 }, (_, i) => `note ${i},nothing`).join('\n');
  assert.ok(parseCgm(junk).error);
});

/* One link, two results: the sender's line and the number to beat. */
test('a duel link carries the rival result through a round trip', () => {
  const url = dayLink('firstDay', [{ t: 60, k: 'bolus', u: 4, ins: 'aspart' }], 'http://x/game.html', 80, 86);
  const read = readDay(url.slice(url.indexOf('?')));
  assert.ok(read);
  assert.equal(read.target, 80);
  assert.equal(read.rival, 86);
  assert.equal(read.actions.length, 1);
});

test('an ordinary link has no rival and still reads', () => {
  const url = dayLink('firstDay', [], 'http://x/game.html', 80);
  const read = readDay(url.slice(url.indexOf('?')));
  assert.equal(read.rival, 0);
  assert.equal(read.target, 80);
});
