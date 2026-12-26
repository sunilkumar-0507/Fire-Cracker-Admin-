import { useEffect, useState } from 'react';
import { adminApi, adminPasscode, demoLogin, DEMO_CREDENTIALS } from '@/lib/api';
import { Button, Field, Input } from '@/ui';
import { Lock } from '@/components/icons';

/**
 * The sign-in screen — DEMO build.
 *
 * The demo has one fixed login (`DEMO_CREDENTIALS` in lib/api.js). It is
 * printed on this screen, with a button that fills it in, because the admin
 * holds only sample data kept in the visitor's own browser. The signed-in state
 * lives in `sessionStorage` and dies with the tab.
 */
export const AdminGate = ({ children }) => {
  const [status, setStatus] = useState('checking');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // A login already in sessionStorage is checked again rather than trusted.
  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (!adminPasscode.get()) {
        if (!cancelled) setStatus('locked');
        return;
      }
      try {
        await adminApi.verify();
        if (!cancelled) setStatus('open');
      } catch {
        adminPasscode.clear();
        if (!cancelled) setStatus('locked');
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setStatus('submitting');
    setError('');
    adminPasscode.set(demoLogin(username, password));

    try {
      await adminApi.verify();
      setStatus('open');
    } catch (err) {
      adminPasscode.clear();
      setStatus('locked');
      setError(err.message);
    }
  };

  const fillDemo = () => {
    setUsername(DEMO_CREDENTIALS.username);
    setPassword(DEMO_CREDENTIALS.password);
    setError('');
  };

  if (status === 'open') return children;

  const busy = status === 'checking' || status === 'submitting';
  const inputClass = 'border-slate-600 bg-slate-900 text-white placeholder:text-slate-500';

  return (
    <div className="grid min-h-screen place-items-center bg-slate-900 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-2xl"
      >
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-500/15 text-teal-300">
          <Lock size={18} />
        </span>

        <h1 className="mt-4 text-lg font-semibold text-white">Demo Crackers admin</h1>
        <p className="mt-1 text-sm text-slate-400">
          Sign in to manage products, discounts and orders.
        </p>

        <div className="mt-5 grid gap-3">
          <Field label={<span className="text-slate-300">Username</span>}>
            <Input
              type="email"
              value={username}
              autoFocus
              autoComplete="username"
              disabled={busy}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              className={inputClass}
              placeholder="demo@democrackers.example"
            />
          </Field>
          <Field label={<span className="text-slate-300">Password</span>} error={error}>
            <Input
              type="password"
              value={password}
              autoComplete="current-password"
              disabled={busy}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              error={error}
              className={inputClass}
              placeholder="••••••••"
            />
          </Field>
        </div>

        <Button
          type="submit"
          variant="accent"
          className="mt-4 w-full"
          busy={busy}
          disabled={!username.trim() || !password}
        >
          Sign in
        </Button>

        <div className="mt-5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-100">
          <p className="font-semibold text-amber-300">Demo credentials</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-amber-200/70">Username</dt>
            <dd className="font-mono">{DEMO_CREDENTIALS.username}</dd>
            <dt className="text-amber-200/70">Password</dt>
            <dd className="font-mono">{DEMO_CREDENTIALS.password}</dd>
          </dl>
          <button
            type="button"
            onClick={fillDemo}
            className="mt-3 text-xs font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
          >
            Fill in the demo credentials
          </button>
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
          This is a demo with sample data only. Every change stays in this browser.
        </p>
      </form>
    </div>
  );
};

export default AdminGate;
