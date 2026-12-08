// tasks.md and tracker/MASTER.md are generated. This fails when one is out of date:
// run `npm run tasks` (it rebuilds both) and commit the result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const python = ['python', 'python3'].find((p) => spawnSync(p, ['--version']).status === 0);

for (const script of ['tracker/build_master.py', 'tracker/build_tasks.py']) {
  test(`${script} --check`, { skip: !python && 'python is not installed' }, () => {
    const r = spawnSync(python, [script, '--check'], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}Run: npm run tasks`);
  });
}
