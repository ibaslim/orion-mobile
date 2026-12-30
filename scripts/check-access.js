/**
 * Checks the access rules (src/utils/access.ts) against the role and licence matrix in
 * docs/role-license-access-plan.md, the error codes for the server's refusals, and what is read from
 * the tenant data (src/utils/tenant-node.ts).
 *
 *   npm run check:access
 *
 * There is no test runner yet, so this compiles the files it needs with the project's TypeScript
 * and runs them with Node's built-in test runner. Change the expectations here when the rules change.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const SRC = path.join(__dirname, '..', 'src');
const loaded = new Map();

/** Loads a source file by its `@/` path. Type-only imports disappear when compiled. */
function load(id) {
  const file = path.join(SRC, id.replace(/^@\//, '') + '.ts');
  if (loaded.has(file)) return loaded.get(file).exports;
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: file,
  });
  const module = { exports: {} };
  loaded.set(file, module);
  new Function('require', 'module', 'exports', outputText)(
    (dep) => (dep.startsWith('@/') ? load(dep) : require(dep)),
    module,
    module.exports,
  );
  return module.exports;
}

const { moduleAccess, searchAccess, subscriptionAccess, workspaceAccess } = load('@/utils/access');
const { ApiError, codeForResponse, fallbackMessage, getErrorMessage } = load('@/services/api/errors');
const { readTenantNode } = load('@/utils/tenant-node');

// ------------------------------------------------------------------ users

const ITEMS = [
  'alerts', 'account', 'vault', 'cases', 'monitoring', 'ioc', 'tenantSettings', 'users', 'statistics',
  'systemSettings', 'billing', 'backup', 'subTenants', 'takedowns',
];
/** What every maintainer runs, wherever its tenant sits. */
const TENANT_ADMIN = ['monitoring', 'ioc', 'tenantSettings', 'users', 'statistics', 'systemSettings'];
const EVERYONE = ['alerts', 'account', 'vault'];

const tenant = (overrides = {}) => ({
  isPrimary: false,
  parentTenantId: null,
  subscriptionRequired: false,
  subscriptionStatus: null,
  ...overrides,
});
const maintainer = (overrides = {}) => ({ role: 'member', licenses: ['osint_basic', 'maintainer'], ...overrides });
/** Whether the user's licences include a search, even while the subscription locks it. */
const isSearchOffered = (user, search) => {
  const access = searchAccess(user, search);
  return access.allowed || access.reason === 'subscription';
};
const openItems = (user) => ITEMS.filter((item) => workspaceAccess(user, item).allowed);

// ------------------------------------------------------------------ workspace items

test('workspace items by user type', async (t) => {
  const cases = [
    ['primary maintainer, tenant needs a subscription and has one', maintainer({ tenant: tenant({ isPrimary: true, subscriptionRequired: true, subscriptionStatus: 'active' }) }), ITEMS],
    ['maintainer of a root tenant', maintainer({ tenant: tenant() }), [...EVERYONE, 'cases', ...TENANT_ADMIN, 'backup']],
    ['maintainer of a child tenant', maintainer({ tenant: tenant({ parentTenantId: 'parent' }) }), [...EVERYONE, 'cases', ...TENANT_ADMIN]],
    ['maintainer, tenant data not loaded', maintainer(), [...EVERYONE, 'cases', ...TENANT_ADMIN]],
    ['member', { role: 'member', licenses: ['osint_basic'], tenant: tenant({ isPrimary: true }) }, EVERYONE],
    ['member with case_management', { role: 'member', licenses: [], permissions: ['case_management'] }, [...EVERYONE, 'cases']],
    ['analyst', { role: 'analyst', licenses: ['enterprise'], tenant: tenant() }, EVERYONE],
    ['analyst with case_management', { role: 'analyst', licenses: [], permissions: ['case_management'] }, [...EVERYONE, 'cases']],
    ['analyst holding the maintainer licence', { role: 'analyst', licenses: ['maintainer'], tenant: tenant({ isPrimary: true }) }, EVERYONE],
    ['demo, even with case_management', { role: 'demo', licenses: ['enterprise'], permissions: ['case_management'] }, ['alerts', 'account']],
  ];
  for (const [name, user, expected] of cases) {
    await t.test(name, () => assert.deepEqual(openItems(user), expected));
  }
});

// ------------------------------------------------------------------ subscription lock

