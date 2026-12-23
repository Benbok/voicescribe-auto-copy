const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const script = readFileSync(join(__dirname, 'overlay.js'), 'utf8');

function setup() {
  const elements = new Map();
  const timers = new Set();
  let update;
  runInNewContext(script, {
    Date: { now: () => 12000 },
    window: { recordingOverlay: { onState: callback => { update = callback; } } },
    document: { getElementById(id) {
      if (!elements.has(id)) elements.set(id, { dataset: {}, textContent: '' });
      return elements.get(id);
    } },
    setInterval: callback => { timers.add(callback); return callback; },
    clearInterval: callback => timers.delete(callback),
  });
  return { timers, elements, send: status => update({ status, startedAt: 0 }) };
}

test('overlay only runs the elapsed timer during recording', () => {
  const { send, timers, elements } = setup();
  assert.equal(timers.size, 0);
  send('RECORDING');
  assert.equal(elements.get('timer').textContent, '0:12');
  send('RECORDING');
  assert.equal(timers.size, 1);
  send('PROCESSING');
  assert.equal(timers.size, 0);
  assert.equal(elements.get('timer').textContent, '');
  send('COMPLETED');
  assert.equal(timers.size, 0);
  send('RECORDING');
  assert.equal(timers.size, 1);
  send('ERROR');
  assert.equal(timers.size, 0);
});
