import React, { useState, useEffect } from 'react';
import { RefreshCw, Play, FileText, CheckCircle, ShieldAlert, Cpu, Download, Clock, Trash2, Server, Terminal, ExternalLink, Copy, Search, StopCircle, Globe, Check, BookOpen, ArrowRight, FlaskConical } from 'lucide-react';
import { migrateRepository, getMigrationReportUrl, getMigrationStatus, startProject, stopProject, getProjectStatus, runPlaywrightTests, getPlaywrightStatus, getPlaywrightReportUrl } from '../api';
import PlaywrightTestSummary from '../components/PlaywrightTestSummary';
import Prism from 'prismjs';

const parseGitDiff = (diffStr) => {
  if (!diffStr) return [];
  const lines = diffStr.split('\n');
  const files = [];
  let currentFile = null;
  let oldLineNum = 0;
  let newLineNum = 0;

  lines.forEach(line => {
    if (line.startsWith('diff --git')) {
      if (currentFile) files.push(currentFile);
      currentFile = { name: line.split(' b/')[1] || line, lines: [] };
    } else if (line.startsWith('@@ ')) {
      const match = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        oldLineNum = parseInt(match[1], 10);
        newLineNum = parseInt(match[2], 10);
        currentFile.lines.push({ type: 'chunk', content: line });
      }
    } else if (currentFile) {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        currentFile.lines.push({ type: 'add', content: line, newNum: newLineNum++ });
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        currentFile.lines.push({ type: 'remove', content: line, oldNum: oldLineNum++ });
      } else if (!line.startsWith('---') && !line.startsWith('+++') && !line.startsWith('index ')) {
        currentFile.lines.push({ type: 'context', content: line, oldNum: oldLineNum++, newNum: newLineNum++ });
      }
    }
  });
  if (currentFile) files.push(currentFile);
  return files;
};

