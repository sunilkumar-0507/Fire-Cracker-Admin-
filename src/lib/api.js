/**
 * The admin's data client — DEMO build.
 *
 * This copy of the admin talks to no server. Every call is answered in the
 * browser by `src/demo/backend.js`, which keeps the shop's data in
 * localStorage. `adminApi` keeps exactly the shape the live REST client had,
 * so no screen had to change.
 *
 * The demo has one fixed login, `DEMO_CREDENTIALS`, shown on the sign-in screen.
 */
import { backend, DemoError } from '@/demo/backend';

/** True in this build: there is no live API behind the admin. */
export const DEMO = true;

const PASSCODE_KEY = 'demo.admin.passcode';

export { DemoError as ApiError };

/**
 * The demo's one login. Shown on the sign-in screen on purpose: this is sample
 * data in the visitor's own browser, so there is nothing for it to protect.
 */
export const DEMO_CREDENTIALS = { username: 'demo@democrackers.example', password: 'Demo@123' };

/** What the gate stores for a signed-in tab. */
const credentialKey = (username, password) => `${String(username).trim().toLowerCase()}:${password}`;
export const demoLogin = (username, password) => credentialKey(username, password);

/* -------------------------------------------------------------------------- */
/* The passcode                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Kept in `sessionStorage`, so it dies with the tab rather than lingering on a
 * shared machine. This is a shared passcode on a local network, not a session
 * token — see the note on AdminOnlyAttribute in the API.
 */
export const adminPasscode = {
  get: () => {
    try {
      return sessionStorage.getItem(PASSCODE_KEY) ?? '';
    } catch {
      return '';
    }
  },
  set: (value) => {
    try {
      sessionStorage.setItem(PASSCODE_KEY, value);
    } catch {
      /* Private mode, or storage disabled — the passcode just won't persist. */
    }
  },
  clear: () => {
    try {
      sessionStorage.removeItem(PASSCODE_KEY);
    } catch {
      /* As above. */
    }
  },
};

/* -------------------------------------------------------------------------- */
/* Demo transport                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Runs a backend handler as if it were a network call: asynchronously, after a
 * short pause so loading states show, with a copy of the result so a screen
 * holding it cannot edit the "database" by accident.
 */
const call = (fn, ...args) =>
  new Promise((resolve, reject) => {
    setTimeout(async () => {
      try {
        const result = await fn(...args);
        resolve(result == null ? null : JSON.parse(JSON.stringify(result)));
      } catch (error) {
        reject(error);
      }
    }, 120);
  });

/** Wraps every function in a (nested) handler table with `call`. */
const wrap = (table) =>
  Object.fromEntries(
    Object.entries(table).map(([key, value]) => [
      key,
      typeof value === 'function'
        ? (...args) => call(value, ...args.filter((a) => !(a instanceof AbortSignal)))
        : wrap(value),
    ]),
  );

const demo = wrap(backend);

export const adminApi = {
  ...demo,
  /** Only the demo credentials open the admin. */
  verify: () =>
    adminPasscode.get() === credentialKey(DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password)
      ? demo.verify()
      : Promise.reject(new DemoError('That username or password is not correct.', 401)),
  analytics: (days = 30) => demo.analytics(days),
};

export default adminApi;
