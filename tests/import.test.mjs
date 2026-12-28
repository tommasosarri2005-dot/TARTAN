import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { measure, runFromActivity } from '../js/domain/track.js';
import { localeNumber, parseGarminCsv, wholeNumber } from '../js/import/csv.js';
import { readFiles } from '../js/import/index.js';
import { isSameRun, mergeRuns } from '../js/domain/runs.js';
import { parseFit } from '../js/import/fit.js';
import { parseGpx, parseTcx } from '../js/import/xml.js';

const fixture = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url));
const asFile = (name, data) => ({
  name,
  size: data.length,
  arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
});
const text = (name, content) => asFile(name, Buffer.from(content));

test('un .FIT scritto dal kit ufficiale Garmin viene letto uguale', () => {
  const data = fixture('run.fit');
  const activity = parseFit(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
  assert.equal(activity.sport, 'running');
  assert.equal(activity.points.length, 1833);
  assert.equal(activity.laps.length, 5);
  assert.equal(activity.summary.m, 5200);
  assert.equal(activity.summary.sec, 1833);
  assert.equal(activity.summary.hr, 150);
  assert.equal(activity.summary.cadence, 170);
  assert.equal(new Date(activity.start).toISOString(), '2027-01-10T08:30:00.000Z');
  assert.ok(Math.abs(activity.points[0].lat - 45.07) < 1e-4);
  assert.equal(activity.points[0].alt, 40);
});

test('dalla corsa escono parziali, sosta esclusa e migliori tempi', async () => {
  const { items, errors } = await readFiles([asFile('run.fit', fixture('run.fit'))]);
  assert.deepEqual(errors, []);
  const { run, track } = items[0];
  assert.equal(run.km, 5.2);
  assert.equal(run.sec, 1833);
  assert.equal(run.splits.length, 6);
  assert.ok(Math.abs(run.splits[0].sec - 360) <= 2, String(run.splits[0].sec));
  assert.ok(Math.abs(run.splits[2].sec - 355) <= 6, 'la sosta non conta');
  assert.ok(Math.abs(run.best[1000] - 345) <= 2, String(run.best[1000]));
  assert.ok(run.best[5000] > 1700 && run.best[5000] < 1800);
  assert.equal(run.best[10000], undefined);
  assert.ok(run.halves.second < run.halves.first);
  assert.ok(track.lat.length > 100 && track.t.at(-1) <= 1834);
});

test('lo zip di Garmin Connect si apre da solo', async () => {
  const { items, errors } = await readFiles([asFile('run.zip', fixture('run.zip'))]);
  assert.deepEqual(errors, []);
  assert.equal(items[0].run.km, 5.2);
});

const gpxPoint = (i) =>
  `<trkpt lat="${45.07 + i * 0.00003}" lon="9.3"><ele>${40 + i / 100}</ele><time>${new Date(Date.UTC(2027, 0, 5, 18) + i * 1000).toISOString()}</time><extensions><ns3:TrackPointExtension><ns3:hr>${140 + (i % 3)}</ns3:hr></ns3:TrackPointExtension></extensions></trkpt>`;
const gpx = `<?xml version="1.0"?><gpx><trk><type>running</type><trkseg>${Array.from({ length: 601 }, (_, i) => gpxPoint(i)).join('')}</trkseg></trk></gpx>`;

test('GPX: la distanza si calcola dalle coordinate', () => {
  const activity = parseGpx(gpx);
  assert.equal(activity.sport, 'running');
  const { run } = runFromActivity(activity, 'gpx');
  assert.ok(Math.abs(run.km - 2.0) < 0.05, String(run.km));
  assert.equal(run.sec, 600);
  assert.equal(run.hr, 141);
  assert.equal(measure(activity.points).at(-1).m, 600);
});

test('TCX: distanza, cuore e giri', () => {
  const tp = (i) =>
    `<Trackpoint><Time>${new Date(Date.UTC(2027, 0, 6, 18) + i * 10000).toISOString()}</Time><Position><LatitudeDegrees>45.07</LatitudeDegrees><LongitudeDegrees>9.3</LongitudeDegrees></Position><DistanceMeters>${i * 30}</DistanceMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint>`;
  const tcx = `<TrainingCenterDatabase><Activities><Activity Sport="Running"><Lap StartTime="x"><TotalTimeSeconds>1000</TotalTimeSeconds><DistanceMeters>3000</DistanceMeters><AverageHeartRateBpm><Value>151</Value></AverageHeartRateBpm><Track>${Array.from({ length: 101 }, (_, i) => tp(i)).join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
  const activity = parseTcx(tcx);
  assert.deepEqual(activity.laps, [{ m: 3000, sec: 1000, hr: 151 }]);
  const { run } = runFromActivity(activity, 'tcx');
  assert.equal(run.km, 3);
  assert.equal(run.sec, 1000);
  assert.equal(run.hr, 150);
});

test('CSV di Garmin Connect in italiano e in inglese', () => {
  const italian =
    'Tipo di attività,Data,Preferito,Titolo,Distanza,Calorie,Tempo,FC media,FC max,Ascesa totale\n' +
    'Corsa,2026-12-20 09:12:33,false,"Pineta, corsa","8,25","600",00:52:10,148,165,62\n' +
    'Ciclismo,2026-12-19 10:00:00,false,Giro,"30,00","700",01:20:00,130,150,200\n' +
    'Corsa su tapis roulant,2026-12-18 19:00:00,false,Tapis,"5,00","300",00:31:00,--,--,--\n';
  const runs = parseGarminCsv(italian);
  assert.equal(runs.length, 2);
  assert.deepEqual(
    { date: runs[0].date, km: runs[0].km, sec: runs[0].sec, hr: runs[0].hr },
    { date: '2026-12-20', km: 8.25, sec: 3130, hr: 148 },
  );
  assert.equal(runs[1].hr, null);
  const english =
    'Activity Type,Date,Title,Distance,Time,Avg HR\nRunning,2026-12-01 07:00:00,Run,10.01,00:55:00,150\n';
  assert.equal(parseGarminCsv(english)[0].km, 10.01);
  assert.equal(localeNumber('1.234,5'), 1234.5);
  assert.equal(localeNumber('1,234.5'), 1234.5);
});

test('i file sbagliati danno un messaggio, senza rompere gli altri', async () => {
  const { items, errors } = await readFiles([
    text('foto.jpg', 'xxx'),
    text('rotto.fit', 'non sono un fit, proprio no'),
    text('vuoto.gpx', '<gpx></gpx>'),
    asFile('run.fit', fixture('run.fit')),
  ]);
  assert.equal(items.length, 1);
  assert.equal(errors.length, 3);
});

test('la stessa corsa non si importa due volte', () => {
  const run = { date: '2027-01-10', start: 1000000, km: 5.2, sec: 1833 };
  assert.ok(isSameRun(run, { ...run, start: 1030000 }));
  assert.ok(isSameRun({ ...run, start: null }, { ...run, start: null, km: 5.25 }));
  assert.ok(!isSameRun(run, { ...run, start: 90000000, date: '2027-01-12' }));
});

test('in un’attività multisport si legge solo la corsa', async () => {
  const { items, errors } = await readFiles([asFile('multi.fit', fixture('multisport.fit'))]);
  assert.deepEqual(errors, []);
  const { run } = items[0];
  assert.equal(run.km, 2.7);
  assert.equal(run.sec, 900);
  assert.equal(run.hr, 155);
  assert.equal(run.laps.length, 1);
  assert.equal(run.splits.length, 3);
});

test('il file dell’orologio completa la corsa scritta a mano senza perdere fatica e dolore', () => {
  const manual = {
    id: 'r1',
    date: '2027-01-10',
    km: 5,
    sec: 1800,
    rpe: 6,
    source: 'manual',
    pain: { level: 4 },
    shoeId: 's1',
    hr: null,
  };
  const file = {
    date: '2027-01-10',
    start: 5000,
    km: 5.2,
    sec: 1833,
    hr: 150,
    rpe: null,
    source: 'fit',
    pain: { level: 0 },
    shoeId: null,
  };
  assert.ok(isSameRun(manual, file));
  const { merged, richer } = mergeRuns(manual, file);
  assert.ok(richer);
  assert.deepEqual(
    [merged.id, merged.km, merged.hr, merged.rpe, merged.pain.level, merged.shoeId, merged.source],
    ['r1', 5.2, 150, 6, 4, 's1', 'fit'],
  );
  // Al contrario non si perde il file: la nota a mano si aggiunge soltanto.
  const back = mergeRuns(file, { ...manual, id: undefined, notes: 'vento' });
  assert.ok(!back.richer);
  assert.deepEqual(
    [back.merged.km, back.merged.notes, back.merged.rpe, back.merged.pain.level],
    [5.2, 'vento', 6, 4],
  );
});

test('nel CSV le migliaia dei battiti e del dislivello non diventano decimali', () => {
  assert.equal(wholeNumber('1,234'), 1234);
  assert.equal(wholeNumber('1.234'), 1234);
  assert.equal(wholeNumber('152'), 152);
  assert.equal(wholeNumber('--'), null);
});
