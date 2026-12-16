# Sankranti Sangamam 2027 · festival site, payments and feast coupons

Live at https://sankrantisangamam2027.vercel.app (repo `saba2103/sankrantisangamam2027`, renamed from `pongal-test` and `sankrati-sangamam-2027`; Vercel deploys `main`).

## What's where

| Path | What |
|---|---|
| `/` (`index.html`, `content/site.js`, `assets/`) | Ancy's festival site. **All text and settings live in `content/site.js`.** Ancy's full notes: `docs/HANDOFF-ancy.md` (ignore its Netlify steps: the site is on Vercel now). |
| `/pay`, `/contribute`, `/status`, `/admin`, `/scan` | Feast coupons, contributions, payment desk and the dining-entry scanner (details below), styled to match the site. |
| `backend/registrations-sheet.gs`, `backend/Sangamam-registrations.xlsx` | Google Sheet + Apps Script that saves the 9 event sign-up forms (setup: `docs/HANDOFF-ancy.md` section 4). |

## Go-live switches

1. **Sign-up forms:** set up the Google Sheet and Apps Script, then put the `/exec` URL in `content/site.js` → `forms.endpoint`. Until then every form says "Registrations open soon".
2. **Payments:** in `config.js` set the committee's `upiId`, `payeeName` and `contributionChips` (`[0, 500, 1000, 1500]`); in Vercel set `MEAL_PRICE=399`, `TEEN_PRICE=199` and `MIN_CONTRIBUTION=200`, then redeploy.
3. **Turn the buttons on:** in `content/site.js` set `contribution.payPage.live: true`. "Contribute now" then opens `/contribute`, and the feast's "Count me in for lunch" opens `/pay` (via `registration.payUrl`).

The feast is ₹399 for ages 19 and up (`MEAL_PRICE`) and ₹199 for ages 11 to 18 (`TEEN_PRICE`, `teens` on the booking); kids aged 10 and under are free but counted on the coupon (`kids` on the booking), so the scanner admits the whole family.

---

# Payments, feast coupons and scanner

## Pages

| Page | Who | What it does |
|---|---|---|
| `/contribute` (same `pay.html`) | Residents | Contribution only: no meals, contribution required. `/pay` stays for lunch coupons with an optional contribution. |
| `pay.html` | Residents | Door, name, optional WhatsApp, lunch coupons (count) and festival contribution. "Continue to pay" saves a **waiting** booking then opens the UPI app chooser (Android), GPay/PhonePe/Paytm buttons (iPhone) or a QR (desktop), with amount and note filled in. The page keeps checking and jumps to the ticket as soon as the payment is confirmed. |
| `status.html` | Residents | Their booking page (private link, also reached from the WhatsApp `/t/` link). "Booking received" card (no QR) until paid, then the ticket image. The ticket downloads automatically once, plus **Download ticket** and **Share**. |
| `admin.html` | Payment desk (admin PIN) | All bookings, totals, search by door, name, ref, amount. **Mark paid** opens WhatsApp with the ticket message; **Remind** for unpaid ones; cancel / undo. Activity log, CSV export. |
| `scan.html` | Dining entry volunteers (scanner PIN) | Camera scan. Checks the signature, shows name, door, meals paid / used / left, **Admit N** (defaults to all left). Rescan shows "Already used" with the time. **Search flat** tab is the manual fallback: paid vs used meals, Approve, logged with time and volunteer name. |

The QR on the coupon holds only `PGL1.<ref>.<meals>.<signature>` (HMAC-SHA256 with a secret kept on the server), never the person's details. Edited or made-up codes are rejected.

## How a booking flows (desk confirms, ticket on WhatsApp, free)

1. **Resident books** (door, name, WhatsApp number, meals, contribution) and taps **Continue to pay**. The booking is saved as **waiting** at that moment, before any money moves. The UPI app opens with amount and note filled in.
2. **Back from the UPI app** the page asks *Did your payment go through?*
   - **It failed or I cancelled** shows "no money is taken if it fails, try again".
   - **Yes, I've paid** opens the booking page: "Thank you! We'll verify your payment and share your lunch coupon with you on WhatsApp shortly", with a card (name, door, meals, "Verifying your payment · not valid for entry", no QR). It shows the WhatsApp number the ticket will go to, with **Wrong number? Change it**.
   The website cannot tell whether a UPI payment worked (UPI apps do not report back), so nothing with a QR is shown until the desk confirms.
3. **Payment desk** (`/admin`) matches credits in the bank app by amount and name (search works on door, name, ref and amount) and taps **Mark paid**. WhatsApp opens on the desk phone with a personal message to that resident, already typed:
   > Vanakkam Ravi! 🌾 Your payment is confirmed. Your Sankranti lunch coupon for house C027 (2 meals) is coming next in this chat…
   Two taps: **1 · Open chat** (wa.me, message typed in, tap send) puts their chat at the top; **2 · Share coupon image** opens the phone share menu with the coupon, pick WhatsApp and that chat. On a laptop step 2 copies the image to paste with Ctrl+V. Rows show **Send ticket / Sent ✓** so nobody is missed. (`/t/REF-KEY` links also work and preview the ticket image, if ever needed.)
