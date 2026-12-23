# 🧪 Testing ShieldBlocker-V8

Follow the instructions below to verify that the extension is working correctly.

---

## 🤖 Automated Checks

Requires Node.js ≥ 20.19.

```powershell
npm install
npm run test:coverage  # Same tests with coverage report
npm test               # 36 Jest unit tests for storage.js, utils/matcher.js, and utils/domains.js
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

2. Confirm the global badge shows **ACTIVE** and the current-site card shows `Ads are blocked on <hostname>`

3. Click **Allow Ads on This Site** — the site is added to the allowlist, its status changes to `Ads are allowed on <hostname>`, and the button becomes **Enable Ad Blocking Here**

4. Reload the page to confirm ad blocking is disabled on that site

5. Toggle the **Ad & Tracker Protection** switch off — the badge changes to **PAUSED**, and the site status indicates ad blocking is paused globally

6. Toggle the switch back on to restore ad blocking

7. Remove a site from the allowlist using its **Remove** button

8. Open the popup on a restricted page (`chrome://`, `edge://`, `about:`) — the site toggle should be disabled and status should read `Not available on this page.`

---

## ✅ Step 5: Verify Site Blocker

1. Open the popup and enter a website in **Site Blocker** (e.g. `example.com` or `https://www.example.com/path`) and click **Block**
   - Invalid input (e.g. `not a domain`, `ftp://...`) shows an inline validation error
   - A valid entry is normalized (`example.com`) and appears in **Blocked Sites**, and the count pill increments
2. Visit `https://example.com` — the browser should redirect to the ShieldBlocker **This site is blocked** page
3. Click **Go back** — you return to the previous page
4. Visit the blocked site again and click **Unblock & continue** — the site is removed from the list and the page loads
5. Re-add the site, then click **Manage blocked sites** on the blocked page — the popup opens in a new tab
6. Open the popup on that site and click **Block current site** — the active hostname is added to the list
7. Block a site that is also on the ad allowlist — it is removed from **Allowed Sites** and blocked completely
8. Block a parent domain (e.g. `example.com`) and visit a subdomain (e.g. `news.example.com`) — it should also be blocked
9. Remove a blocked site with its **Remove** button and confirm the site loads again
10. Reload the extension (or restart the browser) and confirm persisted blocked sites still redirect

---

## ✅ Step 6: Verify Error Handling

If the background service worker cannot be reached, the popup shows an error banner with a failure message instead of silently hanging.

> ℹ️ A persistent blocked-request counter is not implemented yet — it is planned under the Roadmap in `README.md` and requires the `declarativeNetRequestFeedback` permission.