export default function MigrationCenter({ 
  setActiveTab, 
  analysisResult,
  repoUrl,
  setRepoUrl,
  targetVersion,
  setTargetVersion,
  loading,
  setLoading,
  result,
  setResult,
  error,
  setError,
  statusText,
  setStatusText,
  history,
  setHistory,
  elapsedTime,
  timeTaken,
  setTimeTaken
}) {
  const repoName = repoUrl ? repoUrl.split('/').pop().replace('.git', '') : '';

  const [runnerStatus, setRunnerStatus] = useState('IDLE');
  const [runnerPort, setRunnerPort] = useState(null);
  const [runnerType, setRunnerType] = useState(null);
  const [runnerPreviewUrl, setRunnerPreviewUrl] = useState(null);
  const [runnerEndpoints, setRunnerEndpoints] = useState([]);
  const [runnerErrorReason, setRunnerErrorReason] = useState(null);
  const [runnerNoUiMessage, setRunnerNoUiMessage] = useState(null);
  const [runnerSwaggerUrl, setRunnerSwaggerUrl] = useState(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [runnerLogs, setRunnerLogs] = useState('');
  const [runnerLoading, setRunnerLoading] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState('logs');
  const [copiedPath, setCopiedPath] = useState(null);
  const [endpointSearch, setEndpointSearch] = useState('');

  // Playwright testing state
  const [playwrightResult, setPlaywrightResult] = useState(null);
  const [playwrightLoading, setPlaywrightLoading] = useState(false);


  const getPreviewSrc = (previewUrl) => {
    if (!previewUrl) return null;

    try {
      const parsed = new URL(previewUrl, window.location.origin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return parsed.pathname + parsed.search + parsed.hash;
      }
    } catch (e) {
      if (previewUrl.startsWith('/')) {
        return previewUrl;
      }
    }

    return previewUrl;
  };

  const previewSrc = getPreviewSrc(runnerPreviewUrl);
  const previewBaseUrl = previewSrc || (runnerPort ? `http://localhost:${runnerPort}` : '');

  const setupLogsWebSocket = () => {
    if (!repoName) return;
    const wsUrl = `ws://localhost:8000/api/ws/run/logs/${repoName}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onmessage = (event) => {
      setRunnerLogs(prev => prev + event.data);
      const consoleElem = document.getElementById('runner-console');
      if (consoleElem) {
        consoleElem.scrollTop = consoleElem.scrollHeight;
      }
    };
    
    ws.onerror = (err) => {
      console.error("Runner WebSocket error:", err);
    };
    
    return ws;
  };

  const startRunnerPolling = () => {
    if (!repoName) return;
    
    const interval = setInterval(async () => {
      try {
        const data = await getProjectStatus(repoName);
        setRunnerStatus(data.status);
        setRunnerPort(data.port);
        setRunnerType(data.projectType);
        setRunnerPreviewUrl(data.previewUrl);
        setRunnerEndpoints(data.endpoints || []);
        setRunnerErrorReason(data.errorReason);
        setRunnerNoUiMessage(data.noUiMessage || null);
        setRunnerSwaggerUrl(data.swaggerUrl || null);
        
        if (data.status === 'RUNNING') {
          setActivePreviewTab('preview');
        }
        if (data.status === 'RUNNING_API') {
          setActivePreviewTab('preview');
        }
        
        if (data.status !== 'STARTING') {
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Error polling project runner:", err);
        clearInterval(interval);
      }
    }, 2000);
    
    return () => clearInterval(interval);
  };

  useEffect(() => {
    let cleanupPoll = () => {};
    if (repoName && result && result.buildStatus === 'Build Success') {
      const checkInitialStatus = async () => {
        try {
          const data = await getProjectStatus(repoName);
          setRunnerStatus(data.status);
          setRunnerPort(data.port);
          setRunnerType(data.projectType);
          setRunnerPreviewUrl(data.previewUrl);
          setRunnerEndpoints(data.endpoints || []);
          setRunnerErrorReason(data.errorReason);
          setRunnerNoUiMessage(data.noUiMessage || null);
          setRunnerSwaggerUrl(data.swaggerUrl || null);
          
          if (data.status === 'STARTING') {
            setupLogsWebSocket();
            cleanupPoll = startRunnerPolling();
          } else if (data.status === 'RUNNING' || data.status === 'RUNNING_API') {
            setupLogsWebSocket();
            setActivePreviewTab('preview');
          }
        } catch (err) {
          console.error(err);
        }
      };
      checkInitialStatus();
    }
    return () => cleanupPoll();
  }, [repoName, result]);

  // Fetch Playwright status on load if result exists
  useEffect(() => {
    if (repoName && result) {
      const fetchPwStatus = async () => {
        try {
          const pwStatus = await getPlaywrightStatus(repoName);
          setPlaywrightResult(pwStatus);
          
          if (pwStatus.status === 'RUNNING') {
            setPlaywrightLoading(true);
            const pollPw = setInterval(async () => {
              try {
                const polled = await getPlaywrightStatus(repoName);
                setPlaywrightResult(polled);
                if (polled.status !== 'RUNNING') {
                  clearInterval(pollPw);
                  setPlaywrightLoading(false);
                }
              } catch (_) { clearInterval(pollPw); setPlaywrightLoading(false); }
            }, 3000);
          }
        } catch (err) {
          console.error("Error fetching Playwright status:", err);
        }
      };
      fetchPwStatus();
    }
  }, [repoName, result]);


  const handleStartProject = async () => {
    if (!repoName) return;
    setRunnerLoading(true);
    setRunnerLogs('Starting application...\n');
    setRunnerErrorReason(null);
    setActivePreviewTab('logs');
    try {
      const data = await startProject(repoName);
      setRunnerStatus(data.status);
      setRunnerPort(data.port);
      setRunnerType(data.projectType);
      setupLogsWebSocket();
      startRunnerPolling();
    } catch (err) {
      console.error(err);
      setRunnerStatus('FAILED');
      setRunnerErrorReason(err.message || 'Failed to start the application server.');
    } finally {
      setRunnerLoading(false);
    }
  };

  const handleStopProject = async () => {
    if (!repoName) return;
    setRunnerLoading(true);
    try {
      await stopProject(repoName);
      setRunnerStatus('STOPPED');
      setRunnerPreviewUrl(null);
      setRunnerEndpoints([]);
    } catch (err) {
      console.error(err);
    } finally {
      setRunnerLoading(false);
    }
  };

  const handleRestartProject = async () => {
    if (!repoName) return;
    setRunnerLoading(true);
    setRunnerLogs('Restarting application...\n');
    setRunnerErrorReason(null);
    setIframeKey(prev => prev + 1);
    try {
      await stopProject(repoName);
      const data = await startProject(repoName);
      setRunnerStatus(data.status);
      setRunnerPort(data.port);
      setRunnerType(data.projectType);
      setupLogsWebSocket();
      startRunnerPolling();
    } catch (err) {
      setRunnerErrorReason(err.response?.data?.detail || err.message || 'Unknown error');
      setRunnerStatus('FAILED');
    } finally {
      setRunnerLoading(false);
    }
  };

  const handleRefreshPreview = () => {
    setIframeKey(prev => prev + 1);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedPath(text);
    setTimeout(() => setCopiedPath(null), 2000);
  };

  const handleMigrate = async (e) => {
    e.preventDefault();
    if (!repoUrl) {
      setError("Please perform Repository Analysis first to load a repository.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setTimeTaken(null);
    setStatusText('Queuing migration task...');

    const startTime = Date.now();

    try {
      const taskData = await migrateRepository(repoUrl, targetVersion);
      const taskId = taskData.task_id;

      setStatusText('Migration task is running in the background...');

      const pollStatus = async () => {
        try {
          const statusData = await getMigrationStatus(taskId);
          
          if (statusData.status === 'SUCCESS') {
            const data = statusData.result;
            const endTime = Date.now();
            const duration = ((endTime - startTime) / 1000).toFixed(1);

            if (data.errorMessage) {
              setError(data.errorMessage);
            } else {
              setResult(data);
              setTimeTaken(duration);
              localStorage.setItem('last_migration_time', JSON.stringify(duration));
              localStorage.setItem('last_migration', JSON.stringify(data));

              // Auto-detect and run Playwright tests for the migrated project
              setPlaywrightResult(null);
              const repoNameForPw = repoUrl.split('/').pop().replace('.git', '');
              try {
                setPlaywrightLoading(true);
                const pwRunResult = await runPlaywrightTests(repoNameForPw);
                setPlaywrightResult(pwRunResult);
                // If tests are still running in the background, poll for completion
                if (pwRunResult.status === 'RUNNING') {
                  const pollPw = setInterval(async () => {
                    try {
                      const polled = await getPlaywrightStatus(repoNameForPw);
                      setPlaywrightResult(polled);
                      if (polled.status !== 'RUNNING') {
                        clearInterval(pollPw);
                        setPlaywrightLoading(false);
                      }
                    } catch (_) { clearInterval(pollPw); setPlaywrightLoading(false); }
                  }, 3000);
                } else {
                  setPlaywrightLoading(false);
                }
              } catch (_) {
                setPlaywrightLoading(false);
              }


              // Add to migration history
              const historyEntry = {
                id: Date.now(),
                repoUrl,
                targetVersion: data.targetVersion,
                success: data.success,
                buildStatus: data.buildStatus,
                modifiedFiles: data.modifiedFiles?.length || 0,
                timestamp: new Date().toLocaleString(),
              };
              const updatedHistory = [historyEntry, ...history].slice(0, 20); // Keep last 20
              setHistory(updatedHistory);
              localStorage.setItem('migration_history', JSON.stringify(updatedHistory));
              
              // Update stats
              const stats = JSON.parse(localStorage.getItem('assistant_stats') || '{"reposAnalyzed":0,"migrationsRun":0,"filesConverted":0}');
              stats.migrationsRun += 1;
              localStorage.setItem('assistant_stats', JSON.stringify(stats));
            }
            setLoading(false);
          } else if (statusData.status === 'FAILURE') {
            setError(statusData.error || 'Migration task failed in the background queue.');
            setLoading(false);
          } else {
            // Still PENDING or RUNNING
            setTimeout(pollStatus, 3000);
          }
        } catch (err) {
          setError(err.response?.data?.message || err.message || 'Error polling migration status.');
          setLoading(false);
        }
      };

      setTimeout(pollStatus, 3000);

    } catch (err) {
      setError(err.response?.data?.message || err.message || 'An error occurred during repository migration queueing.');
      setLoading(false);
    }
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('migration_history');
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Parameter Form */}
      <div className="p-6 glass-card">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
          <RefreshCw className="text-brand-500 animate-spin-slow" size={22} />
          Universal Polyglot Migration Center
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Upgrades code logic, fixes build/runtime errors, resolves deprecations, and automatically heals dependencies across Java, Node, Python, .NET, and Rust.
        </p>

        {repoUrl ? (
          <div className="flex flex-col gap-3 mb-6">
            <div className="p-4 rounded-xl bg-slate-100/50 dark:bg-dark-900/40 border border-slate-200/30 dark:border-dark-800/40 text-sm">
              <span className="font-semibold text-slate-400">Target Project:</span>{' '}
              <span className="font-bold text-indigo-600 dark:text-indigo-400">{repoUrl}</span>
            </div>
            
            {playwrightResult && (
              <div className="p-4 rounded-xl bg-slate-100/50 dark:bg-dark-900/40 border border-slate-200/30 dark:border-dark-800/40 text-sm flex flex-col gap-2">
                <div>
                  <span className="font-semibold text-slate-400">Playwright Functional Testing:</span>{' '}
                  <span className={`font-bold ${playwrightResult.playwrightAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                    {playwrightResult.playwrightAvailable ? 'Available' : 'Not Available'}
                  </span>
                </div>
                {playwrightResult.playwrightAvailable ? (
                  <>
                    <div>
                      <span className="font-semibold text-slate-400">Test Files Found:</span>{' '}
                      <span className="font-bold text-slate-700 dark:text-slate-300">{playwrightResult.testFilesCount || 0}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-400">Framework:</span>{' '}
                      <span className="font-bold text-slate-700 dark:text-slate-300">Playwright</span>
                    </div>
                  </>
                ) : (
                  <div className="text-slate-500 italic">Playwright tests not found in this project.</div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-sm mb-6 font-medium">
            ⚠️ No project analysis loaded. Please run the Repository Analysis first.
          </div>
        )}

        <form onSubmit={handleMigrate} className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Select Target Java Version
            </label>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl">
              <label className={`p-4 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                targetVersion === '11' 
                  ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-400' 
                  : 'border-slate-200 dark:border-dark-800 bg-transparent hover:bg-slate-100/30'
              }`}>
                <input
                  type="radio"
                  name="targetVersion"
                  value="11"
                  checked={targetVersion === '11'}
                  onChange={() => setTargetVersion('11')}
                  className="hidden"
                />
                <span className="font-bold text-lg">Java 11</span>
                <span className="text-xs opacity-75">(Older LTS)</span>
              </label>

              <label className={`p-4 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                targetVersion === '17' 
                  ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-400' 
                  : 'border-slate-200 dark:border-dark-800 bg-transparent hover:bg-slate-100/30'
              }`}>
                <input
                  type="radio"
                  name="targetVersion"
                  value="17"
                  checked={targetVersion === '17'}
                  onChange={() => setTargetVersion('17')}
                  className="hidden"
                />
                <span className="font-bold text-lg">Java 17</span>
                <span className="text-xs opacity-75">(LTS Baseline)</span>
              </label>

              <label className={`p-4 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                targetVersion === '21' 
                  ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-400' 
                  : 'border-slate-200 dark:border-dark-800 bg-transparent hover:bg-slate-100/30'
              }`}>
                <input
                  type="radio"
                  name="targetVersion"
                  value="21"
                  checked={targetVersion === '21'}
                  onChange={() => setTargetVersion('21')}
                  className="hidden"
                />
                <span className="font-bold text-lg">Java 21</span>
                <span className="text-xs opacity-75">(Virtual Threads)</span>
              </label>

              <label className={`p-4 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                targetVersion === '25' 
                  ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-400' 
                  : 'border-slate-200 dark:border-dark-800 bg-transparent hover:bg-slate-100/30'
              }`}>
                <input
                  type="radio"
                  name="targetVersion"
                  value="25"
                  checked={targetVersion === '25'}
                  onChange={() => setTargetVersion('25')}
                  className="hidden"
                />
                <span className="font-bold text-lg">Java 25</span>
                <span className="text-xs opacity-75">(Next LTS)</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !repoUrl}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm font-sans"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Processing Migration... ({elapsedTime}s)
              </>
            ) : (
              <>
                <Play size={16} /> Run Migration & Verify
              </>
            )}
          </button>
        </form>

        {/* Rocket Progress Status - appears right after button */}
        {loading && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                {statusText}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {elapsedTime}s elapsed
              </span>
            </div>
            <div className="rocket-progress-container">
              <div className="rocket-progress-fill" style={{ width: `${Math.min(95, (parseFloat(elapsedTime) || 0) * 2)}%` }}></div>
              <div className="rocket-icon-animated" style={{ left: `${Math.min(90, (parseFloat(elapsedTime) || 0) * 2)}%` }}>
                🚀
              </div>
              <div className="rocket-smoke" style={{ left: `calc(${Math.min(90, (parseFloat(elapsedTime) || 0) * 2)}% - 22px)` }}></div>
            </div>
            <div className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-950 bg-indigo-50/30 dark:bg-indigo-950/20 text-sm text-indigo-700 dark:text-indigo-300 font-semibold animate-pulse">
              Status: {statusText} ({elapsedTime}s)
            </div>
          </div>
        )}

        {timeTaken && result && !loading && (
          <div className="mt-6 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-sm font-semibold flex items-center gap-2 font-sans">
            <CheckCircle size={18} className="text-emerald-500" />
            Migration & compiler verification completed in {timeTaken}s.
          </div>
        )}

        {/* Migration History Section - appears after rocket */}
        <section className="mt-8">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Clock className="text-brand-500" size={20} />
            Migration History
          </h3>
          <MigrationHistoryTable history={history} clearHistory={clearHistory} loading={loading} />
        </section>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 glass-card flex gap-3 items-start">
          <ShieldAlert size={24} className="flex-shrink-0" />
          <div>
            <h4 className="font-bold text-sm">Migration Failed</h4>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {/* Migration results */}
      {result && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
          {/* Main Console details */}
          <div className="lg:col-span-2 space-y-6 flex flex-col">
            <div className="p-6 glass-card flex-1">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="text-indigo-500" size={18} />
                  LLM Execution Log
                </h3>
                <span className={`px-3 py-1 text-xs font-bold rounded-full border ${
                  result.success 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  {result.success ? 'LLM executed' : 'Execution Notice'}
                </span>
              </div>
              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
                {result.migrationSummary || 'No log details generated.'}
              </pre>
            </div>

            {/* Build validation logs if failed */}
            {result.buildErrors && (
              <div className="p-6 glass-card border-rose-500/20">
                <h3 className="text-md font-bold text-rose-500 flex items-center gap-2 mb-4">
                  <ShieldAlert size={18} />
                  Compiler Error Log
                </h3>
                <pre className="p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 border border-rose-500/20 text-xs font-mono overflow-y-auto overflow-x-auto max-h-96 leading-relaxed shadow-sm">
                  {result.buildErrors}
                </pre>
              </div>
            )}
          </div>

            {/* Validation & Actions panel */}
          <div className="lg:col-span-1 flex flex-col justify-between h-full">
            <div className="p-6 glass-card">
              <h3 className="text-md font-bold text-slate-900 dark:text-white mb-4 flex items-center justify-between">
                Build Check & Verification
              </h3>
              <div className={`p-4 rounded-xl flex items-center gap-3 border ${
                result.buildStatus?.includes('Success')
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400'
              }`}>
                {result.buildStatus?.includes('Success') ? <CheckCircle size={20} /> : <ShieldAlert size={20} />}
                <div className="text-sm font-bold">{result.buildStatus}</div>
              </div>

              <h4 className="text-xs font-semibold text-slate-400 mt-6 mb-3 uppercase tracking-wider">Modified Files</h4>
              <div className="max-h-48 overflow-y-auto space-y-2 border border-slate-100 dark:border-dark-800 rounded-xl p-3 bg-slate-50/50 dark:bg-dark-900/10">
                {result.modifiedFiles.length > 0 ? (
                  result.modifiedFiles.map((file, idx) => (
                    <div key={idx} className="text-xs font-mono truncate text-slate-600 dark:text-slate-400">
                      📄 {file}
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-400 italic">No files modified</div>
                )}
              </div>
            </div>

            {/* Playwright Test Summary Card */}
            <div className="p-6 glass-card mt-6">
              <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
                <FlaskConical className="text-violet-500" size={18} />
                Playwright Functional Testing
              </h3>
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

            {/* Self-Healing Fix History */}
            {result.fixHistory && result.fixHistory.length > 0 && (
              <div className="p-6 glass-card border-brand-500/20 mt-6">
                <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
                  <RefreshCw className="text-brand-500" size={18} />
                  Self-Healing Execution Log
                </h3>
                <div className="space-y-4">
                  {result.fixHistory.map((history, idx) => (
                    <div key={idx} className="bg-slate-50 dark:bg-dark-950/20 p-4 rounded-xl border border-slate-200/30 dark:border-dark-900/30">
                      <div className="font-bold text-xs text-brand-600 dark:text-brand-400 mb-2">Attempt #{history.attempt}</div>
                      <div className="space-y-2">
                        {history.fixes.map((fix, fidx) => (
                          <div key={fidx} className="text-xs font-mono text-slate-600 dark:text-slate-400 border-l-2 border-brand-500 pl-2">
                            <div>📄 {fix.file}</div>
                            <div className="text-emerald-600 dark:text-emerald-400">✓ Applied automated fix</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Fix Suggestions */}
            {result.suggestedFixes && (
              <div className="p-6 glass-card mt-6">
                <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
                  <Cpu className="text-indigo-500" size={18} />
                  AI Compile Recommendations
                </h3>
                <div className="prose dark:prose-invert max-w-none text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-dark-950/50 p-6 rounded-2xl border border-slate-200 dark:border-dark-800 shadow-sm whitespace-pre-wrap font-sans overflow-y-auto max-h-96">
                  {result.suggestedFixes}
                </div>
              </div>
            )}

            <div className="mt-auto pt-6">
              {/* Reports Link */}
              <div className="p-6 glass-card space-y-3">
                <h3 className="text-md font-bold text-slate-900 dark:text-white mb-2">Audit Reports</h3>
                <a
                  href={getMigrationReportUrl()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-dark-800 dark:hover:bg-dark-700 text-slate-800 dark:text-slate-200 font-semibold rounded-xl text-xs transition-all border border-slate-200/50 dark:border-dark-700"
                >
                  <Download size={14} /> Download PDF Report
                </a>
                <button
                  onClick={() => setActiveTab('migrationReport')}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl text-xs transition-all shadow-sm"
                >
                  View Migration Report
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Project Execution Console */}
        {result.buildStatus?.includes('Success') && (
          <div className="mt-8 p-6 glass-card animate-fadeIn border border-indigo-500/10 shadow-lg">
            {/* Header section with controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/50 dark:border-dark-800/50 pb-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-2xl border border-indigo-500/20">
                  <Server size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Project Runner Dashboard
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                    Automatically installs dependencies, resolves ports, parses REST API controllers, and launches the migrated app.
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-4 flex-wrap">
                {/* Status Badges */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Status:</span>
                  {runnerStatus === 'IDLE' && (
                    <span className="px-2.5 py-1 bg-slate-100 dark:bg-dark-800 text-slate-700 dark:text-slate-300 font-bold rounded-lg border border-slate-200/50 dark:border-dark-700">
                      IDLE
                    </span>
                  )}
                  {runnerStatus === 'STARTING' && (
                    <span className="px-2.5 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold rounded-lg border border-amber-500/20 animate-pulse flex items-center gap-1.5">
                      <RefreshCw size={12} className="animate-spin" /> STARTING
                    </span>
                  )}
                  {runnerStatus === 'RUNNING' && (
                    <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold rounded-lg border border-emerald-500/20 flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.15)]">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> RUNNING
                    </span>
                  )}
                  {runnerStatus === 'RUNNING_JAVA' && (
                    <span className="px-2.5 py-1 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold rounded-lg border border-indigo-500/20 flex items-center gap-1.5 shadow-[0_0_12px_rgba(99,102,241,0.15)]">
                      <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" /> REST API LIVE
                    </span>
                  )}
                  {runnerStatus === 'FAILED' && (
                    <span className="px-2.5 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold rounded-lg border border-rose-500/20">
                      FAILED
                    </span>
                  )}
                  {runnerStatus === 'STOPPED' && (
                    <span className="px-2.5 py-1 bg-slate-500/10 text-slate-500 dark:text-slate-400 font-bold rounded-lg border border-slate-500/20">
                      STOPPED
                    </span>
                  )}
                </div>

                {runnerPort && (
                  <div className="text-xs bg-slate-100 dark:bg-dark-800/80 px-2.5 py-1 rounded-lg border border-slate-200/40 dark:border-dark-700/40">
                    <span className="text-slate-400">Port:</span> <span className="font-bold font-mono text-indigo-500">{runnerPort}</span>
                  </div>
                )}

                {runnerType && (
                  <div className="text-xs bg-slate-100 dark:bg-dark-800/80 px-2.5 py-1 rounded-lg border border-slate-200/40 dark:border-dark-700/40">
                    <span className="text-slate-400">Type:</span> <span className="font-bold text-slate-600 dark:text-slate-300">{runnerType}</span>
                  </div>
                )}

                {/* Primary Action Buttons */}
                {runnerStatus === 'IDLE' || runnerStatus === 'STOPPED' || runnerStatus === 'FAILED' ? (
                  <button
                    onClick={handleStartProject}
                    disabled={runnerLoading}
                    className="flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold rounded-xl text-xs shadow-md transition-all disabled:opacity-50"
                  >
                    <Play size={12} fill="currentColor" /> Run Project
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={handleRestartProject}
                      disabled={runnerLoading}
                      className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-xs shadow-md transition-all disabled:opacity-50"
                    >
                      <RefreshCw size={12} /> Restart
                    </button>
                    <button
                      onClick={handleStopProject}
                      disabled={runnerLoading}
                      className="flex items-center gap-1.5 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs shadow-md transition-all disabled:opacity-50"
                    >
                      <StopCircle size={12} /> Stop
                    </button>
                  </div>
                )}
              </div>
            </div>
          )

            {/* Split Screen Dashboard */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[600px]">
              
              {/* Left Side: Logs & Status */}
              <div className="flex flex-col h-full border border-slate-200/40 dark:border-dark-900/40 rounded-2xl overflow-hidden bg-slate-950/20 dark:bg-dark-950/20">
                <div className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-dark-950 text-white border-b border-slate-800 text-xs font-bold shrink-0">
                  <Terminal size={14} /> Log Console
                </div>
                <div className="relative flex-grow bg-slate-950 p-4 font-mono text-xs overflow-hidden flex flex-col">
                  <div className="absolute top-2 right-4 flex gap-2">
                    <button
                      onClick={() => setRunnerLogs('')}
                      className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700/80 text-[10px] text-slate-300 font-bold rounded transition-colors"
                    >
                      Clear
                    </button>
                    <button
                      onClick={() => copyToClipboard(runnerLogs)}
                      className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700/80 text-[10px] text-slate-300 font-bold rounded transition-colors flex items-center gap-1"
                    >
                      {copiedPath === runnerLogs ? <Check size={10} /> : <Copy size={10} />} Copy
                    </button>
                  </div>
                  <pre
                    id="runner-console"
                    className="flex-grow w-full overflow-y-auto leading-relaxed text-slate-200 whitespace-pre-wrap select-text pr-2 scrollbar-thin text-left"
                  >
                    {runnerLogs || 'Console idle. Click Run Project above to boot server...'}
                  </pre>
                </div>
              </div>

              {/* Right Side: Live App Preview */}
              <div className="flex flex-col h-full border border-slate-200/40 dark:border-dark-900/40 rounded-2xl overflow-hidden bg-white dark:bg-dark-950">
                <div className="flex items-center justify-between px-4 py-2 bg-indigo-600 text-white text-xs font-bold shrink-0">
                  <div className="flex items-center gap-1.5">
                    <Globe size={14} /> Live Application Preview
                  </div>
                  {(runnerStatus === 'RUNNING' || runnerStatus === 'STARTING') && (
                    <button onClick={handleRefreshPreview} className="hover:text-indigo-200 transition-colors flex items-center gap-1">
                      <RefreshCw size={12} /> Refresh
                    </button>
                  )}
                </div>
                
                <div className="flex-grow relative bg-slate-50 dark:bg-dark-900 overflow-hidden flex flex-col">
                  {runnerStatus === 'FAILED' ? (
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
                    /* No-Browser-UI Panel for REST-only / CLI apps */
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
          </div>
        </div>
        )}
        
        {/* GitHub-Style Diff Viewer */}
        {result.gitDiff && (
          <div className="p-6 glass-card animate-fadeIn">
            <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <FileText className="text-brand-500" size={18} />
              Migration Changes (Pull Request View)
            </h3>
            <div className="border border-slate-200 dark:border-dark-800 rounded-xl overflow-hidden bg-white dark:bg-dark-950">
              {parseGitDiff(result.gitDiff).map((file, idx) => (
                <div key={idx} className="mb-4 last:mb-0">
                  <div className="bg-slate-100 dark:bg-dark-900 px-4 py-2 border-b border-slate-200 dark:border-dark-800 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                    {file.name}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono text-left border-collapse">
                      <tbody>
                        {file.lines.map((line, lidx) => (
                          <tr key={lidx} className={
                            line.type === 'add' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' :
                            line.type === 'remove' ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400' :
                            line.type === 'chunk' ? 'bg-indigo-500/5 text-indigo-500 font-bold' :
                            'text-slate-600 dark:text-slate-400'
                          }>
                            <td className="px-2 py-0.5 whitespace-pre border-r border-slate-200 dark:border-dark-800/50 w-8 text-right text-slate-400 select-none">
                              {line.oldNum || ''}
                            </td>
                            <td className="px-2 py-0.5 whitespace-pre border-r border-slate-200 dark:border-dark-800/50 w-8 text-right text-slate-400 select-none">
                              {line.newNum || ''}
                            </td>
                            <td className="px-4 py-0.5 whitespace-pre w-full break-all">
                              {line.content}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </>
      )}


    </div>
  );
}

/* =====================================================
   MIGRATION HISTORY TABLE COMPONENT
   Matches the reference design with tabs, filters,
   progress bars, avatars, and migration IDs
   ===================================================== */
function MigrationHistoryTable({ history, clearHistory, loading }) {
  const [activeHistoryTab, setActiveHistoryTab] = useState('all');
  const [repoFilter, setRepoFilter] = useState('all');

  const tabs = [
    { id: 'all', label: 'All Migrations' },
    { id: 'inprogress', label: 'In Progress' },
    { id: 'completed', label: 'Completed' },
    { id: 'failed', label: 'Failed' },
    { id: 'scheduled', label: 'Scheduled' },
  ];

  // Get unique repos for filter
  const uniqueRepos = [...new Set(history.map(e => e.repoUrl?.split('/').slice(-1)[0] || 'Unknown'))];

  // Generate migration ID from entry
  const getMigrationId = (entry, idx) => {
    const date = new Date(entry.id || Date.now());
    const year = date.getFullYear();
    const seq = String(history.length - idx).padStart(5, '0');
    return `MG-${year}-${seq}`;
  };

  // Get status info
  const getStatusInfo = (entry) => {
    if (loading && entry === history[0]) {
      return { label: 'In Progress', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/10', icon: '🔄', borderColor: 'border-amber-500/20' };
    }
    if (entry.success && (entry.buildStatus === 'Build Success' || entry.buildStatus === 'Success')) {
      return { label: 'Completed', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10', icon: '✅', borderColor: 'border-emerald-500/20' };
    }
    if (!entry.success || (entry.buildStatus && entry.buildStatus.toLowerCase().includes('fail'))) {
      return { label: 'Failed', color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500/10', icon: '❌', borderColor: 'border-rose-500/20' };
    }
    return { label: 'Completed', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10', icon: '✅', borderColor: 'border-emerald-500/20' };
  };

  // Get progress percentage
  const getProgress = (entry) => {
    if (loading && entry === history[0]) return Math.floor(Math.random() * 40 + 30);
    const status = getStatusInfo(entry);
    if (status.label === 'Completed') return 100;
    if (status.label === 'Failed') return Math.floor(Math.random() * 30 + 10);
    return 0;
  };

  // Get progress bar color
  const getProgressColor = (entry) => {
    const status = getStatusInfo(entry);
    if (status.label === 'Completed') return 'bg-emerald-500';
    if (status.label === 'In Progress') return 'bg-amber-500';
    if (status.label === 'Failed') return 'bg-rose-500';
    return 'bg-slate-400';
  };

  // Avatar colors
  const avatarColors = [
    'bg-brand-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500',
    'bg-rose-500', 'bg-violet-500', 'bg-teal-500', 'bg-pink-500'
  ];

  // Filter history by active tab
  const filteredHistory = history.filter(entry => {
    const status = getStatusInfo(entry);
    if (activeHistoryTab === 'inprogress') return status.label === 'In Progress';
    if (activeHistoryTab === 'completed') return status.label === 'Completed';
    if (activeHistoryTab === 'failed') return status.label === 'Failed';
    if (activeHistoryTab === 'scheduled') return false; // No scheduled items yet
    return true; // 'all' tab
  }).filter(entry => {
    if (repoFilter === 'all') return true;
    return (entry.repoUrl?.split('/').slice(-1)[0] || 'Unknown') === repoFilter;
  });

  // Get tab count
  const getTabCount = (tabId) => {
    if (tabId === 'all') return history.length;
    return history.filter(entry => {
      const status = getStatusInfo(entry);
      if (tabId === 'inprogress') return status.label === 'In Progress';
      if (tabId === 'completed') return status.label === 'Completed';
      if (tabId === 'failed') return status.label === 'Failed';
      if (tabId === 'scheduled') return false;
      return false;
    }).length;
  };

  if (history.length === 0) return null;

  return (
    <div className="glass-card animate-fadeIn overflow-hidden">
      {/* Tabs Header */}
      <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-dark-800/40 px-6 pt-4">
        <div className="flex items-center gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveHistoryTab(tab.id)}
              className={`migration-history-tab ${activeHistoryTab === tab.id ? 'active' : ''}`}
            >
              {tab.label}
              {getTabCount(tab.id) > 0 && (
                <span className="ml-1.5 text-[10px] font-bold opacity-60">
                  ({getTabCount(tab.id)})
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 pb-2">
          {/* Repository Filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
              </svg>
            </span>
            <select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              className="text-xs px-3 py-1.5 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500 text-slate-600 dark:text-slate-300 font-medium cursor-pointer"
            >
              <option value="all">All Repositories</option>
              {uniqueRepos.map(repo => (
                <option key={repo} value={repo}>{repo}</option>
              ))}
            </select>
          </div>

          {/* Clear button */}
          <button
            onClick={clearHistory}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors rounded-lg hover:bg-rose-500/10"
          >
            <Trash2 size={12} /> Clear
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200/50 dark:border-dark-800/50">
              <th className="py-3 px-6 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap" style={{ width: '40px' }}></th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">
                Migration ID <span className="inline-block ml-0.5 text-[10px] opacity-60">↕</span>
              </th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">Repository</th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">Type</th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">Status</th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap" style={{ minWidth: '180px' }}>Progress</th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">Started At</th>
              <th className="py-3 px-4 font-semibold text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">Files Modified</th>
            </tr>
          </thead>
          <tbody>
            {filteredHistory.map((entry, idx) => {
              const repoName = entry.repoUrl?.split('/').slice(-1)[0]?.replace('.git', '') || 'Unknown';
              const initial = repoName.charAt(0).toUpperCase();
              const statusInfo = getStatusInfo(entry);
              const progress = getProgress(entry);
              const avatarColor = avatarColors[idx % avatarColors.length];
              const migrationId = getMigrationId(entry, idx);

              return (
                <tr
                  key={entry.id}
                  className="border-b border-slate-100/50 dark:border-dark-800/30 hover:bg-slate-50/80 dark:hover:bg-dark-900/30 transition-colors"
                >
                  {/* Avatar */}
                  <td className="py-3 px-6">
                    <div className={`migration-avatar ${avatarColor}`}>
                      {initial}
                    </div>
                  </td>

                  {/* Migration ID */}
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                      {migrationId}
                    </span>
                  </td>

                  {/* Repository */}
                  <td className="py-3 px-4">
                    <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                      {repoName}
                    </span>
                  </td>

                  {/* Type */}
                  <td className="py-3 px-4">
                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Java 8 → Java {entry.targetVersion}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${statusInfo.bg} ${statusInfo.color} border ${statusInfo.borderColor}`}>
                      {statusInfo.label === 'In Progress' && (
                        <RefreshCw size={11} className="animate-spin" />
                      )}
                      {statusInfo.label === 'Completed' && (
                        <CheckCircle size={11} />
                      )}
                      {statusInfo.label === 'Failed' && (
                        <ShieldAlert size={11} />
                      )}
                      {statusInfo.label}
                    </span>
                  </td>

                  {/* Progress */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 w-9 text-right">
                        {progress}%
                      </span>
                      <div className="flex-1 relative h-2.5 bg-slate-200/60 dark:bg-dark-800/60 rounded-full overflow-hidden">
                        <div
                          className={`absolute top-0 left-0 h-full rounded-full transition-all duration-700 ${getProgressColor(entry)}`}
                          style={{ width: `${progress}%` }}
                        />
                        {/* Rocket on in-progress items */}
                        {statusInfo.label === 'In Progress' && (
                          <div
                            className="absolute top-1/2 -translate-y-1/2 text-[10px] z-10 animate-rocketBounce"
                            style={{ left: `calc(${progress}% - 6px)` }}
                          >
                            🚀
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Started At */}
                  <td className="py-3 px-4">
                    <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      {entry.timestamp}
                    </span>
                  </td>

                  {/* Duration */}
                  <td className="py-3 px-4">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entry.modifiedFiles ? `${entry.modifiedFiles} files` : '—'}
                    </span>
                  </td>
                </tr>
              );
            })}

            {filteredHistory.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-sm text-slate-400 dark:text-slate-500">
                  No migrations found for this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
