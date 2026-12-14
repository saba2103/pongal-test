# Pongal payments, coupons and lunch scanner (working prototype)

Functional build only. The look borrows the festival site's colours and fonts; Ancy's final designs replace `app.css` and the coupon drawing in `common.js` (`couponCanvas`, `drawQR`).

## Pages

| Page | Who | What it does |
|---|---|---|
| `pay.html` | Residents | Door, name, optional WhatsApp, lunch coupons (count) and festival contribution. "Continue to pay" saves a **waiting** booking then opens the UPI app chooser (Android), GPay/PhonePe/Paytm buttons (iPhone) or a QR (desktop), with amount and note filled in. The page keeps checking and jumps to the ticket as soon as the payment is confirmed. |
| `status.html` | Residents | Their booking page (private link). Shows "waiting" until the payment is confirmed (checks every 4 seconds for 15 minutes), then the ticket image. The ticket downloads automatically once, plus **Download ticket**, **Share** and **Send to my WhatsApp** buttons. |
| `admin.html` | Payment desk (admin PIN) | All bookings, totals, search by door, name, ref or amount. Only the payments the bank SMS could not match need a look: **Activity log** shows each unmatched credit (amount, UTR, SMS text). Mark paid / cancel / undo stay available. CSV export. |
| `scan.html` | Dining entry volunteers (scanner PIN) | Camera scan. Checks the signature, shows name, door, meals paid / used / left, **Admit N** (defaults to all left). Rescan shows "Already used" with the time. **Search door** tab is the manual fallback: paid vs used meals, Approve, logged with time and volunteer name. |

The QR on the coupon holds only `PGL1.<ref>.<meals>.<signature>` (HMAC-SHA256 with a secret kept on the server), never the person's details. Edited or made-up codes are rejected.

## Automatic payment confirmation (free)

A UPI link gives the website no proof that someone paid. What does prove it is the bank's **credit alert SMS** on the phone of the account that receives the money. So:

1. A booking is saved as **waiting** when the resident taps "Continue to pay". Bank alerts rarely include the UPI note, but always include the amount and the 12-digit UPI ref (UTR). The server matches in this order:
   - a waiting booking where the resident already pasted that UPI ref,
   - the note, if the alert has it (`PGL K7M3`),
   - the one waiting booking with that exact amount started in the last 30 minutes (`MATCH_MINUTES`), so old abandoned bookings don't clash; if none is that recent, the one waiting booking with that amount.
   If two recent bookings share the amount, neither is guessed. Their pages show **"Paid, but no ticket after 2 minutes?"**, where the resident pastes the UPI ref from their payment app and it matches at once.
