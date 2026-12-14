# Pongal payments, coupons and lunch scanner (working prototype)

Functional build only. The look borrows the festival site's colours and fonts; Ancy's final designs replace `app.css` and the coupon drawing in `common.js` (`couponCanvas`, `drawQR`).

## Pages

| Page | Who | What it does |
|---|---|---|
| `pay.html` | Residents | Door, name, optional WhatsApp, lunch coupons (count) and festival contribution. "Continue to pay" saves a **waiting** booking, then opens the UPI app chooser (Android), GPay/PhonePe/Paytm buttons (iPhone) or a QR (desktop), with amount and note filled in. Note looks like `PGL K7M3 C-302 Ravi`. |
| `status.html` | Residents | Their booking page (private link). Shows "waiting" until the desk confirms, then the coupon image with Save and Share. |
| `admin.html` | Payment desk (admin PIN) | All bookings, totals, search by door, name, ref or amount. Mark paid / cancel / undo. On paid: coupon image, Share, Download, WhatsApp message with the booking link. CSV export. |
| `scan.html` | Dining entry volunteers (scanner PIN) | Camera scan. Checks the signature, shows name, door, meals paid / used / left, **Admit N** (defaults to all left). Rescan shows "Already used" with the time. **Search door** tab is the manual fallback: paid vs used meals, Approve, logged with time and volunteer name. |

The QR on the coupon holds only `PGL1.<ref>.<meals>.<signature>` (HMAC-SHA256 with a secret kept on the server), never the person's details. Edited or made-up codes are rejected.

## Try it on your laptop (needs Node.js)

Set `apiUrl: ""` in `config.js`, then from the folder that contains this one run `node payments/dev/server.js` (the folder must be named `payments`) and open http://localhost:8787/payments/pay.html. Admin PIN `1111`, scanner PIN `2222`. Test data is saved in `payments/dev/test-data.json` (delete it to start fresh). The camera only works on `localhost` or HTTPS, so test the scanner on a phone after hosting.

## Hosting on Vercel (current setup)

The pages are static; `api/pgl.js` is the backend (a Vercel function) and stores bookings in Upstash Redis (free tier).

1. Vercel project > **Storage** > Create > **Upstash for Redis** (free) > connect to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Vercel project > **Settings > Environment Variables**:
   - `ADMIN_KEY` payment desk PIN, `SCANNER_KEY` volunteer PIN
   - `SECRET` long random text (signs the coupon QR codes; never change it once coupons go out)
   - `MEAL_PRICE` rupees per meal (`1` for the test), `MIN_CONTRIBUTION` (`1` for the test)
3. Redeploy. Open `/pay.html`, `/admin.html`, `/scan.html`.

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

- **UPI ID:** `pongal-test@upi` is a placeholder. Use a merchant/business UPI ID (free from GPay for Business, PhonePe Business, Paytm Business). Some apps limit or block prefilled-amount links to personal UPI IDs.
- **Matching payments:** the desk matches each credit in the bank app by amount and the note (it starts with the 4-character ref). Residents don't send screenshots or UTRs.
- **Do not change** `SECRET` after coupons go out, or every issued coupon stops scanning.
- The Sheet is the record. Avoid editing the Orders tab by hand while the desk is working; use the admin page.
