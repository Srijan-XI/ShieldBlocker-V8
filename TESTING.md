# 🧪 Testing ShieldBlocker-V8

Follow the instructions below to verify that the extension is working correctly.

---

## 🤖 Automated Checks

Requires Node.js ≥ 20.19.

```powershell
npm install
npm test               # 23 Jest unit tests for storage.js and utils/matcher.js
npm run test:coverage  # Same tests with coverage report
npm run lint           # ESLint v10 flat config
```

The Go generator can be checked separately with `go vet ./...` and `go build ./...` from the `go/` directory (Go `1.26+`).

---

## ✅ Step 1: Visit an Ad-Heavy Site

Try loading any of the following websites:

- https://timesofindia.indiatimes.com
- https://cricbuzz.com
- https://weather.com
- Any blog or news site with banner or sidebar ads

---

## ✅ Step 2: Open Dev Tools to Monitor Network Requests

1. Press `F12` or right-click → **Inspect**

2. Go to the **Network** tab

3. Reload the page

4. You should observe:
   - Fewer requests to known ad domains (e.g., `doubleclick.net`, `googlesyndication`)
   - Blocked requests shown in **red** (Chrome)

---

## ✅ Step 3: Visual Ads Hidden

1. Observe the layout of the page

2. Ads should either not load or be visually hidden (via injected CSS)

---

## ✅ Step 4: Use Popup UI

1. Click the ShieldBlocker-V8 icon in the toolbar

2. Confirm the global badge shows **ACTIVE** and the site status shows `Blocking is ON on <hostname>`

3. Click **Disable Blocking Here** — the site is added to the allowlist, its status changes to `Blocking is OFF`, and the button becomes **Enable Blocking Here**

4. Reload the page to confirm blocking is disabled on that site

5. Click **Pause Global** — the badge changes to **OFF**, the button becomes **Resume Global**, and site status shows `Blocking paused globally`

6. Click **Resume Global** to restore blocking

7. Remove a site from the allowlist using its **Remove** button

8. Open the popup on a restricted page (`chrome://`, `edge://`, `about:`) — the site toggle should be disabled and status should read `Not available on this page.`

---

## ✅ Step 5: Verify Error Handling

If the background service worker cannot be reached, the popup shows an error banner with a failure message instead of silently hanging.

> ℹ️ A persistent blocked-request counter is not implemented yet — it is planned under the Roadmap in `README.md` and requires the `declarativeNetRequestFeedback` permission.
