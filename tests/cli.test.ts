import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { examples } from '../src/examples.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const image = fileURLToPath(new URL('../public/examples/split.png', import.meta.url));

test('a POSIX FIFO without a producer is rejected instead of hanging CI', {
  skip: process.platform === 'win32' && 'POSIX FIFO test is limited to Unix',
}, (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'zecguard-fifo-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  assert.equal(spawnSync('mkfifo', ['pipe'], { cwd }).status, 0);
  const result = spawnSync(process.execPath, [cli, '--request', 'pipe'], {
    cwd,
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).error, 'FILE_READ');
});

test('CLI from a neutral working directory uses real files, deterministic redacted JSON and distinct exits', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'zecguard проверка '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file: string, value: string) => writeFileSync(join(cwd, file), value);
  write('счёт.txt', `${examples.match.invoice}\r\n`);
  write('link.txt', `${examples.match.request}\n`);
  write('bad.txt', 'zcash:PRIVATE-INVALID?amount=1\n');
  const args = ['--request', 'link.txt'];
  const inv = ['--invoice', 'счёт.txt'];
  const run = (code: number, argv: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [cli, ...argv], {
      cwd,
      encoding: 'utf8',
      timeout: 12000,
    });
    assert.equal(status, code, stdout + stderr);
    assert.doesNotMatch(stdout + stderr, /PRIVATE|zcash:|ztestsapling|счёт|SU5WLTA0Mg|0\.05/);
    return JSON.parse(stdout);
  };
  assert.equal(run(0, [...args, ...inv, '--network', 'test']).status, 'match');
  assert.equal(run(1, ['--request', image, ...inv]).status, 'mismatch');
  assert.equal(run(3, args).status, 'inspected');
  assert.equal(run(2, [...args, ...inv, '--network', 'main']).error, 'WRONG_NETWORK');
  assert.equal(run(2, ['--request', 'bad.txt', ...inv]).status, 'invalid');
  assert.equal(run(2, [...args, '--invoice', 'missing.txt']).error, 'FILE_READ');
  assert.equal(run(2, [...args, '--network', 'doge']).error, 'USAGE');
  assert.equal(run(2, [...args, ...args]).error, 'USAGE');
  assert.equal(run(2, [...args, '--invoic', 'счёт.txt']).error, 'USAGE');
  assert.equal(run(2, ['--request', '.']).error, 'FILE_READ');
  write('link.txt', `${examples.match.request}\n${examples.match.request}`);
  assert.equal(run(2, [...args, ...inv]).status, 'invalid');
});
