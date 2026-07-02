import os
import json
import subprocess
import asyncio
from pathlib import Path
from typing import Optional, Dict, Any


class PlaywrightService:
    """
    Service to detect, execute, and report on Playwright functional tests
    found in migrated project directories.
    """

    def __init__(self):
        # In-memory store: { repo_name: { status_dict } }
        self._results: Dict[str, Dict[str, Any]] = {}

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def detect_playwright(self, project_dir: Path) -> Dict[str, Any]:
        """
        Scan project_dir for Playwright configuration and test files.
        Returns a status dict with playwrightAvailable + testFilesCount.
        """
        if not project_dir.exists():
            return self._not_available("Project directory not found.")

        # 1. Check for playwright config files
        config_files = [
            project_dir / "playwright.config.js",
            project_dir / "playwright.config.ts",
            project_dir / "playwright.config.mjs",
        ]
        has_config = any(f.exists() for f in config_files)

        # 2. Check package.json for @playwright/test dependency
        has_package_dep = False
        package_json = project_dir / "package.json"
        if package_json.exists():
            try:
                pkg = json.loads(package_json.read_text(encoding="utf-8", errors="ignore"))
                all_deps = {}
                all_deps.update(pkg.get("dependencies", {}))
                all_deps.update(pkg.get("devDependencies", {}))
                has_package_dep = "@playwright/test" in all_deps
            except Exception:
                pass

        # 3. Count test spec files
        test_files = self._find_test_files(project_dir)

        available = has_config or has_package_dep or len(test_files) > 0

        if not available:
            return self._not_available("No Playwright configuration or test files found.")

        return {
            "playwrightAvailable": True,
            "testFilesCount": len(test_files),
            "totalTests": 0,
            "passedTests": 0,
            "failedTests": 0,
            "skippedTests": 0,
            "executionTime": None,
            "status": "NOT_RUN",
            "htmlReportUrl": None,
            "errorMessage": None,
        }

    async def run_playwright_tests(
        self, repo_name: str, project_dir: Path, base_url=None
    ) -> Dict[str, Any]:
        """
        Install deps and run Playwright tests inside project_dir.
        Parses JSON results and returns a summary dict.
        """
        if not project_dir.exists():
            result = self._not_available("Project directory not found.")
            self._results[repo_name] = result
            return result

        detection = self.detect_playwright(project_dir)
        if not detection.get("playwrightAvailable"):
            self._results[repo_name] = detection
            return detection

        # Mark as running
        self._results[repo_name] = {**detection, "status": "RUNNING"}

        try:
            result = await self._execute_tests(repo_name, project_dir, base_url)
        except Exception as exc:
            result = self._error(str(exc))

        self._results[repo_name] = result
        return result

    def get_status(self, repo_name: str, project_dir=None) -> Dict[str, Any]:
        """Return the cached status for repo_name, or detect fresh if not cached."""
        if repo_name in self._results:
            return self._results[repo_name]
        if project_dir and Path(project_dir).exists():
            status = self.detect_playwright(Path(project_dir))
            self._results[repo_name] = status
            return status
        return self._not_available("No results available. Run tests first.")

    def get_report_dir(self, repo_name: str, project_dir: Path):
        """Return path to playwright-report directory if it exists."""
        report_dir = project_dir / "playwright-report"
        if report_dir.exists():
            return report_dir
        return None

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _find_test_files(self, project_dir: Path) -> list:
        """Recursively find *.spec.js / *.spec.ts / *.test.js / *.test.ts files."""
        patterns = ["*.spec.js", "*.spec.ts", "*.spec.mjs", "*.test.js", "*.test.ts"]
        search_roots = [
            project_dir,
            project_dir / "tests",
            project_dir / "e2e",
            project_dir / "test",
            project_dir / "src" / "tests",
            project_dir / "src" / "e2e",
        ]
        found = set()
        for root in search_roots:
            if root.exists():
                for pattern in patterns:
                    for f in root.rglob(pattern):
                        if "node_modules" not in str(f):
                            found.add(str(f))
        return list(found)

    async def _execute_tests(
        self, repo_name: str, project_dir: Path, base_url
    ) -> Dict[str, Any]:
        """Run npm install + playwright install + playwright test."""
        env = os.environ.copy()
        if base_url:
            env["BASE_URL"] = base_url
            env["PLAYWRIGHT_BASE_URL"] = base_url

        json_report_path = project_dir / "playwright-report" / "test-results.json"
        html_report_dir = project_dir / "playwright-report"

        # Step 1: npm install
        ok, output = await self._run_subprocess(
            ["npm", "install", "--prefer-offline"],
            project_dir,
            env,
        )
        if not ok:
            return self._error(f"npm install failed:\n{output[-3000:]}")

        # Step 2: npx playwright install (chromium only for speed)
        await self._run_subprocess(
            ["npx", "playwright", "install", "chromium", "--with-deps"],
            project_dir,
            env,
        )

        # Step 3: Run playwright tests with HTML + JSON reporters
        cmd = [
            "npx", "playwright", "test",
            "--reporter=html,json",
            "--timeout=60000",
        ]

        ok, output = await self._run_subprocess(cmd, project_dir, env)

        # Parse JSON results (even if tests failed, JSON is still written)
        if json_report_path.exists():
            try:
                return self._parse_json_results(json_report_path, html_report_dir, repo_name)
            except Exception as e:
                return self._error(f"Tests ran but result parsing failed: {e}\n\nOutput:\n{output[-2000:]}")

        return self._error(
            "Playwright test run did not produce results.\n"
            "Ensure `@playwright/test` is in devDependencies and tests exist.\n\n"
            f"Output:\n{output[-3000:]}"
        )

    async def _run_subprocess(self, cmd: list, cwd: Path, env: dict):
        """Run a subprocess asynchronously and return (success, combined_output)."""
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                cwd=str(cwd),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
                env=env,
            )
            stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=300)
            output = stdout.decode("utf-8", errors="replace") if stdout else ""
            return proc.returncode == 0, output
        except asyncio.TimeoutError:
            return False, "Process timed out after 300 seconds."
        except Exception as e:
            return False, f"Failed to start process: {e}"

    def _parse_json_results(
        self, json_path: Path, html_dir: Path, repo_name: str
    ) -> Dict[str, Any]:
        """Parse Playwright JSON reporter output."""
        data = json.loads(json_path.read_text(encoding="utf-8"))

        total = 0
        passed = 0
        failed = 0
        skipped = 0
        duration_ms = 0

        def walk_suites(suites_list):
            nonlocal total, passed, failed, skipped, duration_ms
            for suite in suites_list:
                for spec in suite.get("specs", []):
                    for test in spec.get("tests", []):
                        total += 1
                        result_status = test.get("status", "")
                        if result_status in ("passed", "expected"):
                            passed += 1
                        elif result_status in ("failed", "unexpected", "timedOut"):
                            failed += 1
                        elif result_status in ("skipped", "pending"):
                            skipped += 1
                        for r in test.get("results", []):
                            duration_ms += r.get("duration", 0)
                walk_suites(suite.get("suites", []))

        walk_suites(data.get("suites", []))

        # Fallback: check top-level stats
        stats = data.get("stats", {})
        if total == 0 and stats:
            total = stats.get("expected", 0) + stats.get("unexpected", 0) + stats.get("skipped", 0)
            passed = stats.get("expected", 0)
            failed = stats.get("unexpected", 0)
            skipped = stats.get("skipped", 0)
            duration_ms = stats.get("duration", 0)

        exec_secs = round(duration_ms / 1000, 1) if duration_ms else 0
        exec_time = f"{exec_secs}s"

        overall_status = "PASSED" if failed == 0 and total > 0 else ("FAILED" if failed > 0 else "NO_TESTS")
        html_report_url = f"/api/playwright/{repo_name}/report/index.html" if html_dir.exists() else None

        return {
            "playwrightAvailable": True,
            "testFilesCount": len(self._find_test_files(json_path.parent.parent)),
            "totalTests": total,
            "passedTests": passed,
            "failedTests": failed,
            "skippedTests": skipped,
            "executionTime": exec_time,
            "status": overall_status,
            "htmlReportUrl": html_report_url,
            "errorMessage": None,
        }

    def _not_available(self, message: str = "") -> Dict[str, Any]:
        return {
            "playwrightAvailable": False,
            "testFilesCount": 0,
            "totalTests": 0,
            "passedTests": 0,
            "failedTests": 0,
            "skippedTests": 0,
            "executionTime": None,
            "status": "NOT_AVAILABLE",
            "htmlReportUrl": None,
            "errorMessage": message,
        }

    def _error(self, message: str) -> Dict[str, Any]:
        return {
            "playwrightAvailable": True,
            "testFilesCount": 0,
            "totalTests": 0,
            "passedTests": 0,
            "failedTests": 0,
            "skippedTests": 0,
            "executionTime": None,
            "status": "ERROR",
            "htmlReportUrl": None,
            "errorMessage": message,
        }


playwright_service = PlaywrightService()