test('subscription lock', async (t) => {
  const locked = (status) => maintainer({ tenant: tenant({ isPrimary: true, subscriptionRequired: true, subscriptionStatus: status }) });

  await t.test('only Alerts, Account and Billing stay open', () => {
    for (const status of [null, 'canceled', 'past_due', 'expired', 'unpaid']) {
      assert.deepEqual(openItems(locked(status)), ['alerts', 'account', 'billing'], String(status));
    }
  });
  await t.test('active and trialing are open', () => {
    for (const status of ['active', 'trialing']) {
      assert.deepEqual(moduleAccess(locked(status), { module: 'general' }), { allowed: true });
    }
  });
  await t.test('modules, Deep Search and reports say why, and whether it ran out', () => {
    for (const status of ['canceled', 'past_due', 'unpaid', 'expired', 'incomplete_expired']) {
      assert.deepEqual(moduleAccess(locked(status), { module: 'general' }), { allowed: false, reason: 'subscription', expired: true }, status);
    }
    for (const status of [null, 'incomplete']) {
      assert.deepEqual(subscriptionAccess(locked(status)), { allowed: false, reason: 'subscription', expired: false }, String(status));
    }
    const ended = maintainer({ tenant: tenant({ subscriptionRequired: true, subscriptionExpiresAt: '2026-01-01' }) });
    assert.deepEqual(subscriptionAccess(ended), { allowed: false, reason: 'subscription', expired: true });
  });
  await t.test('Deep Search and reports are open with a running subscription or none needed', () => {
    assert.deepEqual(subscriptionAccess(locked('active')), { allowed: true });
    assert.deepEqual(subscriptionAccess(locked('trialing')), { allowed: true });
    assert.deepEqual(subscriptionAccess({ role: 'analyst', licenses: ['free'] }), { allowed: true });
  });
  await t.test('a locked workspace item says so too', () => {
    assert.deepEqual(workspaceAccess(locked(null), 'users'), { allowed: false, reason: 'subscription', expired: false });
  });
  await t.test('items a user never gets stay hidden, not locked', () => {
    const member = { role: 'member', licenses: [], tenant: tenant({ subscriptionRequired: true }) };
    assert.deepEqual(workspaceAccess(member, 'users'), { allowed: false, reason: 'role' });
  });
  await t.test('no subscription needed, or tenant unknown: never locked', () => {
    assert.deepEqual(moduleAccess(maintainer({ tenant: tenant() }), { module: 'general' }), { allowed: true });
    assert.deepEqual(moduleAccess(maintainer(), { module: 'general' }), { allowed: true });
  });
  await t.test('the platform admin is never locked', () => {
    assert.deepEqual(moduleAccess({ ...locked('canceled'), role: 'admin' }, { module: 'general' }), { allowed: true });
  });
});

// ------------------------------------------------------------------ modules by licence

test('modules by licence', async (t) => {
  const MODULES = ['general', 'breach', 'marketplace', 'defacement', 'social', 'exploit', 'feed', 'stealer_logs'];
  const BASIC = MODULES.slice(0, 7);
  const open = (...licenses) => {
    const user = { role: 'member', licenses };
    const modules = MODULES.filter((module) => moduleAccess(user, { module }).allowed);
    return moduleAccess(user, { flag: 'apt_intel' }).allowed ? [...modules, 'actors'] : modules;
  };

  const cases = [
    [['free'], ['general']],
    [['osint_basic'], [...BASIC, 'actors']],
    [['osint_advanced'], [...MODULES, 'actors']],
    [['enterprise'], [...MODULES, 'actors']],
    [['social_mapper'], ['stealer_logs']],
    [['free', 'social_mapper'], ['general', 'stealer_logs']],
    [['feeder'], []],
    [['pentester'], []],
    [['maintainer'], []],
    [['a_licence_this_app_does_not_know'], []],
    [[], []],
  ];
  for (const [licenses, expected] of cases) {
    await t.test(licenses.join(' + ') || 'no licence', () => assert.deepEqual(open(...licenses), expected));
  }
  await t.test('Geo Fencing comes with OSINT Advanced and Enterprise only', () => {
    const geo = (...licenses) => moduleAccess({ role: 'member', licenses }, { flag: 'geo_fencing' });
    for (const license of ['osint_advanced', 'enterprise']) assert.deepEqual(geo(license), { allowed: true }, license);
    for (const license of ['free', 'feeder', 'osint_basic', 'social_mapper', 'pentester', 'maintainer']) {
      assert.deepEqual(geo(license), { allowed: false, reason: 'license', needs: 'osint_advanced' }, license);
    }
  });
  await t.test('a locked module names the cheapest licence that adds it', () => {
    const free = { role: 'member', licenses: ['free'] };
    assert.deepEqual(moduleAccess(free, { module: 'breach' }), { allowed: false, reason: 'license', needs: 'osint_basic' });
    assert.deepEqual(moduleAccess(free, { module: 'stealer_logs' }), { allowed: false, reason: 'license', needs: 'social_mapper' });
  });
});

