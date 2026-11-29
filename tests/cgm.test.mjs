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

/* The imported line is placed on the scenario's clock. A file with no
   timestamps cannot be, and the caller has to say that instead of pretending. */

import { alignToDay } from '../js/cgm.js';

const glucoseOnly = `112
118
126
137
149
161
172
181
190
`;

test('a timestamped export carries the clock time of its first reading', () => {
  assert.equal(parseCgm(dexcom).startMin, 7 * 60 + 2);
  assert.equal(parseCgm(libre).startMin, 7 * 60);
});

test('a file with no timestamps has no clock, and says so', () => {
  const parsed = parseCgm(glucoseOnly);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.startMin, null);
  assert.equal(parsed.series.length, 9);
  assert.equal(parsed.series[1].t, 5);
  const aligned = alignToDay(parsed, 6 * 60, 1440);
  assert.equal(aligned.anchored, false);
  assert.equal(aligned.offset, 0);
  assert.equal(aligned.series[0].t, 0);
});

test('a 07:02 export is shifted to sit at 07:02, not at the start of the day', () => {
  const parsed = parseCgm(dexcom);
  const aligned = alignToDay(parsed, 6 * 60, 1440);
  assert.equal(aligned.anchored, true);
  assert.equal(aligned.offset, 62);
  assert.equal(aligned.series[0].t, 62);
  assert.equal(aligned.series.at(-1).t, 102);
  assert.equal(aligned.dropped, 0);
});

test('readings before the scenario starts are left out, and counted', () => {
  const parsed = parseCgm(dexcom); // starts 07:02
  const aligned = alignToDay(parsed, 7 * 60 + 30, 1440); // scenario starts later
  assert.equal(aligned.offset, -28);
  assert.equal(aligned.dropped, 6);
  assert.ok(aligned.series.every((p) => p.t >= 0));
});

test('a day that starts after the scenario ends lines up nowhere, and is empty', () => {
  const parsed = parseCgm(libre); // 07:00, 105 minutes long
  const aligned = alignToDay(parsed, 20 * 60, 240); // 20:00, four hours
  assert.equal(aligned.series.length, 0);
  assert.equal(aligned.dropped, parsed.series.length);
});

/* A file where only some rows carry a timestamp used to lose the clock
   entirely (under 80% was treated as "no clock") and lay every reading at a
   five-minute interval. That silently redrew the day. The timestamped rows are
   anchors now, and the others are placed around them. */

const partlyClocked = `Timestamp,Glucose Value (mg/dL)
2026-11-28T08:00:00,100
,104
,108
,112
,116
2026-11-28T08:22:00,120
,124
,128
,132
2026-11-28T08:40:00,136
`;

const leadingGap = `Timestamp,Glucose Value (mg/dL)
,100
,106
2026-11-28T08:10:00,112
,118
,124
2026-11-28T08:25:00,130
,134
,138
`;

const oneAnchor = `Timestamp,Glucose Value (mg/dL)
,100
,104
,108
2026-11-28T08:10:00,112
,116
,120
,124
,128
,132
`;

test('a partly timestamped file keeps its real times, not an even five-minute grid', () => {
  const parsed = parseCgm(partlyClocked);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.series.length, 10);
  // the anchors are exact, including the irregular 22 and 40 minutes
  assert.equal(parsed.series[5].t, 22);
  assert.equal(parsed.series[9].t, 40);
  // without the clock this row would have been at minute 20
  assert.ok(Math.abs(parsed.series[4].t - 17.6) <= 1, `row 4 at ${parsed.series[4].t}`);
  assert.equal(parsed.startMin, 8 * 60);
});

test('rows before the first timestamp are placed backwards and move the start time', () => {
  const parsed = parseCgm(leadingGap);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.series.length, 8);
  // first stamped row is 08:10 at index 2; two rows earlier is 08:00
  assert.equal(parsed.startMin, 8 * 60);
  assert.equal(parsed.series[2].t, 10);
  assert.equal(parsed.series[0].t, 0);
  assert.equal(parsed.series[7].t, 35);
});

test('one timestamped row is enough to keep the clock', () => {
  const parsed = parseCgm(oneAnchor);
  assert.ok(!parsed.error, parsed.error);
  assert.equal(parsed.series.length, 9);
  assert.equal(parsed.startMin, 8 * 60 + 10 - 15);
  assert.equal(parsed.series[3].t, 15);
  assert.equal(parsed.series[0].t, 0);
  const aligned = alignToDay(parsed, 7 * 60, 1440);
  assert.equal(aligned.anchored, true);
  assert.equal(aligned.offset, 55);
});