4. **Never paid?** Waiting rows show "says paid" or "has not said paid", and a **Remind** button that opens WhatsApp with "we haven't received your payment… pay here: link… or reply with your UPI ref". Before entries close, remind or cancel whatever is still waiting.

Only paid bookings scan at the dining entry, so a failed or abandoned payment never becomes a working ticket.

Messages go from the desk's own WhatsApp, one at a time with a tap, so there is no ban risk and no Meta setup.

## Optional extras (off unless configured)

- **Automatic matching from bank alerts:** `POST /api/pgl?sms=SMS_KEY` with `{"text": "<bank credit SMS or email>"}` marks the matching waiting booking paid (the note, then the one booking with that amount started in the last 30 minutes). Feed it with the *SMS to URL Forwarder* Android app or `backend/gmail-alerts.gs`. Many banks send no SMS for small UPI credits (HDFC: none at ₹500 or less from 1 Jan 2027) and most omit the note, so test with your bank first.
- **WhatsApp Cloud API bot** (`WA_TOKEN`, `WA_PHONE_ID`, `WA_VERIFY`, `config.js whatsappBot`): residents tap "Send to my WhatsApp" and a committee number replies with the ticket image. Needs a Meta developer app and a spare SIM; replies are free up to 1,000 a month.

## Try it on your laptop (needs Node.js)

From the repo folder run `node dev/server.js` and open http://localhost:8787/ (festival site) or http://localhost:8787/pay. Admin PIN `1111`, scanner PIN `2222`. To fake a bank SMS: `curl -X POST 'localhost:8787/api?sms=sms' -d '{"text":"Rs.500.37 credited to a/c XX1234 by VPA x@y UPI Ref 434512345678"}'`. Test data is saved in `dev/test-data.json` (delete it to start fresh). The camera only works on `localhost` or HTTPS, so test the scanner on a phone after hosting.

## Hosting on Vercel (current setup)

The pages are static; `api/pgl.js` is the backend (a Vercel function) and stores bookings in Upstash Redis (free tier).

1. Vercel project > **Storage** > Create > **Upstash for Redis** (free) > connect to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Vercel project > **Settings > Environment Variables**:
   - `ADMIN_KEY` payment desk PIN, `SCANNER_KEY` volunteer PIN
   - `SECRET` long random text (signs the coupon QR codes; never change it once coupons go out)
   - `MEAL_PRICE` rupees per meal (`1` for the test), `MIN_CONTRIBUTION` (`1` for the test)
   - Optional extras: `SMS_KEY`, `MATCH_MINUTES`, `WA_TOKEN`, `WA_PHONE_ID`, `WA_VERIFY`, `WA_CAPTION`, `MEAL_DETAIL`
3. Redeploy. Open `/pay`, `/contribute`, `/admin`, `/scan`.

Admin has two tabs: **Coupons** (bookings with meals, coupon amount only) and **Contributions** (contribution amounts only). A booking paid together shows in both with "paid together · bank amount"; marking it paid in either tab marks both. Coupons send the coupon image, contributions send the thank-you creative.

`config.js` holds the UPI ID shown to residents. It is set to a personal UPI ID for the ₹1 trial: switch it to the committee's merchant UPI ID before going live.

## Alternative backend: Google Sheet (free)

Use this instead of Vercel + Redis if you want bookings to land in a Google Sheet. Set `apiUrl` in `config.js` to the Apps Script `/exec` URL.

1. **Backend: Google Sheet + Apps Script** (in the committee's Google account)
   - New Google Sheet, then Extensions > Apps Script.
   - Paste `backend/Code.gs` into Code.gs. Add a file `core.gs` and paste `backend/core.js`.
   - Project Settings > Script properties: `ADMIN_KEY`, `SCANNER_KEY` (the PINs), `MEAL_PRICE` (e.g. 250). Optional: `MIN_CONTRIBUTION`, `MAX_MEALS`, `EVENT_CODE`.
   - Run `setup` once (creates Orders and Log tabs and a random `SECRET`). Allow access.
   - Deploy > New deployment > Web app, Execute as **Me**, Who has access **Anyone**. Copy the `/exec` URL.
2. **Settings:** in `config.js` set `apiUrl` to that URL and `upiId` / `payeeName` to the verified account.

## Things to know

- **UPI ID:** `config.js` still has a personal test UPI ID. Use a merchant/business UPI ID (free from GPay for Business, PhonePe Business, Paytm Business). Some apps limit or block prefilled-amount links to personal UPI IDs.
- **Matching payments:** the desk matches credits in the bank app. No screenshots.
- **Do not change** `SECRET` after coupons go out, or every issued coupon stops scanning.
- The Sheet is the record. Avoid editing the Orders tab by hand while the desk is working; use the admin page.
