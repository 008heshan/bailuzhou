import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
const DIR = path.join(ROOT, 'dev/supabase');

test('Supabase：所有 SQL 都在 manifest 执行清单里', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  const listed = new Set(manifest.files);
  const actual = fs.readdirSync(DIR).filter((name) => name.endsWith('.sql')).sort();
  const missing = actual.filter((name) => !listed.has(name));
  const ghost = manifest.files.filter((name) => !actual.includes(name));
  assert.deepEqual(missing, [], '清单缺少 SQL: ' + missing.join(', '));
  assert.deepEqual(ghost, [], '清单里有不存在的 SQL: ' + ghost.join(', '));
});
