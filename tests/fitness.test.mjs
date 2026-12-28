import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fitnessIndex,
  halfPrediction,
  predictSeconds,
  trainingPaces,
} from '../js/domain/fitness.js';

test('un 5 km in 19:57 vale un indice di circa 50, come nelle tabelle di Daniels', () => {
  assert.ok(Math.abs(fitnessIndex(5000, 19 * 60 + 57) - 50) < 0.3);
});

test('a indice 50 la mezza equivale a circa 1:31', () => {
  assert.ok(Math.abs(predictSeconds(50, 21097.5) - (1 * 3600 + 31 * 60 + 35)) < 60);
});

test('la previsione torna all’indice di partenza', () => {
  for (const index of [25, 35, 45, 60, 75]) {
    const seconds = predictSeconds(index, 21097.5);
    assert.ok(Math.abs(fitnessIndex(21097.5, seconds) - index) < 0.05);
  }
});

test('i ritmi vanno dal più lento al più veloce', () => {
  for (const index of [22, 30, 40, 50, 65, 80]) {
    const { zones } = trainingPaces({ index });
    const middle = (k) => (zones[k][0] + zones[k][1]) / 2;
    const order = ['recupero', 'facile', 'medio', 'mezza', 'soglia', 'ripetute'];
    for (let i = 1; i < order.length; i++) {
      // Per i più forti il ritmo mezza e la soglia quasi coincidono.
      assert.ok(middle(order[i]) < middle(order[i - 1]) + 6, `${index} ${order[i]}`);
    }
  }
});

test('se il test facile è molto più lento comanda lui, ma entro un limite', () => {
  const base = trainingPaces({ index: 45 }).zones.facile;
  const felt = trainingPaces({ index: 45, easyPace: base[1] + 20 }).zones.facile;
  assert.ok(felt[1] > base[1]);
  const absurd = trainingPaces({ index: 45, easyPace: base[1] + 300 }).zones.facile;
  assert.ok(absurd[1] <= base[1] + 65);
});

test('senza nessun dato non si inventano ritmi', () => {
  assert.equal(trainingPaces({ index: null }).zones, null);
  assert.equal(halfPrediction(null), null);
});

test('la previsione è un intervallo, più largo se mancano chilometri', () => {
  const trained = halfPrediction(45, { longestKm: 18, weeklyKm: 40 });
  const fresh = halfPrediction(45, { longestKm: 7, weeklyKm: 12 });
  assert.ok(trained.low < trained.central && trained.central < trained.high);
  assert.ok(fresh.high > trained.high);
});

test('il ritmo mezza non è mai più veloce della soglia, qualunque sia l’obiettivo', () => {
  const middle = (range) => (range[0] + range[1]) / 2;
  for (let index = 20; index <= 75; index += 0.5) {
    for (const targetSeconds of [null, 3600, 5400, 6600, 8100, 10800]) {
      const { zones } = trainingPaces({ index, targetSeconds });
      assert.ok(
        middle(zones.mezza) >= middle(zones.soglia),
        `indice ${index}, obiettivo ${targetSeconds}: mezza ${zones.mezza}, soglia ${zones.soglia}`,
      );
      assert.ok(zones.mezza[0] >= zones.ripetute[0]);
    }
  }
});
