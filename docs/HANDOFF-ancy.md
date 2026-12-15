# Sankranti Sangamam 2027 · Website handoff

Updated 15 December 2026. Festival: Sat 9 and Sun 10 January 2027, Assetz Canvas & Cove, Bengaluru.

## 1. Where things stand

**Done and checked**
- The full site, phone first, with desktop too. It covers 9 events across 2 days, the schedule, Contacts, the festival fund, stalls, the gallery and the footer.
- Final check on 15 Dec. On phone, desktop and reduced-motion settings there were no errors, missing files or placeholder text, and no sideways scrolling. All 9 sign-up pop-ups open.
- Contacts: 12 in-charges have numbers, all shared with their consent. Everyone else is listed by name only.
- Link preview image, tab icon and home-screen icon.

**Left to do (backend)**
1. **Registrations:** connect the Google Sheet so the 9 forms can take sign-ups (section 4). Until then every form says "Registrations open soon" and can't be sent.
2. **Hosting:** put the site on Netlify and share that link (section 3). The claude.ai preview link may block form sending.
3. **Payments:** switch on Saba's pay page once the real UPI details are on it (section 5).

## 2. What's in this package

```
site/                  the website. Upload this folder as it is.
  index.html           page, styles and all scripts
  content/site.js      ALL text and settings: events, people, forms, fund, stalls
  assets/img/          artwork, animation frames, icons, share image
  assets/js/           smooth-scroll library (Lenis)
backend/
  apps-script.gs       the script that saves form entries to the Google Sheet
  Sangamam-registrations.xlsx   the sheet template, one tab per form
HANDOFF.md             this file
```

There's no build step, framework or server. Edit `content/site.js`, re-upload `site/`, done.

## 3. Publish the site

1. Go to https://app.netlify.com/drop and drag the `site` folder onto the page. Netlify gives you a link straight away.
2. Optional: in Netlify, rename the site (for example `sangamam2027.netlify.app`) or connect a custom domain.
3. For a rich WhatsApp preview, change the share image in `site/index.html` to the full address once you know it:
   `<meta property="og:image" content="https://YOUR-SITE-ADDRESS/assets/img/share.jpg">`
   Also add `<meta property="og:url" content="https://YOUR-SITE-ADDRESS/">`. Don't add either until the real address exists.
4. Every later change: edit, then drag the `site` folder onto the same Netlify site under Deploys.

## 4. Backend 1: Registrations (Google Sheet)

**How it works:** each form sends one entry to a Google Apps Script web app. The script writes it as a new row in the Google Sheet, on the tab named after that form. It adds new tabs and columns by itself if a question changes. The site only says "You're on the list!" after the script confirms the row was saved. Otherwise it says "Couldn't submit just now. Please try again."

**The 9 forms and their tabs**

| Event | Day | Tab in the sheet |
|---|---|---|
| Bhogi celebration | Sat | Bhogi |
| The great Pongal cook-off | Sat | Pongal cook-off |
| Kids' creative workshop | Sat | Kids workshop |
| The Sangamam feast | Sat | Feast |
| Uriadi: Pot-breaking challenge | Sat | Uriadi |
| Harvest experience: Planting | Sun | Harvest experience |
| Rangoli competition | Sun | Rangoli |
| The great kite challenge | Sun | Kite challenge |
| Cultural programme & DJ night | Sun | Performers |

**Setup, about 5 minutes.** Use the Google account the committee wants to own the sign-ups.
1. Upload `backend/Sangamam-registrations.xlsx` to Google Drive, open it, then choose File > Save as Google Sheets.
2. In that Google Sheet: Extensions > Apps Script. Delete the sample code, paste all of `backend/apps-script.gs`, and save.
3. Deploy > New deployment > type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, then allow access.
4. Copy the web app URL. It ends in `/exec`.
5. In `site/content/site.js`, set it:
   ```js
   forms: { endpoint: "https://script.google.com/macros/s/…/exec", privacy: "Only the event coordinators see your details." }
   ```
6. Re-upload `site/` to Netlify. All 9 forms are now live.

**Test before announcing:** on the Netlify link, open one event, tap Register now, send one test entry and check the row appears in the right tab. Then delete the test row.

**Good to know**
- **Privacy:** the sheet holds names, flat numbers and phone numbers. Keep it private and share it only with the coordinators. The site never shows entries to anyone.
- **Script changes:** if you change the script later, use Deploy > Manage deployments > Edit > New version. That keeps the same URL.
- **Excel copy:** to get an Excel copy any time, use File > Download > Microsoft Excel.
- **Closing a form:** set `registration.closes` on that event, for example `"2027-01-06"`. The event then shows "Registrations close Wed, 6 Jan" and the form closes itself after 11:59 PM IST that day. All are open-ended for now.
- **Changing questions:** edit that event's `form.fields` in `site.js`. A new question gets its own column automatically.
- **What the site sends:** a POST with the body `{"form": "<tab name>", "event": "<event name>", "fields": {"Question": "Answer", …}}`, sent as plain text so there's no CORS preflight. The script replies `{"ok": true}`. A hidden honeypot field filters out simple bots, and answers starting with `=`, `+`, `-` or `@` are escaped so no spreadsheet formulas can be injected.

## 5. Backend 2: Contributions (Saba's pay page)

**Now:** "Contribute now" opens a pop-up that says payment details are coming soon. It also shows "How it will work" in 3 steps and the safety line: "Check the recipient's name before paying. Never share your UPI PIN or OTP." No payment button shows yet.

**Ready behind it:** a "Continue to payment" button that opens https://pongal-test.vercel.app/contribute in a new tab. It's switched off because that site still uses ₹1 test amounts and a placeholder UPI ID.

