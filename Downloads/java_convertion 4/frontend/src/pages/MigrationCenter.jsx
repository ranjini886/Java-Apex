import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Play, CheckCircle, ShieldAlert } from 'lucide-react';
import { migrateRepository, getMigrationStatus, startProject, stopProject, getProjectStatus, runPlaywrightTests, getPlaywrightStatus } from '../api';

import ProjectRunnerDashboard from '../components/MigrationCenter/ProjectRunnerDashboard';
import LogConsole from '../components/MigrationCenter/LogConsole';
import LiveApplicationReview from '../components/MigrationCenter/LiveApplicationReview';
import MigrationSectionTabs from '../components/MigrationCenter/MigrationSectionTabs';
import MigrationHistorySection from '../components/MigrationCenter/MigrationHistorySection';
import BuildVerificationSection from '../components/MigrationCenter/BuildVerificationSection';
import AuditReportsSection from '../components/MigrationCenter/AuditReportsSection';
import LLMExecutionLogSection from '../components/MigrationCenter/LLMExecutionLogSection';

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
  const [liveAppTab, setLiveAppTab] = useState('preview');

  // Playwright testing state
  const [playwrightResult, setPlaywrightResult] = useState(null);
  const [playwrightLoading, setPlaywrightLoading] = useState(false);

  // SECTION REFS
  const historyRef = useRef(null);
  const buildRef = useRef(null);
  const auditRef = useRef(null);
  const llmRef = useRef(null);

  const scrollToSection = (ref) => {
    if (ref && ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
    const autoTriggerPlaywright = async () => {
      if (playwrightLoading) return; // already running
      setPlaywrightLoading(true);
      try {
        const pwRunResult = await runPlaywrightTests(repoName);
        setPlaywrightResult(pwRunResult);
        if (pwRunResult.status === 'RUNNING') {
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
        } else {
          setPlaywrightLoading(false);
        }
      } catch (err) {
        setPlaywrightLoading(false);
      }
    };
    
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
        
        if (data.status === 'RUNNING' || data.status === 'RUNNING_API') {
          setActivePreviewTab('preview');
          autoTriggerPlaywright();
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

              setPlaywrightResult(null);
              const repoNameForPw = repoUrl.split('/').pop().replace('.git', '');
              try {
                setPlaywrightLoading(true);
                const pwRunResult = await runPlaywrightTests(repoNameForPw);
                setPlaywrightResult(pwRunResult);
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

              const historyEntry = {
                id: Date.now(),
                repoUrl,
                targetVersion: data.targetVersion,
                success: data.success,
                buildStatus: data.buildStatus,
                modifiedFiles: data.modifiedFiles?.length || 0,
                timestamp: new Date().toLocaleString(),
              };
              const updatedHistory = [historyEntry, ...history].slice(0, 20);
              setHistory(updatedHistory);
              localStorage.setItem('migration_history', JSON.stringify(updatedHistory));
              
              const stats = JSON.parse(localStorage.getItem('assistant_stats') || '{"reposAnalyzed":0,"migrationsRun":0,"filesConverted":0}');
              stats.migrationsRun += 1;
              localStorage.setItem('assistant_stats', JSON.stringify(stats));
            }
            setLoading(false);
          } else if (statusData.status === 'FAILURE') {
            setError(statusData.error || 'Migration task failed in the background queue.');
            setLoading(false);
          } else {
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

        {/* 1. Migration Compile Verification Completed box */}
        {timeTaken && result && !loading && (
          <div className="mt-6 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-sm font-semibold flex items-center gap-2 font-sans">
            <CheckCircle size={18} className="text-emerald-500" />
            Migration & compiler verification completed in {timeTaken}s.
          </div>
        )}
      </div>

      {error && (
        <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 glass-card flex gap-3 items-start">
          <ShieldAlert size={24} className="flex-shrink-0" />
          <div>
            <h4 className="font-bold text-sm">Migration Failed</h4>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {result && result.buildStatus?.includes('Success') && (
        <>
          {/* 2. Project Runner Dashboard section */}
          <ProjectRunnerDashboard
            runnerStatus={runnerStatus}
            runnerPort={runnerPort}
            runnerType={runnerType}
            handleStartProject={handleStartProject}
            handleStopProject={handleStopProject}
            handleRestartProject={handleRestartProject}
            runnerLoading={runnerLoading}
          />

          {/* 3. Log Console component + 4. Live Application Review component */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[600px] mb-8">
            <LogConsole
              runnerLogs={runnerLogs}
              setRunnerLogs={setRunnerLogs}
              copiedPath={copiedPath}
              copyToClipboard={copyToClipboard}
            />
            
            <LiveApplicationReview
              liveAppTab={liveAppTab}
              setLiveAppTab={setLiveAppTab}
              runnerStatus={runnerStatus}
              runnerPreviewUrl={runnerPreviewUrl}
              handleRefreshPreview={handleRefreshPreview}
              iframeKey={iframeKey}
              repoName={repoName}
              playwrightResult={playwrightResult}
              setPlaywrightResult={setPlaywrightResult}
              playwrightLoading={playwrightLoading}
              setPlaywrightLoading={setPlaywrightLoading}
              runnerErrorReason={runnerErrorReason}
              runnerPort={runnerPort}
              runnerNoUiMessage={runnerNoUiMessage}
              runnerSwaggerUrl={runnerSwaggerUrl}
              runnerEndpoints={runnerEndpoints}
              copyToClipboard={copyToClipboard}
              copiedPath={copiedPath}
              previewBaseUrl={previewBaseUrl}
              previewSrc={previewSrc}
            />
          </div>
        </>
      )}

      {/* 5. Horizontal navigation tabs/boxes */}
      <MigrationSectionTabs
        scrollToSection={scrollToSection}
        refs={{ historyRef, buildRef, auditRef, llmRef }}
      />

      {/* 6. Content Sections Below Tabs */}
      <MigrationHistorySection
        sectionRef={historyRef}
        history={history}
        clearHistory={clearHistory}
        loading={loading}
      />
      
      {result && (
        <BuildVerificationSection
          sectionRef={buildRef}
          result={result}
        />
      )}
      
      <AuditReportsSection
        sectionRef={auditRef}
        setActiveTab={setActiveTab}
      />

      {result && (
        <LLMExecutionLogSection
          sectionRef={llmRef}
          result={result}
        />
      )}

    </div>
  );
}
