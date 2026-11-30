import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  vus: 10,
  duration: '15s',
  thresholds: {
    http_req_duration: ['p(95)<250'],
    http_req_failed: ['rate<0.01'],
  },
};

export function setup() {
  const csrfRes = http.get(`${BASE}/api/auth/csrf`);
  const csrf = csrfRes.json();
  const loginRes = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ username: 'Merlin', password: 'merlina1234' }),
    {
      headers: {
        'Content-Type': 'application/json',
        [csrf.headerName]: csrf.token,
      },
    }
  );
  check(loginRes, { 'setup login 200': (r) => r.status === 200 });
  const jar = http.cookieJar();
  const cookies = jar.cookiesForURL(BASE);
  const jsession = cookies.JSESSIONID ? cookies.JSESSIONID[0] : '';
  return { jsession };
}

export default function (data) {
  const params = {
    cookies: data.jsession ? { JSESSIONID: data.jsession } : {},
  };

  const health = http.get(`${BASE}/api/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const dashboard = http.get(`${BASE}/api/dashboard/summary`, params);
  check(dashboard, { 'dashboard 200': (r) => r.status === 200 });

  const patients = http.get(`${BASE}/api/patients`, params);
  check(patients, { 'patients 200': (r) => r.status === 200 });

  const appointments = http.get(`${BASE}/api/appointments`, params);
  check(appointments, { 'appointments 200': (r) => r.status === 200 });

  const plans = http.get(`${BASE}/api/treatment-plans`, params);
  check(plans, { 'treatment-plans 200': (r) => r.status === 200 });

  sleep(0.5);
}
