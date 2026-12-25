import assert from "node:assert/strict";
import { flight, replayMix, duration } from "./flight.js";

assert.equal(duration, 30.5);
assert.ok(flight(0).u > 0.65 && flight(0).dive === 1);
let prev = flight(0);
for (let i = 0; i <= duration * 100; i++) {
  const t = i / 100,
    p = flight(t);
  for (const v of Object.values(p)) assert.ok(v >= 0 && v <= 1);
  assert.ok(p.u <= prev.u && p.dive <= prev.dive);
  if (t >= 6.8) assert.equal(p.u + p.dive, 0);
  if (t <= 23.0) assert.equal(p.lettering, 0);
  if (t >= 24.8) assert.equal(p.lettering, 1);
  assert.ok(p.lettering <= p.close);
  prev = p;
}
assert.equal(replayMix(25), 0);
assert.equal(replayMix(duration), 0);
console.log("Single assembly and final greeting passed");
