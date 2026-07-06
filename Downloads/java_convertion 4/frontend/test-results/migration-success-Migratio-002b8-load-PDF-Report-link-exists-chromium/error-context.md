# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: migration-success.spec.ts >> Migration Success — Functional Tests >> 4) Download PDF Report link exists
- Location: tests\migration-success.spec.ts:46:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('text=Migration & compiler verification completed in')
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 30000ms
  - waiting for locator('text=Migration & compiler verification completed in')

```

```yaml
- complementary:
  - heading "Migrator" [level=1]
  - text: Migration Assistant
  - navigation:
    - button "Dashboard"
    - button "Repository Analysis"
    - button "Migration Center"
    - button "Repository Explorer"
    - button "Code Conversion"
    - button "Migration Report"
    - button "Conversion Report"
    - button "API Keys"
  - button "Configure AI Layer"
- banner:
  - text: Active Workspace /Users/mohammedharish/Project/java_convertion
  - button
- main:
  - heading "Universal Polyglot Migration Center" [level=2]
  - paragraph: Upgrades code logic, fixes build/runtime errors, resolves deprecations, and automatically heals dependencies across Java, Node, Python, .NET, and Rust.
  - text: "Target Project: https://github.com/spring-projects/spring-petclinic Select Target Java Version Java 11 (Older LTS) Java 17 (LTS Baseline) Java 21 (Virtual Threads) Java 25 (Next LTS)"
  - button "Processing Migration... (7.3s)" [disabled]:
    - img
    - text: Processing Migration... (7.3s)
  - text: "Migration task is running in the background... 7.3s elapsed 🚀 Status: Migration task is running in the background... (7.3s)"
  - heading "Project Runner Dashboard" [level=3]
  - paragraph: Automatically installs dependencies, resolves ports, parses REST API controllers, and launches the migrated app.
  - text: "Status: IDLE"
  - button "Run Project"
  - text: Log Console
  - button "Clear"
  - button "Copy"
  - text: Console idle. Click Run Project above to boot server...
  - button "Live Application Preview"
  - button "Quality & Testing"
  - text: Click Run Project to start the preview
  - button "Migration History"
  - button "Build Check & Verification"
  - button "Audit Reports"
  - button "LLM Execution Log"
  - heading "Migration History" [level=3]
  - text: No migrations have been run yet.
  - heading "Build Check & Verification" [level=3]
  - text: Build Success
  - heading "Modified Files" [level=4]
  - text: 📄 pom.xml 📄 src/main/java/org/springframework/samples/petclinic/PetClinicApplication.java 📄 src/main/java/org/springframework/samples/petclinic/owner/OwnerController.java 📄 src/main/java/org/springframework/samples/petclinic/vet/VetController.java
  - heading "Migration Changes (Pull Request View)" [level=3]
  - text: pom.xml
  - table:
    - rowgroup:
      - row "@@ -5,7 +5,7 @@":
        - cell
        - cell
        - cell "@@ -5,7 +5,7 @@"
      - row "5 5 <properties>":
        - cell "5"
        - cell "5"
        - cell "<properties>"
      - row "6 - <java.version>8</java.version>":
        - cell "6"
        - cell
        - cell "- <java.version>8</java.version>"
      - row "6 + <java.version>21</java.version>":
        - cell
        - cell "6"
        - cell "+ <java.version>21</java.version>"
      - row "7 7 </properties>":
        - cell "7"
        - cell "7"
        - cell "</properties>"
  - heading "Audit Reports" [level=3]
  - link "Download PDF Report":
    - /url: http://localhost:8000/api/report/migration
  - button "View Migration Report"
  - heading "LLM Execution Log" [level=3]
  - text: "LLM executed ✅ Migration Summary: - Java version upgraded: 8 → 21 - Spring Boot upgraded: 2.7.18 → 3.2.0 - javax.* → jakarta.* namespace migration - Updated 4 files - Build: SUCCESS - Tests: ALL PASSED"
- button
- heading "AI Migration Chatbot" [level=3]
- text: RAG Knowledge Enabled
- button "Clear conversation"
- button
- text: Hello! I am your AI Migration Assistant. I can help with Java 17/21 upgrades, Spring Boot 3 configurations, OpenRewrite recipes, or code conversion questions. How can I assist you today? Suggested Questions
- button "What OpenRewrite recipes are supported?"
- button "How do I migrate to Java 21?"
- button "How to fix Spring Boot 3 namespace errors?"
- button "Show Java-to-Python conversion details"
- textbox "Ask a migration question..."
- button [disabled]
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { MigrationCenterPage } from './pages/MigrationCenterPage';
  3  | import { MOCK_ANALYSIS_SUCCESS, MOCK_MIGRATION_STATUS_SUCCESS } from './fixtures/mockResponses';
  4  | import { mockMigrationSuccess, mockReportDownloads } from './utils/apiMocks';
  5  | import { setLocalStorageData } from './utils/helpers';
  6  | 
  7  | test.describe('Migration Success — Functional Tests', () => {
  8  |   let migrationPage: MigrationCenterPage;
  9  | 
  10 |   test.beforeEach(async ({ page }) => {
  11 |     // Pre-populate analysis result
  12 |     await setLocalStorageData(page, 'last_analysis', MOCK_ANALYSIS_SUCCESS);
  13 |     await setLocalStorageData(page, 'last_analysis_time', '5.2');
  14 | 
  15 |     // Mock migration API
  16 |     await mockMigrationSuccess(page);
  17 |     await mockReportDownloads(page);
  18 | 
  19 |     migrationPage = new MigrationCenterPage(page);
  20 |     await migrationPage.navigate();
  21 | 
  22 |     // Execute migration and wait for results
  23 |     await migrationPage.clickRunMigration();
> 24 |     await expect(migrationPage.successBanner).toBeVisible({ timeout: 30_000 });
     |                                               ^ Error: expect(locator).toBeVisible() failed
  25 |   });
  26 | 
  27 |   test('1) Build status shows "Build Success"', async () => {
  28 |     await expect(migrationPage.buildCheckSection).toBeVisible();
  29 |     await expect(migrationPage.buildStatusIndicator).toBeVisible();
  30 |   });
  31 | 
  32 |   test('2) LLM Execution Log is displayed', async () => {
  33 |     await expect(migrationPage.llmLogSection).toBeVisible();
  34 |     // Log content should contain migration summary
  35 |     const logContent = migrationPage.page.locator('text=Migration Summary');
  36 |     await expect(logContent.first()).toBeVisible();
  37 |   });
  38 | 
  39 |   test('3) Modified files list is displayed', async () => {
  40 |     await expect(migrationPage.modifiedFilesSection).toBeVisible();
  41 |     // Should show pom.xml as modified
  42 |     const pomFile = migrationPage.page.locator('text=pom.xml');
  43 |     await expect(pomFile.first()).toBeVisible();
  44 |   });
  45 | 
  46 |   test('4) Download PDF Report link exists', async () => {
  47 |     await expect(migrationPage.downloadPdfLink).toBeVisible();
  48 |     const href = await migrationPage.downloadPdfLink.getAttribute('href');
  49 |     expect(href).toContain('/api/report/migration');
  50 |   });
  51 | 
  52 |   test('5) View Migration Report button exists and navigates', async () => {
  53 |     await expect(migrationPage.viewMigrationReportButton).toBeVisible();
  54 |   });
  55 | 
  56 |   test('6) Migration history entry is created', async () => {
  57 |     await expect(migrationPage.migrationHistorySection).toBeVisible();
  58 |   });
  59 | });
  60 | 
```