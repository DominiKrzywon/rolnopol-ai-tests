import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { expect, test } from 'vitest';

test('preserves an existing local configuration before contacting the application', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'rolnopol-demo-'));
  const config = join(cwd, '.env');
  try {
    writeFileSync(config, 'existing');
    const result = spawnSync(
      process.execPath,
      [resolve('scripts/demo-setup.mts')],
      {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, BASE_URL: 'http://localhost:3000' },
      },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Existing .env preserved');
    expect(readFileSync(config, 'utf8')).toBe('existing');
  } finally {
    rmSync(cwd, { recursive: true });
  }
});
