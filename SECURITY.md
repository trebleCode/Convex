# Security Policy

## Threat Model & Local-First Guarantees

Convex executes entirely client-side from local static files (`file://` or static origin) with zero network communication, zero telemetry, and zero third-party extension APIs.

- **Untrusted Inputs:** Media metadata, filenames, `.convex.json` project files, `.convex.zip` portable archives, and cross-window `BroadcastChannel` messages are treated as untrusted.
- **XSS Prevention:** All untrusted strings are rendered via `textContent` and validated DOM helpers (`src/core/events.js`). `eval`, `new Function`, and unsafe HTML injection are prohibited.
- **ZIP Archive Hardening:** `src/studio/project-schema.js` enforces path-traversal rejection (`..`, absolute paths, drive letters, backslashes, NUL bytes), symlink rejection, duplicate-entry rejection, entry-count caps (64), size caps (50 MB/entry, 100 MB total), and compression-ratio checks.
- **Diagnostics:** Diagnostic logs remain local and are exported only when explicitly triggered by the user.

## Reporting

Because Convex has no server or online endpoint, security issues should be reported through the project repository's official offline/issue channel maintained by the distributor.
