// Access tokens stay in memory. Only the user profile reaches the legacy store.
export function createDashboardSession(refresh, getUserId) {
  let auth;
  let pending;
  let flow;
  let generation = 0;
  const login =
    /^\/api\/(user\/(login(\/2fa)?|passkey\/login\/finish)|oauth\/[^/]+)$/;
  const logout = '/api/user/auth/logout';

  function accept(bundle) {
    if (
      !bundle?.user?.id ||
      !bundle.access_token ||
      !bundle.session?.sid ||
      !(bundle.access_expires_at > Date.now() / 1000)
    ) {
      throw new Error('Invalid login response');
    }
    auth = {
      id: bundle.user.id,
      token: bundle.access_token,
      sid: bundle.session.sid,
      expires: bundle.access_expires_at,
    };
    flow = undefined;
    return bundle.user;
  }

  async function request(config) {
    const path = config.url.split('?')[0];
    if (!path.startsWith('/api/') || config.headers.Authorization)
      return config;
    if (login.test(path)) {
      if (path === '/api/user/login/2fa') config.data.flow_token = flow;
      return config;
    }
    if (path === logout) {
      generation++;
      flow = undefined;
      if (auth) {
        config.headers['X-Auth-Session'] = auth.sid;
        config.headers.Authorization = 'Bearer ' + auth.token;
      }
      auth = undefined;
      return config;
    }
    if (
      [
        '/api/status',
        '/api/setup',
        '/api/verification',
        '/api/user/register',
      ].includes(path)
    )
      return config;
    const id = Number(getUserId());
    if (!(id > 0)) return config;
    const epoch = generation;
    if (!auth || auth.expires <= Date.now() / 1000 + 20) {
      if (!pending) {
        pending = refresh(auth?.sid)
          .then((bundle) => {
            if (
              epoch !== generation ||
              bundle?.user?.id !== id ||
              (auth && bundle.session?.sid !== auth.sid)
            )
              throw new Error('Session changed');
            accept(bundle);
          })
          .finally(() => {
            pending = undefined;
          });
      }
      await pending;
    }
    if (epoch !== generation || auth?.id !== id)
      throw new Error('Session changed');
    config.headers.Authorization = 'Bearer ' + auth.token;
    return config;
  }

  function response(res) {
    const data = res.data?.data;
    if (!res.data?.success || !login.test(res.config.url.split('?')[0]))
      return res;
    if (data?.require_verification) {
      flow = data.flow_token;
      res.data.data = { require_2fa: true };
    } else if (data?.access_token) {
      generation++;
      res.data.data = accept(data);
    }
    return res;
  }
  return { request, response };
}