2. An Android phone that gets that account's bank SMS runs the free, open-source **SMS to URL Forwarder** app ([F-Droid](https://f-droid.org/packages/tech.bogomolov.incomingsmsgateway/) or [GitHub](https://github.com/bogkonstantin/android_income_sms_gateway_webhook/releases); not on Play Store, Play Protect may warn, choose "Install anyway").
   - Add a rule: sender `*` (or the bank's sender ID, e.g. `HDFCBK` with "regular expression" on), text filter `(?i)credited|received`.
   - URL: `https://YOUR-SITE.vercel.app/api/pgl?sms=SMS_KEY` (`SMS_KEY` = a long random text you also set in Vercel). Keep the default JSON template.
   - Allow autostart and turn off battery optimisation for the app. Tap **Test**: the Activity log should show nothing for a test message (it is not a credit), and a real ₹1 payment should mark a booking paid within seconds.
3. The server reads the amount and the UTR, ignores debits, OTPs and repeats of the same UTR, and marks the one waiting booking with that exact amount as **paid (auto)**. Anything it cannot match (wrong amount, two bookings with the same amount) goes to the Activity log as "Payment not matched" for the desk.

No Android phone on the receiving account? `backend/gmail-alerts.gs` does the same from the bank's credit alert **emails** (Google Apps Script, runs every minute, free).

Risks to know: if the phone is off or out of network, confirmations wait until it is back (the app retries). A resident who edits the amount in their UPI app lands in "not matched" and the desk fixes it by hand. Anyone with the SMS_KEY could fake a credit, so keep it secret.

## Ticket on WhatsApp (free, official)

The free way that cannot get a number banned: the resident sends the first message, and the bot answers in that chat.

- On the ticket page, **Send to my WhatsApp** opens a chat with the committee number with `Send my Sankranti lunch ticket 🎟️ K7M3-ABCD2345` typed in. The resident taps send.
- The bot (WhatsApp Cloud API, webhook = `/api/pgl`) checks the code, then replies with the ticket image and a personal caption: "Vanakkam Ravi! Here is your Sankranti lunch ticket for Door C-302: 3 meals…". Change the text with `WA_CAPTION` (placeholders `{name} {door} {meals} {ref} {detail}`; `{detail}` = `MEAL_DETAIL`).
- Replies to a message the resident sent are **service messages: 1,000 free per month per number** (Meta pricing from 1 Oct 2026). Sending a ticket without the resident writing first needs a paid **utility template** (₹0.115 each in India, needs a card on the Meta account), so it is not used.

Setup (once, about 30 minutes):
1. A phone number for the bot that is **not** on WhatsApp (a spare SIM works; you need it only to receive the verification code).
2. [developers.facebook.com](https://developers.facebook.com) > Create app > Business > add **WhatsApp**. In WhatsApp > API Setup, add the number and verify it. Note the **Phone number ID**.
3. Make a permanent token: Business settings > System users > Add (admin) > Assign the app > Generate token with `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Vercel variables: `WA_TOKEN` (that token), `WA_PHONE_ID`, `WA_VERIFY` (any text). Redeploy.
5. WhatsApp > Configuration > Webhook: URL `https://YOUR-SITE.vercel.app/api/pgl`, verify token = `WA_VERIFY`. Subscribe to **messages**.
6. `config.js`: `whatsappBot: "91XXXXXXXXXX"` (the bot number). The button then appears on ticket pages.

Avoid unofficial tools that drive a normal WhatsApp account (whatsapp-web.js, Baileys, bulk-sender apps): they break WhatsApp's terms and the number can be banned, often mid-event.

## Try it on your laptop (needs Node.js)

Set `apiUrl: ""` in `config.js`, then from the folder that contains this one run `node payments/dev/server.js` (the folder must be named `payments`) and open http://localhost:8787/payments/pay.html. Admin PIN `1111`, scanner PIN `2222`. To fake a bank SMS: `curl -X POST 'localhost:8787/api?sms=sms' -d '{"text":"Rs.500.37 credited to a/c XX1234 by VPA x@y UPI Ref 434512345678"}'`. Test data is saved in `payments/dev/test-data.json` (delete it to start fresh). The camera only works on `localhost` or HTTPS, so test the scanner on a phone after hosting.

## Hosting on Vercel (current setup)

The pages are static; `api/pgl.js` is the backend (a Vercel function) and stores bookings in Upstash Redis (free tier).

1. Vercel project > **Storage** > Create > **Upstash for Redis** (free) > connect to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Vercel project > **Settings > Environment Variables**:
   - `ADMIN_KEY` payment desk PIN, `SCANNER_KEY` volunteer PIN
   - `SECRET` long random text (signs the coupon QR codes; never change it once coupons go out)
   - `MEAL_PRICE` rupees per meal (`1` for the test), `MIN_CONTRIBUTION` (`1` for the test)
   - `SMS_KEY` long random text for the SMS forwarder (see Automatic payment confirmation)
   - Optional WhatsApp bot: `WA_TOKEN`, `WA_PHONE_ID`, `WA_VERIFY`, `WA_CAPTION`, `MEAL_DETAIL`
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
- **Matching payments:** automatic from the bank SMS (see above). The desk only handles what lands in "Payment not matched". Residents don't send screenshots or UTRs.
- **Do not change** `SECRET` after coupons go out, or every issued coupon stops scanning.
- The Sheet is the record. Avoid editing the Orders tab by hand while the desk is working; use the admin page.
