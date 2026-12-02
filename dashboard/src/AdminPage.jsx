// Admin page: password login (checked server-side; the password never
// exists in frontend code) + usage stats: users, attempts by platform,
// scams detected per day.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TryPanel from './TryPanel.jsx';
import AccuracyPanel from './AccuracyPanel.jsx';

const PLATFORM_LABEL = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  web: 'Web',
};

export default function AdminPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(() => sessionStorage.getItem('awas_admin_token'));
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? 'login failed');
      const { token: t } = await res.json();
      sessionStorage.setItem('awas_admin_token', t);
      setToken(t);
      setPassword('');
      await loadStats(t);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadStats(t) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/admin/stats', {
        headers: { Authorization: `Bearer ${t ?? token}` },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('awas_admin_token');
        setToken(null);
        throw new Error('Session expired — log in again');
      }
      if (!res.ok) throw new Error('stats failed');
      setStats(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    fetch('/admin/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    sessionStorage.removeItem('awas_admin_token');
    setToken(null);
    setStats(null);
    navigate('/');
  }

  // ---- Login screen ----
  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <form
          onSubmit={login}
          className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="text-3xl">🔐</span>
            <div>
              <h1 className="text-lg font-bold text-slate-800">AWAS Admin</h1>
              <p className="text-xs text-slate-500">Owner access only</p>
            </div>
          </div>

          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="admin-password">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            placeholder="Enter admin password"
            required
          />

          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-4 w-full rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Log in'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-3 w-full text-center text-xs text-slate-400 hover:text-slate-600"
          >
            ← Back to dashboard
          </button>
        </form>
      </div>
    );
  }

  // ---- Stats view ----
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-5">
          <span className="text-3xl">🔐</span>
          <div>
            <h1 className="text-xl font-bold text-slate-800">AWAS Admin</h1>
            <p className="text-sm text-slate-500">Usage &amp; detection statistics</p>
          </div>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={() => loadStats()}
              disabled={busy}
              className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300 disabled:opacity-50"
            >
              {busy ? 'Loading…' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-200"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {stats && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total checks</p>
                <p className="mt-1 text-2xl font-bold text-slate-700">{stats.totals.messages}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Scams caught</p>
                <p className="mt-1 text-2xl font-bold text-red-600">{stats.totals.scams}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Suspicious</p>
                <p className="mt-1 text-2xl font-bold text-yellow-600">{stats.totals.suspicious}</p>
              </div>
            </div>

            {/* 1. Users / phone numbers */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-700">Bot users (phone / chat ID)</h2>
              {stats.users.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No bot users yet.</p>
              ) : (
                <table className="mt-3 w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                      <th className="py-1.5">User</th>
                      <th className="py-1.5">Platform</th>
                      <th className="py-1.5 text-right">Checks</th>
                      <th className="py-1.5 text-right">Threats</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.users.map((u) => (
                      <tr key={`${u.sender}-${u.platform}`} className="border-b border-slate-100">
                        <td className="py-1.5 font-mono text-xs text-slate-700">{u.sender}</td>
                        <td className="py-1.5 text-slate-600">{PLATFORM_LABEL[u.platform] ?? u.platform}</td>
                        <td className="py-1.5 text-right font-semibold text-slate-700">{u.checks}</td>
                        <td className="py-1.5 text-right font-semibold text-red-600">{u.threats ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* 2. Attempts by channel */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-700">Checks by channel</h2>
              <div className="mt-3 flex flex-wrap gap-3">
                {stats.attempts.map((a) => (
                  <div key={a.platform} className="rounded-lg bg-slate-50 px-4 py-2">
                    <p className="text-xs font-medium text-slate-500">
                      {PLATFORM_LABEL[a.platform] ?? a.platform}
                    </p>
                    <p className="text-lg font-bold text-slate-700">{a.count}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Scams detected per day */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-700">Scam messages detected per day</h2>
              {stats.perDay.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No data yet.</p>
              ) : (
                <table className="mt-3 w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                      <th className="py-1.5">Day</th>
                      <th className="py-1.5 text-right">Messages checked</th>
                      <th className="py-1.5 text-right">Scams detected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.perDay.map((d) => (
                      <tr key={d.day} className="border-b border-slate-100">
                        <td className="py-1.5 text-slate-700">{d.day}</td>
                        <td className="py-1.5 text-right text-slate-600">{d.total}</td>
                        <td className="py-1.5 text-right font-semibold text-red-600">{d.scams ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Demo / technical panels (moved from family view) */}
            <TryPanel />
            <AccuracyPanel />
          </>
        )}
      </main>
    </div>
  );
}
