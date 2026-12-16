import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../lib/auth.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function auth(env) {
  const exports = {};
  vm.runInNewContext(compiled, { exports, process: { env } });
  return exports;
}

const configured = { ENABLE_LOCAL_ADMIN: 'true', ADMIN_SECRET: 'local-test-only' };
const request = { headers: new Headers({ 'x-admin-secret': configured.ADMIN_SECRET }) };

test('a deployed build disables admin even with the local flag and matching secret', () => {
  for (const NODE_ENV of ['production', 'test', undefined]) {
    const api = auth({ ...configured, NODE_ENV });
    assert.equal(api.localAdminEnabled(), false);
    assert.equal(api.verifyAdminRequest(request).authorized, false);
  }
});

test('development requires explicit opt-in, a configured secret and a matching credential', () => {
  for (const config of [{}, { ADMIN_SECRET: configured.ADMIN_SECRET }, { ...configured, ADMIN_SECRET: ' ' }]) {
    const api = auth({ NODE_ENV: 'development', ...config });
    assert.equal(api.localAdminEnabled(), false);
    assert.equal(api.verifyAdminRequest(request).authorized, false);
  }
  const api = auth({ NODE_ENV: 'development', ...configured });
  assert.equal(api.localAdminEnabled(), true);
  assert.equal(api.verifyAdminRequest({ headers: new Headers() }).authorized, false);
  assert.equal(api.verifyAdminRequest({ headers: new Headers({ 'x-admin-secret': 'wrong' }) }).authorized, false);
  assert.equal(api.verifyAdminRequest(request).authorized, true);
  const headers = new Headers({ authorization: 'Bearer ' + configured.ADMIN_SECRET });
  assert.equal(api.verifyAdminRequest({ headers }).authorized, true);
});

test('learner pages do not advertise administrative links or ask for admin credentials', async () => {
  for (const file of ['components/Footer.tsx', 'components/Navbar.tsx', 'app/guide/page.tsx',
    'app/exams/[examId]/page.tsx', 'app/practice/[examId]/page.tsx']) {
    const page = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(page, /\/admin\b|jlpt_admin_secret|Quản trị/i, file);
  }
});
