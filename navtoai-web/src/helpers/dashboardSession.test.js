import { test, expect } from 'bun:test';
import { createDashboardSession } from './dashboardSession';

const bundle = {
  user: { id: 7 },
  session: { sid: 'sid' },
  access_token: 'example',
  access_expires_at: 4102444800,
};
const req = (url = '/api/user/self') => ({ url, headers: {}, data: {} });
const login = (data) => ({
  config: req('/api/user/login?turnstile='),
  data: { success: true, data },
});

test('login keeps tokens out of the stored profile and authenticates dashboard requests', async () => {
  const client = createDashboardSession(null, () => 7);
  expect(client.response(login(bundle)).data.data).toEqual({ id: 7 });
  expect((await client.request(req())).headers.Authorization).toBe(
    'Bearer example',
  );
  expect(
    (await client.request(req('https://other.invalid/api/x'))).headers
      .Authorization,
  ).toBeUndefined();
  expect(
    (await client.request(req('/api/user/auth/logout'))).headers[
      'X-Auth-Session'
    ],
  ).toBe('sid');
});
test('anonymous visitors do not refresh and login challenges keep the flow token in memory', async () => {
  const client = createDashboardSession(null, () => -1);
  expect((await client.request(req())).headers).toEqual({});
  expect(
    client.response(login({ require_verification: true, flow_token: 'step' }))
      .data.data,
  ).toEqual({ require_2fa: true });
  expect(
    (await client.request(req('/api/user/login/2fa'))).data.flow_token,
  ).toBe('step');
});
test('concurrent reload requests share refresh and reject account changes', async () => {
  let calls = 0;
  const client = createDashboardSession(
    async () => {
      calls++;
      return bundle;
    },
    () => 7,
  );
  await Promise.all([client.request(req()), client.request(req())]);
  expect(calls).toBe(1);
  const other = createDashboardSession(
    async () => bundle,
    () => 9,
  );
  await expect(other.request(req())).rejects.toThrow('Session changed');
});
