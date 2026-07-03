import React, { useState } from 'react';
import { Globe, FlaskConical, RefreshCw, ShieldAlert, Server, ExternalLink, Search, Copy, Check, Cpu } from 'lucide-react';
import PlaywrightTestSummary from '../PlaywrightTestSummary';
import { runPlaywrightTests, getPlaywrightStatus, getPlaywrightReportUrl } from '../../api';

export default function LiveApplicationReview({
  liveAppTab,
  setLiveAppTab,
  runnerStatus,
  runnerPreviewUrl,
  handleRefreshPreview,
  iframeKey,
  repoName,
  playwrightResult,
  setPlaywrightResult,
  playwrightLoading,
  setPlaywrightLoading,
  runnerErrorReason,
  runnerPort,
  runnerNoUiMessage,
  runnerSwaggerUrl,
  runnerEndpoints,
  copyToClipboard,
  copiedPath,
  previewBaseUrl,
  previewSrc
}) {
  const [endpointSearch, setEndpointSearch] = useState('');
  const [isSelfTestStarting, setIsSelfTestStarting] = useState(false);

  return (
    <div className="flex flex-col h-full border border-slate-200/40 dark:border-dark-900/40 rounded-2xl overflow-hidden bg-white dark:bg-dark-950">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 pt-2 bg-indigo-600 text-white text-xs font-bold shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setLiveAppTab('preview')}
            className={`flex items-center gap-1.5 pb-2 pt-1 border-b-2 transition-colors ${liveAppTab === 'preview' ? 'border-white text-white' : 'border-transparent text-indigo-300 hover:text-white'}`}
          >
            <Globe size={14} /> Live Application Preview
          </button>
          <button
            onClick={() => setLiveAppTab('testing')}
            className={`flex items-center gap-1.5 pb-2 pt-1 border-b-2 transition-colors ${liveAppTab === 'testing' ? 'border-white text-white' : 'border-transparent text-indigo-300 hover:text-white'}`}
          >
            <FlaskConical size={14} /> Quality & Testing
          </button>
        </div>
        {liveAppTab === 'preview' && (runnerStatus === 'RUNNING' || runnerStatus === 'STARTING') && (
          <button onClick={handleRefreshPreview} className="pb-2 pt-1 hover:text-indigo-200 transition-colors flex items-center gap-1">
            <RefreshCw size={12} /> Refresh
          </button>
        )}
      </div>
      
      <div className="flex-grow relative bg-slate-50 dark:bg-dark-900 overflow-hidden flex flex-col">
        {liveAppTab === 'testing' ? (
          <div className="p-6 h-full overflow-y-auto bg-slate-50 dark:bg-dark-900 flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FlaskConical className="text-violet-500" size={18} />
                Playwright Functional Testing
              </h3>
              <p className="text-xs text-slate-500 mb-2">Automated E2E testing for the migrated application's UI.</p>
              <PlaywrightTestSummary
                status={playwrightResult}
                loading={playwrightLoading}
                onRun={async () => {
                  setPlaywrightLoading(true);
                  try {
                    const res = await runPlaywrightTests(repoName);
                    setPlaywrightResult(res);
                    if (res.status === 'RUNNING') {
                      const poll = setInterval(async () => {
                        try {
                          const polled = await getPlaywrightStatus(repoName);
                          setPlaywrightResult(polled);
                          if (polled.status !== 'RUNNING') { clearInterval(poll); setPlaywrightLoading(false); }
                        } catch (_) { clearInterval(poll); setPlaywrightLoading(false); }
                      }, 3000);
                    } else { setPlaywrightLoading(false); }
                  } catch (_) { setPlaywrightLoading(false); }
                }}
                onViewReport={() => {
                  window.open(getPlaywrightReportUrl(repoName), '_blank');
                }}
              />
            </div>

            <div className="w-full h-px bg-slate-200 dark:bg-dark-800 my-2"></div>

            <div className="p-5 rounded-2xl border border-violet-500/20 bg-violet-50/50 dark:bg-violet-900/20 flex flex-col gap-4">
              <div>
                <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FlaskConical className="text-violet-500" size={18} />
                  Migration Assistant Self-Test
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Run internal UI tests (Headed mode) to verify the assistant's own components.</p>
              </div>
              <button
                disabled={isSelfTestStarting}
                onClick={async () => {
                  if (isSelfTestStarting) return;
                  setIsSelfTestStarting(true);
                  try {
                    await fetch(`http://localhost:8000/api/system/run-ui-tests/${repoName}`, { method: 'POST' });
                  } catch (e) {
                    console.error("Failed to trigger tests", e);
                  }
                  // Keep it showing "Starting..." for a few seconds so user knows it worked
                  setTimeout(() => setIsSelfTestStarting(false), 3000);
                }}
                className={`flex w-fit items-center justify-center gap-2 px-5 py-2.5 ${isSelfTestStarting ? 'bg-violet-400 cursor-not-allowed' : 'bg-violet-600 hover:bg-violet-700'} text-white font-semibold rounded-xl text-xs transition-all shadow-md`}
              >
                <FlaskConical size={16} className={isSelfTestStarting ? "animate-pulse" : ""} />
                {isSelfTestStarting ? "Starting Tests..." : "Run Self-Tests"}
              </button>
            </div>
          </div>
        ) : runnerStatus === 'FAILED' ? (
          <div className="p-6 h-full overflow-auto">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-sm leading-relaxed flex flex-col gap-3">
              <div className="flex items-center gap-2 font-bold text-base">
                <ShieldAlert size={20} className="flex-shrink-0" /> Startup Failed
              </div>
              <p>{runnerErrorReason}</p>
              <div className="mt-4 pt-4 border-t border-rose-500/20">
                <p className="font-semibold mb-2">Troubleshooting Steps:</p>
                <ul className="list-disc pl-4 space-y-2 text-rose-600/80 dark:text-rose-400/80">
                  <li>Check Database: Is the database running and credentials in `application.properties`/`application.yml` matching?</li>
                  <li>Environment Variables: Ensure any required `.env` entries are defined.</li>
                  <li>Port Conflicts: Ensure port {runnerPort || '8080'} is not occupied by another app.</li>
                  <li>View the Log Console on the left for detailed stack traces.</li>
                </ul>
              </div>
            </div>
          </div>
        ) : runnerStatus === 'RUNNING_JAVA' ? (
          <div className="p-6 h-full overflow-auto">
            <div className="p-5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <Server size={22} className="text-indigo-500" />
                <div>
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">REST API Running — No Browser UI</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    This project does not have a web interface. It is a backend REST API application.
                  </p>
                </div>
              </div>
              {runnerNoUiMessage && (
                <p className="text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-500/5 rounded-lg px-3 py-2 leading-relaxed">
                  {runnerNoUiMessage}
                </p>
              )}
            </div>

            {runnerSwaggerUrl && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-1">Swagger / OpenAPI UI Detected</p>
                  <p className="font-mono text-xs text-emerald-600 dark:text-emerald-300">{runnerSwaggerUrl}</p>
                </div>
                <a
                  href={runnerSwaggerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs transition-all shadow-sm"
                >
                  <ExternalLink size={12} /> Open
                </a>
              </div>
            )}

            {runnerEndpoints && runnerEndpoints.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Detected API Endpoints ({runnerEndpoints.length})</p>
                  <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter routes..."
                      value={endpointSearch}
                      onChange={(e) => setEndpointSearch(e.target.value)}
                      className="text-xs pl-7 pr-3 py-1.5 bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="overflow-auto max-h-64 border border-slate-100 dark:border-dark-900 rounded-xl bg-slate-50/50 dark:bg-dark-950/20">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200/50 dark:border-dark-900/50 bg-slate-100/40 dark:bg-dark-900/40 font-bold text-slate-500 sticky top-0">
                        <th className="p-3 w-20">Method</th>
                        <th className="p-3">Route</th>
                        <th className="p-3 w-24 text-center">Copy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runnerEndpoints
                        .filter(ep => ep.path.toLowerCase().includes(endpointSearch.toLowerCase()))
                        .map((ep, idx) => (
                          <tr key={idx} className="border-b border-slate-100 dark:border-dark-900/30 hover:bg-slate-100/20 dark:hover:bg-dark-900/20">
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                ep.method === 'GET' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                                ep.method === 'POST' ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' :
                                ep.method === 'PUT' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                                ep.method === 'DELETE' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                                'bg-slate-500/10 text-slate-600 dark:text-slate-400'
                              }`}>{ep.method}</span>
                            </td>
                            <td className="p-3 font-mono font-bold text-slate-700 dark:text-slate-300">{ep.path}</td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => copyToClipboard(`http://localhost:${runnerPort}${ep.path}`)}
                                className="text-slate-400 hover:text-indigo-500 p-1 bg-slate-100 dark:bg-dark-900 rounded border border-slate-200/50 dark:border-dark-800 transition-colors"
                              >
                                {copiedPath === `http://localhost:${runnerPort}${ep.path}` ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : runnerStatus === 'STARTING' ? (
          <div className="flex items-center justify-center h-full flex-col text-slate-400 gap-4">
            <RefreshCw size={32} className="animate-spin text-indigo-500 opacity-50" />
            <p className="font-semibold">Building and starting application...</p>
          </div>
        ) : runnerStatus === 'IDLE' || runnerStatus === 'STOPPED' ? (
          <div className="flex items-center justify-center h-full text-slate-400 font-semibold">
            Click Run Project to start the preview
          </div>
        ) : runnerEndpoints && runnerEndpoints.length > 0 && !runnerPreviewUrl ? (
          <div className="flex-grow p-4 overflow-hidden flex flex-col">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 shrink-0">
              <div className="text-left">
                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 mb-1 flex items-center gap-2">
                  <Cpu size={16} className="text-brand-500" /> API Endpoints Ready
                </h4>
                <p className="text-xs text-slate-400">
                  Swagger documentation is available at: {' '}
                  <a
                    href={`${previewBaseUrl}/swagger-ui/index.html`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-indigo-500 hover:underline font-bold"
                  >
                    {previewBaseUrl}/swagger-ui/index.html
                  </a>
                </p>
              </div>

              <div className="relative max-w-xs w-full">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search routes..."
                  value={endpointSearch}
                  onChange={(e) => setEndpointSearch(e.target.value)}
                  className="w-full text-xs pl-9 pr-4 py-2 bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium text-slate-700 dark:text-slate-300"
                />
              </div>
            </div>

            <div className="overflow-auto flex-grow border border-slate-100 dark:border-dark-900 rounded-xl bg-slate-50/50 dark:bg-dark-950/20 scrollbar-thin">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/50 dark:border-dark-900/50 bg-slate-100/40 dark:bg-dark-900/40 font-bold text-slate-500 sticky top-0 backdrop-blur-md">
                    <th className="p-3 w-24">Method</th>
                    <th className="p-3">Route Endpoint</th>
                    <th className="p-3 w-40">Controller Class</th>
                    <th className="p-3 w-20 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {runnerEndpoints
                    .filter(ep => ep.path.toLowerCase().includes(endpointSearch.toLowerCase()))
                    .map((ep, idx) => (
                      <tr key={idx} className="border-b border-slate-100 dark:border-dark-900/30 hover:bg-slate-100/20 dark:hover:bg-dark-900/20 transition-colors">
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            ep.method === 'GET' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                            ep.method === 'POST' ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' :
                            ep.method === 'PUT' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                            ep.method === 'DELETE' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                            'bg-slate-500/10 text-slate-600 dark:text-slate-400'
                          }`}>
                            {ep.method}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {ep.path}
                        </td>
                        <td className="p-3 font-mono text-slate-400 truncate max-w-[150px]">
                          {ep.file}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => copyToClipboard(`${previewBaseUrl}${ep.path}`)}
                            className="text-slate-400 hover:text-indigo-500 p-1 bg-slate-100 dark:bg-dark-900 rounded border border-slate-200/50 dark:border-dark-800 transition-colors"
                            title="Copy absolute URL"
                          >
                            {copiedPath === `${previewBaseUrl}${ep.path}` ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : previewSrc ? (
          <iframe
            key={iframeKey}
            src={previewSrc}
            title="Live App Preview"
            className="w-full h-full border-0 bg-white"
            sandbox="allow-same-origin allow-scripts allow-forms"
          />
        ) : null}

      </div>
    </div>
  );
}
