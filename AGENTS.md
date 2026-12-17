# Project context for AI agents · Sankranti Sangamam 2027

Read this first. It is the full handoff for continuing the build (written 16 Dec 2026, when work moved from Claude Code to another AI IDE). `README.md` has setup detail; `docs/HANDOFF-ancy.md` has the designer's notes (ignore its Netlify steps).

## 1. What this is

- **Event:** Sankranti Sangamam 2027, a two-day harvest festival for one apartment community (Assetz Canvas & Cove, Bengaluru). **Sat 9 Jan and Sun 10 Jan 2027.** Multi-tradition (Pongal, Sankranti, Lohri, Bhogi…), tagline "Many traditions. One community."
- **Owner:** Saba (GitHub `saba2103`) runs the digital side for the volunteer committee. **Ancy** is the designer; her design is the site. Zero budget: free tiers only, no payment gateway, no paid WhatsApp.
- **Users:** residents, almost all on phones. Always test at phone width (~390px) first.
- **Live site:** https://sankrantisangamam2027.vercel.app (Vercel auto-deploys `main`). Repo was renamed twice (`pongal-test` → `sankrati-sangamam-2027` → `sankrantisangamam2027`); absolute URLs (og:image, canonical) in `index.html` and `pay.html` must match the current domain.

## 2. Architecture

Plain static HTML/CSS/JS, **no framework, no build step**. One serverless function.

| Path | What |
|---|---|
| `index.html` + `content/site.js` + `assets/` | Ancy's festival site (home). **All text and settings live in `content/site.js`**: events (9 sign-up events + feast), schedule, contacts (`events[].pocs`), menu, fund/contribution copy, coupons carousel, announcement ribbon, stalls, gallery (`gallery.show:false`), forms endpoint. Routes are hash links: `#day-1`, `#event-<id>`, `#register-<id>`, `#schedule`, `#contacts`. |
| `assets/booking.js` | Feast booking form + pay step. Mounted on the feast event page (`/#event-feast`) and on `/contribute`. |
| `pay.html` | Serves `/contribute` (contribution only, via rewrite in `vercel.json`). Plain `/pay` redirects to `/#event-feast`. |
| `status.html` (`/status`) | Resident's private booking page: "Booking received" card (no QR) until paid, then the coupon image (download/share). |
| `admin.html` (`/admin`) | Payment desk, admin PIN. Tabs **Coupons** and **Contributions**. Search by flat/name/ref/amount, **Mark paid**, **Remind**, cancel/undo, activity log, CSV. |
| `scan.html` (`/scan`) | Dining-entry scanner, scanner PIN. Camera or "scan from photo"; verifies signature; **Admit N** of remaining meals; "Already used" on rescans; **Search flat** manual fallback with Approve, logged with volunteer name. |
| `stats.html` (`/stats`) | Public read-only visitor analytics page powered by Vercel's Web Analytics API via `GET /api/pgl?stats=1`. Omits the tracking snippet so viewing `/stats` never counts as a visit. |
| `common.js`, `config.js` | Shared helpers (`window.P`) and display settings (`window.PGL`: UPI ID, payee name, chips, display prices). |
| `api/pgl.js` | Vercel function: the whole backend. Stores in Upstash Redis. `/t/:id` rewrites here (ticket image link). |
| `backend/core.js` | Business logic shared by `api/pgl.js`, the Apps Script alternative (`backend/Code.gs`) and `dev/server.js`. **Server computes all amounts** (client prices are display only). |
| `backend/registrations-sheet.gs` | Apps Script for the 9 event sign-up forms → Google Sheet (one tab per form). Deployed; URL is `forms.endpoint` in `content/site.js`. |
| `backend/gmail-alerts.gs` | Optional bank-alert auto-match (off). |
| `chrome.js`, `chrome.css`, `kb.js` (in `assets/`) | Shared top bar/ribbon for sub-pages; keeps pinned CTA above phone keyboard. |
| `vercel.json` | `cleanUrls: true` (no `.html` in URLs), rewrites `/t/:id` and `/contribute`. |

### Payments: desk-confirmed UPI, no gateway

1. Resident books on `/#event-feast` (flat no., name, WhatsApp number, adults/teens/kids, optional contribution) or `/contribute`. Booking is saved as **waiting** before money moves.
2. UPI deep link opens with amount + note prefilled (Android chooser, iPhone GPay/PhonePe/Paytm buttons, QR on desktop). Back on the page: "Did your payment go through?"
3. The site **cannot** know if UPI succeeded. The desk checks the bank app and taps **Mark paid** in `/admin`, which opens WhatsApp (wa.me) with a personal message, then shares the coupon image (contributions get a thank-you creative instead). Free, from the desk's own phone, no Meta setup.
4. Only paid bookings scan at entry. **The UPI amount is editable by the payer, so the desk must verify the bank amount matches before Mark paid.**
5. Coupon QR holds only `PGL1.<ref>.<meals>.<HMAC>` signed with `SECRET`; no personal data. Kids are counted on the coupon so the whole family is admitted.

Saba's decisions (don't reintroduce): no UTR/screenshot entry, no instant approval, no unique-paise amounts, no WhatsApp Business/Meta setup. The SMS auto-match and Cloud API bot exist in code but stay off.

## 3. Pricing (server-side, `backend/core.js`)

- Feast: **₹399 ages 19+** (`MEAL_PRICE`), **₹199 ages 11–18** (`TEEN_PRICE`, `teens` on booking), **free 10 and under** (`kids`, still counted in `meals`).
- `amount = (meals − kids − teens) × MEAL_PRICE + teens × TEEN_PRICE + contribution`.
- Contribution: minimum **₹200** (`MIN_CONTRIBUTION`); chips in `config.js` `contributionChips: [0, 200, 500, 1000, 1500]`.
- Feast: Sat 9 Jan, 1–3 PM, event area (`config.js mealDetail`). Max 12 per booking.