// ------------------------------------------------------------------ Home's searches

test("Home's searches by licence", async (t) => {
  const offered = (user) => ['deep', 'ioc'].filter((search) => isSearchOffered(user, search));
  const cases = [
    ['free', { role: 'analyst', licenses: ['free'] }, []],
    ['OSINT Basic', { role: 'analyst', licenses: ['osint_basic'] }, []],
    ['OSINT Advanced', { role: 'member', licenses: ['osint_advanced'] }, []],
    ['Social Mapper', { role: 'member', licenses: ['social_mapper'] }, []],
    ['enterprise analyst', { role: 'analyst', licenses: ['enterprise'] }, ['deep', 'ioc']],
    ['maintainer with OSINT Basic: IOC needs stealer logs', maintainer(), ['deep']],
    ['maintainer with OSINT Advanced', maintainer({ licenses: ['osint_advanced', 'maintainer'] }), ['deep', 'ioc']],
    ['the maintainer licence counts whatever the role, as on the web', { role: 'analyst', licenses: ['maintainer', 'social_mapper'] }, ['deep', 'ioc']],
    ['platform admin without stealer logs', { role: 'admin', licenses: [] }, ['deep']],
  ];
  for (const [name, user, expected] of cases) {
    await t.test(name, () => assert.deepEqual(offered(user), expected));
  }
  await t.test('an inactive subscription locks them but leaves them offered', () => {
    const user = { role: 'analyst', licenses: ['enterprise'], tenant: tenant({ subscriptionRequired: true, subscriptionStatus: 'canceled' }) };
    assert.deepEqual(offered(user), ['deep', 'ioc']);
    assert.deepEqual(searchAccess(user, 'deep'), { allowed: false, reason: 'subscription', expired: true });
  });
  await t.test('allowed with a running subscription or none needed', () => {
    assert.deepEqual(searchAccess({ role: 'analyst', licenses: ['enterprise'] }, 'ioc'), { allowed: true });
  });
});

// ------------------------------------------------------------------ server refusals

test('server refusals', async (t) => {
  await t.test('402 is a subscription refusal', () => {
    assert.equal(codeForResponse(402, { detail: 'Subscription required' }, null), 'SUBSCRIPTION_REQUIRED');
    assert.equal(codeForResponse(402, undefined, 'SUBSCRIPTION_REQUIRED'), 'SUBSCRIPTION_REQUIRED');
    assert.equal(codeForResponse(402, undefined, ' subscription_expired '), 'SUBSCRIPTION_EXPIRED');
  });
  await t.test('403 is a blocked organisation only with access_blocked: true', () => {
    assert.equal(codeForResponse(403, { access_blocked: true, detail: 'Quota exceeded' }, null), 'ACCESS_BLOCKED');
    assert.equal(codeForResponse(403, { access_blocked: 'true' }, null), 'FORBIDDEN');
    assert.equal(codeForResponse(403, '<html>Forbidden</html>', null), 'FORBIDDEN');
  });
  await t.test('the subscription header means nothing on other statuses', () => {
    assert.equal(codeForResponse(404, null, 'SUBSCRIPTION_EXPIRED'), 'NOT_FOUND');
  });
  await t.test("the server's reason is shown, else the app's message", () => {
    const error = (code, status, message) => new ApiError({ kind: 'http', code, status, message, method: 'POST', url: '/api/x' });
    assert.equal(getErrorMessage(error('ACCESS_BLOCKED', 403, 'Quota exceeded')), 'Quota exceeded');
    assert.equal(getErrorMessage(error('SUBSCRIPTION_REQUIRED', 402, '')), fallbackMessage('SUBSCRIPTION_REQUIRED'));
  });
});