**To go live**
1. Saba puts the committee's real UPI ID and amounts on the pay page.
2. Settle the amounts so the two sites match. The website says "Chip in ₹200 or more". Saba's draft has a ₹100 minimum and buttons for ₹500, ₹1,000 and ₹1,500.
3. In `site.js`, under `contribution.payPage`, set `live: true`. If the address changes, update `url` too. Then re-upload.

**Still to decide**
- **Feast payment:** the feast is ₹399 a person and free for kids aged 8 and under. Saba's /pay page sells lunch coupons at a placeholder ₹250. Should the feast's sign-up link to /pay once it's live?
- **Contributions contact:** no contributions contact is set. When there is one, fill `contribution.coordinator` and set `contribution.inContacts: true` to show them in Contacts.

**Hook for a custom payment UI (optional):** each time the pop-up opens, the site fires an event. Replace only what's inside `#pay-modal`. The title, close button and safety line stay.
```js
document.addEventListener('sangamam:contribute', e => {
  e.detail.container.innerHTML = '…your payment UI…';
});
```

**Rules:** only use verified payment details. Never collect bank logins, card numbers or UPI PINs. Never show a placeholder link, QR code or UPI ID.

## 6. Editing content (`site/content/site.js`)

| To change | Where |
|---|---|
| Event text, times, venue | that event's `name`, `hook`, `description`, `start`, `end`, `venue` |
| "How it works" points | the event's `how` list (`howLabel` is the heading) |
| Rangoli theme | `theme: "Harvest"` (any event can have one) |
| Add an in-charge's number | the person in `pocs` (or `teams`): `phone: "+91 98765 43210", consent: true` |
| Form questions | the event's `form.fields` |
| Countdown heading | `festival.countdown.heading` |
| Festival fund text | `contribution.appeal`, `cardLine` |
| Stall fee, size, deadline | `stalls.price`, `size`, `deadline` (each shows as its own row once filled) |
| Gallery photos | put photos in `assets/img/gallery/`, list them in `gallery.photos`, or set `gallery.show: false` to hide the section |
| Sponsorship section | `sponsorship.show: true` brings it back |

**Rules:** only publish a phone number when the person has agreed (`consent: true`). Leave anything unconfirmed as `null`. Never type a guess or a placeholder link.

## 7. Still waiting on the committee

**In-charge numbers still missing.** They appear by name only for now:
- **Pongal cook-off:** Sheela, Neha, Priyanka, Renu, Vyshnavi
- **Kids' workshop:** Roma, Shreya. This event has no number at all yet.
- **Feast:** Akshit, Dheeraj
- **Uriadi:** Chakri, Himanshu
- **Harvest experience:** Suhas
- **Rangoli:** Jitendra
- **Kite challenge:** Navjeet, Dheeraj, Aniket, Pranav, Pradeep, Rajeev
- **Cultural & DJ night:** Mounika, Rahul, Ajeesh, Ratheesh

**Content**
- **Kite challenge:** judging is still marked "(judging rules to be confirmed)".
- **Feast menu:** it lists "Peanut bar" and "Dahi chura (kite festival)". Keep them, or remove them since kite refreshments aren't decided?
- **Gallery:** shows "Photos coming soon". Add last year's photos (with permission, and parents' OK for children) or hide it.
- **Stalls:** fee, size, spots, deadline and booking form.
- **Registration deadlines:** none set.
- **Uriadi artwork:** shows men only, while the event is open to all adults.
- **Safety plans:** fire, the Uriadi swing area and kite strings. These aren't on the site; it's the committee's call whether to add notes.

## 8. Go-live checklist

- [ ] Google Sheet and Apps Script set up, `forms.endpoint` filled in
- [ ] Site uploaded to Netlify, link opened on a phone
- [ ] One test sign-up saved to the right tab, then deleted
- [ ] Share image updated to the full address (section 3)
- [ ] Payments: `payPage.live` still false, or real UPI details confirmed first
- [ ] WhatsApp preview checked by sending the link to yourself
- [ ] Quick look on an iPhone in Safari: hero, one event page, one sign-up pop-up
- [ ] Sheet shared only with coordinators

## 9. Technical notes

- **Stack:** one static page. Plain HTML, CSS and JavaScript, no framework. Lenis handles smooth scrolling. Fonts come from Google Fonts: Lora for headings, Figtree for body text, Urbanist for day labels, Anton for big dates and Poppins for the countdown digits. If the fonts don't load, system fonts take over.
- **Pages:** the home page scrolls through hand-painted scenes, one per event, animated from WebP frame sequences. Each event has its own page at `#event-<id>`. `#register-<id>` opens that event's page with its sign-up pop-up already open.
- **Pop-ups:** the schedule, Contacts, Contribute and every sign-up form use one shared `<dialog>`. It slides up from the bottom on phones and sits in the centre on desktop.
- **Motion:** the hero has a two-layer depth parallax (towers zoom out, the family zooms in) and a load-in reveal. The top-bar icon is a painted loop: kite, Pongal pot, sugarcane, sun, paddy. Phones set to reduce motion get still images and no scroll effects.
- **Countdown:** counts down in IST to the first event, Bhogi at 6:00 AM on 9 Jan. It switches to a "live" line during the festival and "That's a wrap!" afterwards.
- **Browsers:** tested in Chrome at phone and desktop sizes. Browsers without scroll-driven animations get a script fallback for the hero parallax, and the logo shrink is simply skipped. It hasn't been checked on a real iPhone yet, so give it a quick look in Safari before announcing.
