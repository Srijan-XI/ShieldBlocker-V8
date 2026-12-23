# 🛡️ ShieldBlocker-V8

**ShieldBlocker-V8** is a lightweight, cross-browser (Chrome and Firefox) ad blocker powered by WebExtension APIs. It blocks intrusive ads using static filter rules, lets you allow ads per site, and includes a built-in Site Blocker that can completely block chosen websites.

> Built as an intermediate-level extension — more powerful than beginner demos, yet lighter than full-featured solutions like uBlock Origin.

**Current version:** `1.9.0`

---

## 🚀 Features

- ✅ Block ads using static filter lists (via `declarativeNetRequest`)
- ✅ 15 targeted rules covering Google Syndication, DoubleClick, AppNexus, Amazon Ads, Taboola, Outbrain, and more
- ✅ Inject CSS to hide visual ads from the DOM at `document_start` (no ad flash)
- ✅ `MutationObserver` style guard prevents SPAs from stripping injected CSS
- ✅ Modern popup UI with toggle switch, status pills, cards, and dark mode support
- ✅ Global pause/resume for all ad blocking
- ✅ Persistent allowlist with in-popup management and removal buttons
- ✅ Dynamic `declarativeNetRequest` allow rules (priority 2) sync when allowlist changes
- ✅ **Site Blocker** — add any website/domain in the popup and block it completely
- ✅ Blocked-site visits redirect to a dedicated blocked page with “Go back”, “Unblock & continue”, and blocklist management
- ✅ Domain input normalization (`https://www.Example.com/path` → `example.com`) and subdomain blocking
- ✅ Dynamic site-blocker redirect rules (priority 3) persisted across restarts and re-synced on startup
- ✅ Error banner in popup when service worker is unavailable
- ✅ `chrome://` / `edge://` page guard — site-specific controls disabled on restricted pages
- ✅ Cross-browser support (Chrome & Firefox)
- ✅ Accessible, responsive popup with dark mode support
- ✅ 36 Jest unit tests covering `storage.js`, `utils/matcher.js`, and `utils/domains.js` (Jest 30)
- ✅ ESLint v10 flat config with separate rule sets for extension, scripts, and test files

---

## 🧪 Current UX (Popup)

| Element | Purpose |
|---------|---------|
| Global badge | Shows `ACTIVE` or `PAUSED` state of the ad-blocking engine |
| Ad & Tracker Protection switch | Turns global ad blocking on/off without altering your lists |
| Current Site card | Shows current hostname, ad-block status, and allow-ads toggle |
| Site Blocker form | Enter a domain (e.g. `example.com`) and click **Block** |
| "Block current site" button | Quickly adds the active tab's hostname to the Site Blocker |
| Blocked Sites list | Scrollable list of fully blocked domains with remove buttons |
| Allowed Sites list | Scrollable list of ad-allowlisted hostnames with remove buttons |
| Error banner | Visible alert when the background service worker is unavailable |

---

## 💡 Usage

1. Open any website.
2. Click the extension icon to open the popup.
3. Use **Ad & Tracker Protection** switch to pause/resume all ad blocking.
4. Use **Allow Ads on This Site** to add the current site to the ad allowlist (ads will show again).
5. Use **Enable Ad Blocking Here** to remove it from the allowlist.
6. In **Site Blocker**, type a website (e.g. `example.com`) and click **Block** — or click **Block current site**.
7. Visits to blocked sites are redirected to the ShieldBlocker blocked page, where you can go back or unblock the site.
8. Remove any site from either list via its **Remove** button.

Blocking CSS is injected only when Global Blocking is active AND the site is not allowlisted. Site Blocker takes precedence and blocks the website completely regardless of ad-blocking settings.

---

## 🔄 Roadmap Ideas

- Blocked request counter (requires `declarativeNetRequestFeedback` permission)
- Import/export allowlist
- Sync storage option
- Remote rule list update with signature verification
- Rule tester UI for pattern debugging

---

## ♿ Accessibility Notes

- All dynamic status elements use `aria-live="polite"` for screen reader announcements.
- Buttons expose their pressed state via `aria-pressed`, and the protection switch is labelled.
- Color contrast follows WCAG AA in both light and dark modes.
- Motion respects `prefers-reduced-motion`.

---

## 🛠 Development

Load the extension unpacked:

**Chrome:**
1. `chrome://extensions` → Enable Developer Mode.
2. Click "Load unpacked" and select the project folder.

