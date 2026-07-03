# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: migration-execution.spec.ts >> Migration Execution — Functional Tests >> 2) Target Java version radio buttons are visible and clickable
- Location: tests\migration-execution.spec.ts:26:3

# Error details

```
Tearing down "context" exceeded the test timeout of 60000ms.
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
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
        - button "Repository Analysis" [ref=e19] [cursor=pointer]:
          - img [ref=e20]
          - text: Repository Analysis
        - button "Migration Center" [ref=e24] [cursor=pointer]:
          - img [ref=e25]
          - text: Migration Center
          - img [ref=e30]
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
            - heading "Universal Polyglot Migration Center" [level=2] [ref=e73]:
              - img [ref=e74]
              - text: Universal Polyglot Migration Center
            - paragraph [ref=e79]: Upgrades code logic, fixes build/runtime errors, resolves deprecations, and automatically heals dependencies across Java, Node, Python, .NET, and Rust.
            - generic [ref=e81]: "Target Project: https://github.com/spring-projects/spring-petclinic"
            - generic [ref=e82]:
              - generic [ref=e83]:
                - generic [ref=e84]: Select Target Java Version
                - generic [ref=e85]:
                  - generic [ref=e86] [cursor=pointer]:
                    - generic [ref=e87]: Java 11
                    - generic [ref=e88]: (Older LTS)
                  - generic [ref=e89] [cursor=pointer]:
                    - generic [ref=e90]: Java 17
                    - generic [ref=e91]: (LTS Baseline)
                  - generic [ref=e92] [cursor=pointer]:
                    - generic [ref=e93]: Java 21
                    - generic [ref=e94]: (Virtual Threads)
                  - generic [ref=e95] [cursor=pointer]:
                    - generic [ref=e96]: Java 25
                    - generic [ref=e97]: (Next LTS)
              - button "Run Migration & Verify" [ref=e98] [cursor=pointer]:
                - img [ref=e99]
                - text: Run Migration & Verify
          - generic [ref=e101]:
            - button "Migration History" [ref=e102] [cursor=pointer]:
              - img [ref=e104]
              - generic [ref=e107]: Migration History
            - button "Build Check & Verification" [ref=e108] [cursor=pointer]:
              - img [ref=e110]
              - generic [ref=e113]: Build Check & Verification
            - button "Audit Reports" [ref=e114] [cursor=pointer]:
              - img [ref=e116]
              - generic [ref=e119]: Audit Reports
            - button "LLM Execution Log" [ref=e120] [cursor=pointer]:
              - img [ref=e122]
              - generic [ref=e125]: LLM Execution Log
          - generic [ref=e127]:
            - heading "Migration History" [level=3] [ref=e128]:
              - img [ref=e129]
              - text: Migration History
            - generic [ref=e132]: No migrations have been run yet.
          - generic [ref=e133]:
            - heading "Audit Reports" [level=3] [ref=e134]
            - generic [ref=e135]:
              - link "Download PDF Report" [ref=e136] [cursor=pointer]:
                - /url: http://localhost:8000/api/report/migration
                - img [ref=e137]
                - text: Download PDF Report
              - button "View Migration Report" [ref=e140] [cursor=pointer]
    - button [ref=e141] [cursor=pointer]:
      - img [ref=e143]
    - generic [ref=e145]:
      - generic [ref=e146]:
        - generic [ref=e147]:
          - img [ref=e149]
          - generic [ref=e152]:
            - heading "AI Migration Chatbot" [level=3] [ref=e153]: AI Migration Chatbot
            - generic [ref=e157]:
              - img [ref=e158]
              - text: RAG Knowledge Enabled
        - generic [ref=e161]:
          - button "Clear conversation" [ref=e162] [cursor=pointer]:
            - img [ref=e163]
          - button [ref=e166] [cursor=pointer]:
            - img [ref=e167]
      - generic [ref=e171]:
        - img [ref=e173]
        - generic [ref=e179]: Hello! I am your AI Migration Assistant. I can help with Java 17/21 upgrades, Spring Boot 3 configurations, OpenRewrite recipes, or code conversion questions. How can I assist you today?
      - generic [ref=e180]:
        - generic [ref=e181]: Suggested Questions
        - generic [ref=e182]:
          - button "What OpenRewrite recipes are supported?" [ref=e183] [cursor=pointer]:
            - text: What OpenRewrite recipes are supported?
            - img [ref=e184]
          - button "How do I migrate to Java 21?" [ref=e187] [cursor=pointer]:
            - text: How do I migrate to Java 21?
            - img [ref=e188]
          - button "How to fix Spring Boot 3 namespace errors?" [ref=e191] [cursor=pointer]:
            - text: How to fix Spring Boot 3 namespace errors?
            - img [ref=e192]
          - button "Show Java-to-Python conversion details" [ref=e195] [cursor=pointer]:
            - text: Show Java-to-Python conversion details
            - img [ref=e196]
      - generic [ref=e199]:
        - textbox "Ask a migration question..." [ref=e200]
        - button [disabled] [ref=e201]:
          - img [ref=e202]
  - generic [ref=e205]: "0"
```