// ------------------------------------------------------------------ tenant data

test('tenant data', async (t) => {
  // Shaped like a real get/tenant/node response, with made-up values.
  const response = (user = {}, tenantData = {}) => ({
    user: { username: 'someone', role: 'analyst', license: ['enterprise'], permissions: ['case_management', 'orion_mail'], twofa_enabled: false, ...user },
    tenant: {
      id: 'tenant-id', name: 'default', isDefault: true, isPrimary: false, parentTenantId: null, licenses: ['maintainer', 'enterprise'],
      subscriptionRequired: false, subscriptionStatus: null, subscriptionExpiresAt: null, accessBlocked: '',
      accountsMailPassword: 'secret', accountsMail: 'mail', accountsSmtpServer: 'smtp', stripePublishableKey: 'key',
      ...tenantData,
    },
    alerts: [{ id: 'alert' }],
  });

  await t.test('keeps only permissions, the tenant position and subscription, and 2FA', () => {
    assert.deepEqual(readTenantNode(response()), {
      permissions: ['case_management', 'orion_mail'],
      tenant: { isPrimary: false, parentTenantId: null, subscriptionRequired: false, subscriptionStatus: null, subscriptionExpiresAt: null },
      twoFactorEnabled: false,
    });
  });
  await t.test('never keeps the mail password or anything else of the tenant', () => {
    const kept = JSON.stringify(readTenantNode(response()));
    for (const value of ['secret', 'smtp', 'key', 'tenant-id', 'alert']) assert.ok(!kept.includes(value), value);
  });
  await t.test('no permissions is an empty list', () => {
    assert.deepEqual(readTenantNode(response({ permissions: [] })).permissions, []);
  });
  await t.test('a status is read in lower case, an empty parent id is none', () => {
    const { tenant: read } = readTenantNode(response({}, { subscriptionRequired: true, subscriptionStatus: ' Active ', parentTenantId: '' }));
    assert.deepEqual(read, { isPrimary: false, parentTenantId: null, subscriptionRequired: true, subscriptionStatus: 'active', subscriptionExpiresAt: null });
  });
  await t.test('an end date is kept, and an odd one is none without making the tenant unknown', () => {
    assert.equal(readTenantNode(response({}, { subscriptionExpiresAt: '2026-01-01' })).tenant.subscriptionExpiresAt, '2026-01-01');
    assert.equal(readTenantNode(response({}, { subscriptionExpiresAt: 5 })).tenant.subscriptionExpiresAt, null);
  });
  await t.test('an odd or missing tenant field leaves the tenant unknown', () => {
    for (const odd of [{ isPrimary: 'false' }, { subscriptionRequired: undefined }, { parentTenantId: 7 }, { subscriptionStatus: undefined }]) {
      assert.equal(readTenantNode(response({}, odd)).tenant, undefined, JSON.stringify(odd));
    }
  });
  await t.test('an odd body leaves everything unknown', () => {
    for (const body of [null, 'html', [], {}, { user: 'x', tenant: [] }]) assert.deepEqual(readTenantNode(body), {});
    assert.deepEqual(readTenantNode(response({ permissions: 'case_management', twofa_enabled: 'yes' })).permissions, undefined);
  });
  await t.test('an unknown tenant never locks the user out', () => {
    const { tenant: unknown } = readTenantNode(response({}, { subscriptionRequired: 'yes' }));
    assert.deepEqual(moduleAccess({ role: 'analyst', licenses: ['enterprise'], tenant: unknown }, { module: 'general' }), { allowed: true });
  });
  await t.test('free and enterprise analysts: no maintainer menu, cases only with case_management, searches only with enterprise', () => {
    const free = { role: 'analyst', licenses: ['free'], ...readTenantNode(response({ license: ['free'], permissions: [] })) };
    const enterprise = { role: 'analyst', licenses: ['enterprise'], ...readTenantNode(response()) };
    assert.deepEqual(openItems(free), EVERYONE);
    assert.deepEqual(openItems(enterprise), [...EVERYONE, 'cases']);
    assert.deepEqual(['deep', 'ioc'].filter((search) => isSearchOffered(free, search)), []);
    assert.deepEqual(['deep', 'ioc'].filter((search) => isSearchOffered(enterprise, search)), ['deep', 'ioc']);
  });
});
