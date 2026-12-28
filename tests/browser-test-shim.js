const queue = [];
let currentSuite = 'Root';

export function describe(name, fn) {
  const prev = currentSuite;
  currentSuite = name;
  try {
    fn();
  } finally {
    currentSuite = prev;
  }
}

export function it(name, fn) {
  queue.push({ suite: currentSuite, name, fn });
}

export async function runAllTests() {
  const start = performance.now();
  const items = [];
  let passed = 0;
  let failed = 0;
  for (const t of queue) {
    try {
      await t.fn();
      passed++;
      items.push({ suite: t.suite, name: t.name, ok: true });
    } catch (err) {
      failed++;
      items.push({ suite: t.suite, name: t.name, ok: false, error: err?.message || String(err) });
    }
  }
  const durationMs = Math.round((performance.now() - start) * 100) / 100;
  return { total: queue.length, passed, failed, durationMs, items };
}
