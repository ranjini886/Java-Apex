import React from "react";
import { CheckCircle, XCircle, AlertCircle, Clock, ExternalLink, RefreshCw, FlaskConical } from "lucide-react";

/**
 * PlaywrightTestSummary
 * 
 * Displays Playwright test results for a migrated project.
 * Props:
 *   status  — the status object returned by GET /api/playwright/{repo}/status
 *   onRun   — callback to trigger test run
 *   onViewReport — callback to open the HTML report
 *   loading — bool: true while tests are being kicked off
 */
export default function PlaywrightTestSummary({ status, onRun, onViewReport, loading }) {
  if (!status) return null;

  const {
    playwrightAvailable,
    testFilesCount,
    totalTests,
    passedTests,
    failedTests,
    skippedTests,
    executionTime,
    status: testStatus,
    htmlReportUrl,
    errorMessage,
  } = status;

  // ── Not available ───────────────────────────────────────────────────
  if (!playwrightAvailable) {
    return (
      <div className="p-5 rounded-2xl bg-slate-100/50 dark:bg-dark-900/40 border border-slate-200/30 dark:border-dark-800/40 flex items-start gap-3">
        <FlaskConical size={18} className="text-slate-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">Playwright Tests Not Found</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
            {errorMessage || "No Playwright configuration or test files detected in this project."}
          </p>
        </div>
      </div>
    );
  }

  // ── Running / loading ───────────────────────────────────────────────
  const isRunning = testStatus === "RUNNING" || loading;
  if (isRunning) {
    return (
      <div className="p-5 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 flex items-center gap-3 animate-pulse">
        <RefreshCw size={18} className="text-indigo-500 animate-spin shrink-0" />
        <div>
          <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Running Playwright Tests…</p>
          <p className="text-xs text-slate-400 mt-0.5">Installing deps, launching browser, executing test suites…</p>
        </div>
      </div>
    );
  }

  // ── Not yet run ──────────────────────────────────────────────────────
  if (testStatus === "NOT_RUN") {
    return (
      <div className="p-5 rounded-2xl border border-violet-500/20 bg-violet-500/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FlaskConical size={18} className="text-violet-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-violet-700 dark:text-violet-400">
                Playwright Tests Available
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {testFilesCount} test file{testFilesCount !== 1 ? "s" : ""} detected. Click to run.
              </p>
            </div>
          </div>
          <button
            onClick={onRun}
            className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl shadow transition-all"
          >
            <FlaskConical size={12} />
            Run Tests
          </button>
        </div>
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────
  if (testStatus === "ERROR") {
    return (
      <div className="p-5 rounded-2xl border border-rose-500/20 bg-rose-500/5">
        <div className="flex items-start gap-3 mb-3">
          <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">Test Run Failed</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed whitespace-pre-wrap max-h-24 overflow-auto">
              {errorMessage}
            </p>
          </div>
        </div>
        <button
          onClick={onRun}
          className="text-xs text-rose-500 hover:text-rose-400 font-semibold underline underline-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }

  // ── Results: PASSED / FAILED / NO_TESTS ─────────────────────────────
  const isPassed = testStatus === "PASSED";
  const isNoTests = testStatus === "NO_TESTS";

  const statusConfig = isPassed
    ? { label: "PASSED", border: "border-emerald-500/30", bg: "bg-emerald-500/5", text: "text-emerald-600 dark:text-emerald-400", icon: <CheckCircle size={20} className="text-emerald-500" /> }
    : isNoTests
    ? { label: "NO TESTS", border: "border-slate-400/30", bg: "bg-slate-100/40 dark:bg-dark-900/30", text: "text-slate-500", icon: <AlertCircle size={20} className="text-slate-400" /> }
    : { label: "FAILED", border: "border-rose-500/30", bg: "bg-rose-500/5", text: "text-rose-600 dark:text-rose-400", icon: <XCircle size={20} className="text-rose-500" /> };

  return (
    <div className={`p-5 rounded-2xl border ${statusConfig.border} ${statusConfig.bg}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FlaskConical size={16} className="text-violet-500" />
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Playwright Test Summary</h4>
        </div>
        <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${statusConfig.border} ${statusConfig.text}`}>
          {statusConfig.icon}
          {statusConfig.label}
        </span>
      </div>

      {/* Stats grid */}
      {!isNoTests && (
        <div className="grid grid-cols-4 gap-2 mb-4">
          <StatPill label="Total" value={totalTests} color="text-slate-700 dark:text-slate-300" bg="bg-slate-100 dark:bg-dark-800" />
          <StatPill label="Passed" value={passedTests} color="text-emerald-700 dark:text-emerald-400" bg="bg-emerald-500/10" />
          <StatPill label="Failed" value={failedTests} color="text-rose-700 dark:text-rose-400" bg="bg-rose-500/10" />
          <StatPill label="Skipped" value={skippedTests} color="text-amber-700 dark:text-amber-400" bg="bg-amber-500/10" />
        </div>
      )}

      {isNoTests && (
        <p className="text-xs text-slate-400 mb-4">No test cases were discovered during the run.</p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Clock size={12} />
          <span>{executionTime || "—"}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onRun}
            className="text-xs text-violet-500 hover:text-violet-400 font-semibold underline underline-offset-2"
          >
            Re-run
          </button>
          {htmlReportUrl && (
            <button
              onClick={onViewReport}
              className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow transition-all"
            >
              <ExternalLink size={11} /> View HTML Report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatPill({ label, value, color, bg }) {
  return (
    <div className={`rounded-xl p-2.5 text-center ${bg}`}>
      <div className={`text-lg font-extrabold leading-none ${color}`}>{value}</div>
      <div className="text-[10px] font-semibold text-slate-400 mt-1">{label}</div>
    </div>
  );
}