**Firefox (temporary add-on):**
1. `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on" and select `manifest.json`.

### Available npm Scripts

Requires Node.js ≥ 20.19 (ESLint 10 requirement). The extension itself has no runtime npm dependencies.

```powershell
npm install            # Install dev tooling (ESLint 10, Jest 30)
npm test               # Run all 36 Jest unit tests
npm run test:coverage  # Run tests with coverage report
npm run lint           # Lint with ESLint v10 flat config
npm run lint:fix       # Auto-fix linting issues
npm run generate:rules # Generate blocklist from dataset (400 rules)
```

Tooling versions are kept current: ESLint `^10.17.0`, Jest `^30.5.2`, and npm `overrides` pin patched `glob` / `minimatch` releases so `npm audit` reports zero vulnerabilities. The Go module targets Go `1.26` (see below).

---

## 🧩 Tech Notes

- Global state key: `globalEnabled` (boolean, defaults to `true`).
- Allowlist key: `allowlist` (array of hostnames).
- Site Blocker keys: `blockedSites` (array of normalized hostnames) and `blockedSiteRuleIds` (stable dynamic rule ID map starting at 10000).
- Rule ID map key: `hostnameRuleIds` (object, maps hostname → persistent dynamic rule ID starting at 9000).
- Popup obtains consolidated state via background message `GET_STATE`.
- Content script runs at `document_start`, redirects blocked sites to `blocked/blocked.html`, and checks `globalEnabled`/allowlist before injecting ad-hiding CSS.
- Dynamic allow rules use `requestDomains` with priority `2`; site-blocker redirect rules use priority `3` and `main_frame` resource type.
- `refreshDomainRules` is called on every `TOGGLE_SITE` message; `refreshBlockedSiteRule` runs on add/remove and `syncBlockedSiteRules` re-applies persisted blocks on install/startup.
- `utils/domains.js` normalizes domains from raw URLs/inputs (strips `www.`) and matches subdomains via `isSiteBlocked`.
- Generated rulesets are managed dynamically at runtime; there is no always-disabled static entry in `manifest.json`.
- `utils/matcher.js` caches compiled `RegExp` objects in a `Map`; call `matcher.clearCache()` to reset between tests.

---

## 🧪 Dataset-Driven Rule Generation

The `dataset/` folder contains source metadata for many public filter/host lists:

- `Add_Block_data.csv`: CSV with columns including `tagIds`, `primaryViewUrl` referencing raw list URLs.
- `response.json`: Expanded JSON version of the same dataset.

### Script
Run the generation script to create a simplified blocklist from selected remote lists:

```powershell
npm run generate:rules
# or with a custom limit:
node scripts/generate-blocklist.js 800
```

Rules are emitted in `||domain^` `urlFilter` format. A 4-worker concurrency pool with exponential-backoff retries is used for resilient fetching.

### High-Performance Go Generator (Concurrent)

For faster large-list aggregation use the Go tool (concurrent fetching, streaming CSV parsing). It lives in its own Go module (`go/`), so run it from that directory and point the input/output paths at the repository root:

```powershell
cd go
go run ./cmd/generator --csv ../dataset/Add_Block_data.csv --out ../rules/generated_blocklist_go.json --limit 800 --c 12
```

Requires Go `1.26+`. With the flags above, output is written to `rules/generated_blocklist_go.json`. Adjust flags:

| Flag | Description | Default |
|------|-------------|---------|
| `--csv` | Path to dataset CSV (relative to `go/`) | `dataset/Add_Block_data.csv` |
| `--limit` | Max domains/rules | 400 |
| `--c` | Concurrent fetch workers | 10 |
| `--timeout` | Per-request timeout | 12s |
| `--out` | Output file path (relative to `go/`) | `rules/generated_blocklist_go.json` |
| `--api` | Run HTTP server instead of one-shot | false |

Start API server (dynamic on-demand rule generation):

```powershell
cd go
go run ./cmd/generator --api --csv ../dataset/Add_Block_data.csv
```

Endpoints:
- `GET /health` → `ok`
- `GET /generate?limit=500` → JSON array of MV3 rules

To enable the generated ruleset at runtime:

```javascript
chrome.declarativeNetRequest.updateEnabledRulesets({
  enableRulesetIds: ['generated_ruleset'],
});
```

Performance characteristics:
- Streaming CSV parsing avoids loading the entire dataset into memory.
- Go generator defaults to 10 concurrent workers; Node.js generator uses a 4-worker concurrency pool with exponential-backoff retries — both prevent network saturation.
- Domain extraction handles hosts-file, ABP, cosmetic filter, and generic patterns.
- Deduplication occurs before rule object creation.

### Caveats
- Remote fetches rely on public HTTPS; failures are silently skipped.
- Rule IDs start at 1000 for the Node.js generated set and at 2000 for the Go generated set; avoid collisions if adding more.
- Not all extracted domains guarantee ad relevance; post-filter manually for precision.
- Respect original list licenses before distributing combined output.

---

## 🔐 Privacy

Only the hostnames you add to the allowlist or Site Blocker are stored locally. No telemetry is sent.

---

## 📁 Project Structure

```plaintext
ShieldBlocker-V8/
│
├── manifest.json                  # Manifest V3 (Chrome + Firefox support)
├── background.js                  # Service worker: blocking rules, message handlers
├── content.js                     # Site-block redirect fallback + ad-hiding CSS at document_start
├── storage.js                     # chrome.storage helpers (allowlist, global state, blocked sites)
├── eslint.config.js               # ESLint v10 flat config
├── package.json                   # npm scripts: test, lint, generate:rules
├── utils/
│   ├── domains.js                 # Domain normalization + blocked-site matching
│   └── matcher.js                 # Wildcard URL matcher with RegExp cache
├── rules/
│   ├── blocklist.json             # 15 static MV3 block rules
│   ├── allowlist.json             # Starter allowlist
│   └── generated_blocklist.json   # Output of rule generators (optional)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── blocked/
│   ├── blocked.html               # Full-page “Site Blocked” screen
│   ├── blocked.js                 # Go back / unblock & continue / manage
│   └── blocked.css
├── tests/
│   ├── storage.test.js            # Jest tests for storage.js
│   ├── matcher.test.js            # Jest tests for utils/matcher.js
│   └── domains.test.js            # Jest tests for utils/domains.js
├── scripts/
│   └── generate-blocklist.js      # Node.js MV3 rule generator
├── dataset/
│   ├── Add_Block_data.csv         # Filter list metadata (tagIds, URLs)
│   └── response.json              # Expanded JSON version of the dataset
├── go/
│   ├── go.mod
│   ├── cmd/generator/main.go      # Go CLI / API server entry point
│   └── internal/
│       ├── extract/domains.go     # Domain extraction logic
│       └── fetch/worker.go        # Concurrent fetch worker pool
└── demo/
    ├── index.html                 # Standalone demo page
    ├── app.js
    └── style.css

---

## 📄 License

Released under the [MIT License](LICENSE).