## 4. Environment variables (Vercel → Settings → Environment Variables)

Names only; never commit values.

| Var | Purpose |
|---|---|
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis (added by Vercel Storage integration; any prefix is detected) |
| `ADMIN_KEY` | Payment desk PIN (`/admin`) |
| `DASHBOARD_KEY` | Read-only dashboard PIN (`/dashboard`) |
| `SCANNER_KEY` | Scanner volunteer PIN (`/scan`) |
| `SECRET` | Signs coupon QRs. **Never change it**: every issued coupon would stop scanning. |
| `MEAL_PRICE=399`, `TEEN_PRICE=199`, `MIN_CONTRIBUTION=200` | Prices |
| `UPI_ID` | Payee UPI ID for feast bookings and contributions (overrides `config.js` `upiId` when set) |
| `VERCEL_TOKEN` | Read-only Vercel access token used by `/api/pgl?stats=1` to power the public `/stats` analytics page (optional `STATS_KEY` restricts `/stats?k=` if ever desired) |
| Optional (off) | `SMS_KEY`, `MATCH_MINUTES`, `WA_TOKEN`, `WA_PHONE_ID`, `WA_VERIFY`, `WA_CAPTION`, `MEAL_DETAIL`, `MAX_MEALS`, `EVENT_CODE`, `REDIS_PREFIX` |

## 5. Run locally / deploy

- Local: `node dev/server.js` → http://localhost:8787/ (home) and `/contribute`, `/admin` (PIN `1111`), `/scan` (PIN `2222`), `/dashboard` (PIN `3333`). Data in `dev/test-data.json` (gitignored; delete to reset). Camera needs HTTPS or localhost.
- Deploy: push/merge to `main`; Vercel builds automatically. Env var changes need a redeploy.
- Saba's working style: small PRs from `main`, one change set each, merged by Saba. Check on a phone-sized viewport before opening a PR. Screenshots help Saba review.

## 6. Copy and UX rules Saba set

- Say **"flat number"**, never "house" or "door". Format: letter + 3 digits, no hyphen, e.g. `A123` (`core.js doorLabel` normalises).
- CTA labels: "Back to all events", "Register now", "Contribute", "Explore all events", "Book your feast" (no icons). Form submit labels stay per event. Sign-up success is a pop-up.
- Announcement ribbon always shows, no close button. Coupon carousel autoplays 5s. Gallery hidden until Saba says.
- Pay page shows the UPI ID only, no payee name (UPI `pn` sent as "Sankranti Sangamam").
- Fonts Fraunces (serif) + Figtree (sans); colours olive `#304333`, terra `#a45e40`, ink `#262d26`.

## 7. History (merged PRs)

1. Desk-confirmed payments; ticket shared on WhatsApp; booking-received card; reminders.
2. `/pay` vs `/contribute`; admin Coupons/Contributions tabs; contribution thank-you creative.
3. Ancy's final design as home page; pay pages restyled; feast pricing; sign-ups → Google Sheet; flat no. format A123.
4–13. Domain change, clean URLs, Ancy's ribbon + coupons, feast booked on its event page, 404 page, contacts, keyboard-safe pinned button, calendar drawings.
14. Feast menu + event contacts from committee notes.
15. Teen price ₹199 (11–18), kids ≤10 free (`teens` field, `TEEN_PRICE`).

## 8. Event sign-ups

9 forms (Bhogi, Pongal cook-off, Kids workshop, Feast, Uriadi, Harvest experience/planting, Rangoli, Kite challenge, Cultural programme/DJ performers) post to the Apps Script web app in `content/site.js forms.endpoint`, which writes rows into Saba's Google Sheet "Sankranti Sangamam 2027 · Event sign-ups" (tab per form). Script source: `backend/registrations-sheet.gs`. The site only shows success after the script confirms.

## 9. WhatsApp campaign (outside the repo)

- Posts go to the community WhatsApp group. Ancy makes creatives.
- Tracker (Google Sheet, tabs Posts + Plan): https://docs.google.com/spreadsheets/d/1PKCdFszUHc3HPdcWEZaHkEZWfPqyqATUPl-kfRSndxY/edit
- Phases: **Tease** 16 Dec · **Launch** 17–28 Dec (payments open Thu 17 Dec) · **Push** 29 Dec–6 Jan · **Event week** 7–8 Jan · **Event days** 9–10 Jan · **After** 11–15 Jan.
- Placeholder creatives (27 JPGs) were generated in the old style and still say **"Makar Sankranti 2027"**; they need rebranding to "Sankranti Sangamam 2027" (or Ancy replaces them).

## 10. Open items

- **UPI ID** in `config.js` is still Saba's personal UPI, by Saba's choice. A committee merchant UPI ID is recommended (some apps cap prefilled amounts to personal IDs). Ask Saba before changing.
- **Bookings and sign-ups close Wed 6 Jan 10 PM** (assumed, not confirmed). Before close, remind or cancel all waiting bookings.
- **Desk must verify the bank amount** on every Mark paid (UPI amount is editable).
- Campaign creatives still branded "Makar Sankranti 2027".
- Gallery hidden (`gallery.show:false`) until Saba says.

## Analytics
Vercel Web Analytics (free Hobby tier). The snippet `/_vercel/insights/script.js` is in the `<head>` of index, pay, status and 404 (not `admin`, `scan` or `stats`, so desk/committee checks never inflate numbers). Public shareable view lives at `/stats` (`stats.html` → `GET /api/pgl?stats=1`, requires `VERCEL_TOKEN` in Vercel env vars).
