# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: analysis-results.spec.ts >> Analysis Results — Functional Tests >> 2) Detected Java version is displayed
- Location: tests\analysis-results.spec.ts:29:3

# Error details

```
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Repository Analysis' })
    - locator resolved to <button class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-dark-800/40">…</button>
  - attempting click action
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - performing click action

```

```
Tearing down "context" exceeded the test timeout of 60000ms.
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e3]:
    - complementary [ref=e4]:
      - generic [ref=e5]:
        - img [ref=e7]
        - generic [ref=e10]:
          - heading "Migrator" [level=1] [ref=e11]
          - text: Migration Assistant
      - navigation [ref=e12]:
        - button "Dashboard" [ref=e13] [cursor=pointer]:
          - img [ref=e14]
          - text: Dashboard
        - button "Repository Analysis" [active] [ref=e19] [cursor=pointer]:
          - img [ref=e20]
          - text: Repository Analysis
          - img [ref=e24]
        - button "Migration Center" [ref=e26] [cursor=pointer]:
          - img [ref=e27]
          - text: Migration Center
        - button "Repository Explorer" [ref=e32] [cursor=pointer]:
          - img [ref=e33]
          - text: Repository Explorer
        - button "Code Conversion" [ref=e35] [cursor=pointer]:
          - img [ref=e36]
          - text: Code Conversion
        - button "Migration Report" [ref=e38] [cursor=pointer]:
          - img [ref=e39]
          - text: Migration Report
        - button "Conversion Report" [ref=e42] [cursor=pointer]:
          - img [ref=e43]
          - text: Conversion Report
        - button "API Keys" [ref=e46] [cursor=pointer]:
          - img [ref=e47]
          - text: API Keys
      - button "Configure AI Layer" [ref=e52] [cursor=pointer]:
        - img [ref=e53]
        - text: Configure AI Layer
    - generic [ref=e56]:
      - banner [ref=e57]:
        - generic [ref=e58]:
          - generic [ref=e59]: Active Workspace
          - generic [ref=e60]: /Users/mohammedharish/Project/java_convertion
        - button [ref=e62] [cursor=pointer]:
          - img [ref=e63]
      - main [ref=e69]:
        - generic [ref=e71]:
          - generic [ref=e72]:
            - heading "GitHub Repository Analysis" [level=2] [ref=e73]:
              - img [ref=e74]
              - text: GitHub Repository Analysis
            - paragraph [ref=e78]: Submit a public GitHub repository link to inspect compiler configs, scan library versions, and get migration advice.
            - generic [ref=e79]:
              - textbox "https://github.com/username/project-repo" [ref=e80]
              - button "Run Audit" [ref=e81] [cursor=pointer]:
                - img [ref=e82]
                - text: Run Audit
          - generic [ref=e84]:
            - button "Overview" [ref=e85] [cursor=pointer]
            - button "Graphical View" [ref=e86] [cursor=pointer]
    - button [ref=e87] [cursor=pointer]:
      - img [ref=e89]
    - generic [ref=e91]:
      - generic [ref=e92]:
        - generic [ref=e93]:
          - img [ref=e95]
          - generic [ref=e98]:
            - heading "AI Migration Chatbot" [level=3] [ref=e99]: AI Migration Chatbot
            - generic [ref=e103]:
              - img [ref=e104]
              - text: RAG Knowledge Enabled
        - generic [ref=e107]:
          - button "Clear conversation" [ref=e108] [cursor=pointer]:
            - img [ref=e109]
          - button [ref=e112] [cursor=pointer]:
            - img [ref=e113]
      - generic [ref=e117]:
        - img [ref=e119]
        - generic [ref=e125]: Hello! I am your AI Migration Assistant. I can help with Java 17/21 upgrades, Spring Boot 3 configurations, OpenRewrite recipes, or code conversion questions. How can I assist you today?
      - generic [ref=e126]:
        - generic [ref=e127]: Suggested Questions
        - generic [ref=e128]:
          - button "What OpenRewrite recipes are supported?" [ref=e129] [cursor=pointer]:
            - text: What OpenRewrite recipes are supported?
            - img [ref=e130]
          - button "How do I migrate to Java 21?" [ref=e133] [cursor=pointer]:
            - text: How do I migrate to Java 21?
            - img [ref=e134]
          - button "How to fix Spring Boot 3 namespace errors?" [ref=e137] [cursor=pointer]:
            - text: How to fix Spring Boot 3 namespace errors?
            - img [ref=e138]
          - button "Show Java-to-Python conversion details" [ref=e141] [cursor=pointer]:
            - text: Show Java-to-Python conversion details
            - img [ref=e142]
      - generic [ref=e145]:
        - textbox "Ask a migration question..." [ref=e146]
        - button [disabled] [ref=e147]:
          - img [ref=e148]
  - generic [ref=e151]: "0"
```