// Accuracy panel: runs the 23-message test suite against the live brain
// (mock or ILMU) and shows per-category results — judge-facing evidence.

import { useState } from 'react';

export default function AccuracyPanel() {
  const [report, setReport] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/test-report');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setReport(await res.json());
    } catch (err) {
      setError(`Test run failed (${err.message})`);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold text-slate-700">Detection accuracy</h2>
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="ml-auto rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {running ? 'Running…' : 'Run 23-message test'}
        </button>
      </div>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {!report && !running && !error && (
        <p className="mt-2 text-sm text-slate-500">
          Runs the built-in test suite (13 scam types, 8 genuine, 2 borderline)
          against the current AI brain and shows every verdict.
        </p>
      )}

      {report && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-slate-700">
              {report.passed}/{report.total} passed
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                report.ai === 'mock'
                  ? 'bg-yellow-100 text-yellow-800'
                  : 'bg-blue-100 text-blue-800'
              }`}
            >
              AI: {report.ai}
            </span>
            {report.failed === 0 ? (
              <span className="text-xs font-medium text-green-600">All scams caught, all genuine passed</span>
            ) : (
              <span className="text-xs font-medium text-red-600">{report.failed} failing</span>
            )}
          </div>

          <div className="mt-3 grid gap-1 sm:grid-cols-2">
            {report.results.map((r) => (
              <div
                key={r.category}
                className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <span>{r.ok ? '✅' : '❌'}</span>
                <span className="font-medium text-slate-700">{r.category}</span>
                <span className="ml-auto text-slate-500">
                  {r.expect} → <span className="font-semibold">{r.got}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
