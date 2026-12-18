/* =====================================================================
   SANKRANTI SANGAMAM 2027 · SITE CONTENT
   ---------------------------------------------------------------------
   This is the ONLY file you need to edit to update the website.

   Rules
   - Leave a value as null until the committee confirms it. The site then
     shows one short "coming soon" line instead of the missing detail.
   - Never type a guess. Placeholder links, numbers or QR codes are
     never shown to residents.
   - Phone numbers: digits only with country code, e.g. "919876543210".
     A number is published only when consent is set to true.
   - registration.type:
       "form"    = has a Google Form link in url -> shows the cta button
       "walkin"  = confirmed walk-in             -> "Just turn up! No registration needed."
       "pending" = sign-up planned, link not ready -> "Sign-up details coming soon."
       "site"    = uses this site's own form (form: {...} on the event)
       "none"    = no registration
   - registration.closes = last day to register, e.g. "2027-01-06"
              (closes at 11:59 PM IST that day). Leave null for no deadline.
              Once set, the site shows "Registrations close Wed, 6 Jan" and
              closes the form automatically after that day.
   - tag    = short name in the sticky day bar, e.g. "Pongal".
   - label  = optional small line above the event name.
   - how    = short "how it works" bullet list. howLabel names it.
   - em     = the words of a heading to set in italics (must match the text exactly).
   - slots  = rounds with their own time and venue (kite challenge).
              A slot with a schedule name gets its own schedule row.
   - menu / program = optional menu and evening lineup.
   ===================================================================== */

window.SITE = {
  /* Banner pinned above the top bar on every page. show: false hides it.
     link = where tapping it goes. Change id when you post a new announcement,
     so people who closed the old one see the new one. */
  /* The two coupons in the green band (the feast and the festival fund).
     Both use one layout: heading (the em part follows on in italics),
     lead, a facts row, then the stub (big line, the line beside it, button).
     The feast's "highlight" is the gold chip in its facts row; "showVenue: false"
     leaves the venue out. "stub: green" makes the price part green (default is beige).
     Optional extras: "pill" (above the button) and "note" (under it).
     The feast's date, time and place come from its event; the fund's chips
     come from "contribution.covers" below. An optional "eyebrow" adds a small
     label above a heading. */
  coupons: {
    feast: {
      event: "feast",
      art: "assets/img/feast/15.webp",
      heading: "Leave your calorie counting",
      headingEm: "at home.",
      lead: "Regional favourites from across India, served on a banana leaf.",
      factsLabel: "Good to know",
      showVenue: false,
      highlight: "₹199 for ages 11–18 · Free for 10 & under",
      tiers: [
        { amount: "₹399", label: "Ages 19+" },
        { amount: "₹199", label: "Ages 11–18" },
        { amount: "FREE", label: "Kids 10 & under" }
      ],
      amount: "₹399",
      per: "per person",
      cta: "Book your feast",
      stub: "green"
    },
    fund: {
      art: "assets/img/pongal/15.webp",
      heading: "A little from each of us.",
      headingEm: "A lot of fun for all of us.",
      lead: "Every rupee brings us closer to a fantastic celebration.",
      factsLabel: "Here's what we're making happen",
      amount: "Chip in",
      per: "₹200 or more",
      cta: "Contribute"
    }
  },

  payments: {
    heading: "Payments",
    pocs: [{ name: "Saba", phone: "+91 85469 61441", whatsapp: null, consent: true }]
  },

  announcement: {
    show: true,
    id: "feast-2027",
    title: "Cancel your lunch plans. We've got better ones.",
    details: "9 Jan · ₹399/person · ₹199 for ages 11–18 · Kids 10 & under free",
    link: "#event-feast"
  },

  festival: {
    title: "Sankranti Sangamam 2027",
    eyebrow: "Sat 9 & Sun 10 January",      // the pill above the hero logo
    tagline: "Celebrating the harvest, together.", taglineEm: "together.",
    dateLine: "Sat 9 & Sun 10 January",
    location: "Assetz Canvas & Cove, Bengaluru",
    intro: [
      "Some of us grew up making Pongal, some flying kites, and some just waiting for the festive lunch. This time, let's do it all together!"
    ],
    dates: "9 & 10 January 2027",
    place: "Assetz Canvas & Cove",
    scheduleNote: "Timings may change. Check here for the latest updates.",
    lastUpdated: null,
    days: [
      { n: 1, date: "Saturday, 9 January", short: "Sat, 9 Jan", iso: "2027-01-09" },
      { n: 2, date: "Sunday, 10 January", short: "Sun, 10 Jan", iso: "2027-01-10" }
    ],
    // Countdown above the festival fund. It counts down (in IST) to the first
    // event on day 1, shows "live" during the festival and "done" after it.
    countdown: {
      eyebrow: "Countdown",
      heading: "Sangamam kicks off in", headingEm: "kicks off in",
      live: "Sangamam is on right now. Come join us!",
      done: "That's a wrap! Thank you for celebrating with us."
    }
  },

  /* ------------------------------------------------------------------
     OUR FESTIVAL FUND
     approved: false  -> the amount shows with a "Proposed" tag and there
                         is no payment button.
     showDraft: false -> hides the amount and shows pendingAppeal instead
                         (use this if the site goes public before approval).
     ------------------------------------------------------------------ */
  contribution: {
    approved: false,
    showDraft: true,
    appeal: "We've got Pongal to cook, kites to fly, prizes to win and a dance floor to fill. Chip in ₹200 or more and help make it all happen!",
    appealHighlight: "₹200 or more",   // these words are picked out in gold
    cardLine: "Give what feels right. Every rupee brings us closer to a fantastic celebration.",
    pendingAppeal: "We're putting the festival budget together. Contribution details will be shared shortly.",
    amount: null,              // no fixed amount shown: people give what they like
    amountNote: null,
    amountValue: null,
    deadline: null,            // e.g. "31 December 2026"
    coordinator: { name: null, phone: null, whatsapp: null, consent: false },
    payeeName: null,
    upiId: null,
    paymentLink: null,
    // The pay & contribute pages on this same site (/pay, /contribute). Keep live: false until the committee's real UPI ID and amounts are on it;
    // the button then opens it. Until then the pop-up only explains how paying will work.
    inContacts: false,        // true shows the Contributions coordinator in the Contacts pop-up again
    payPage: {
      url: "/contribute",
      live: true,
      cta: "Continue to payment",
      steps: [
        "Fill in your flat number, name and WhatsApp number, then pick an amount.",
        "Pay from any UPI app. The amount and a payment note are filled in for you.",
        "The payment desk checks it and sends you a thank-you on WhatsApp."
      ]
    },
    qrImage: null,             // e.g. "assets/img/upi-qr.png"
    confirmationForm: null,    // private form -> "I've made my contribution"
    target: null, raised: null,
    covers: [
      { title: "Bhogi & Pongal", text: "Firewood, clay pots and cooking ingredients.", icon: "pot" },
      { title: "Kids' activities", text: "Art supplies and activity materials.", icon: "palette" },
      { title: "Games & prizes", text: "Game arrangements and prizes.", icon: "trophy" },
      { title: "Culture & DJ night", text: "Stage, sound and lights.", icon: "music" }
    ]
  },

  /* ------------------------------------------------------------------
     REGISTRATION FORMS
     endpoint = the Google Apps Script web app URL (see HANDOFF.md, "Registrations"). Until it is set, forms show as a preview and cannot
     be submitted. Each form saves to its own tab in the Google Sheet.
     ------------------------------------------------------------------ */
  forms: {
    endpoint: "https://script.google.com/macros/s/AKfycbw0BqSBEIhBk21XX2JtgtxMw7Wl6nH5sbR98bgpuOAF6dk8uqhhYq1zZnuQnkFRL34s/exec",  // Google Sheet "Sankranti Sangamam 2027 · Event sign-ups" in Saba's Drive
    privacy: "Only the event coordinators see your details."
  },

  business: {
    eyebrow: "For local businesses",
    heading: "Bring your business to Sangamam", headingEm: "to Sangamam",
    lead: null   // with sponsorship on, this read: "Two ways to join in: run a stall, or sponsor the festival."
  },

  stalls: {
    eyebrow: "Book a stall",
    heading: "Got a little business going on?", headingEm: "little business",
    body: "Make something delicious, sell something lovely, or have a business the rest of us should know about? Set up a stall at Sangamam and show us what you've got. Businesses from within Canvas & Cove and outside are welcome.",
    coordinator: { name: "Monish", phone: "+91 99164 36928", whatsapp: null, consent: true },
    price: null, size: null, availability: null, deadline: null, rules: null,
    form: null,
    image: "assets/img/stalls.webp"   // the picture on the stall card
  },

  /* ------------------------------------------------------------------
     GALLERY (before the closing section)
     To add photos: put them in assets/img/gallery/ (about 1600px wide,
     JPG or WebP), then list each one below, in the order to show them.
     The first photo shows large. Only use photos people are happy to have
     online, and ask parents before posting close-ups of children.
       { src: "assets/img/gallery/pongal-01.jpg", alt: "What the photo shows", caption: "Optional short caption" },
     ------------------------------------------------------------------ */
  gallery: {
    show: false,   // hidden for now (Saba, 15 Dec). Set to true to bring the gallery back.
    eyebrow: "Gallery",
    heading: "Remember last Pongal?", headingEm: "last Pongal?",
    lead: "A look back at last year's celebrations. This year, let's make even more memories.",
    pending: "Photos coming soon",
    photos: [
      { src: "assets/img/gallery/pongal-2026-01.webp", alt: "A Happy Pongal rangoli in the courtyard, with the towers behind it" },
      { src: "assets/img/gallery/pongal-2026-02.webp", alt: "Neighbours gathered around the Pongal pot as it boils" },
      { src: "assets/img/gallery/pongal-2026-03.webp", alt: "Sugarcane arches over the courtyard path" },
      { src: "assets/img/gallery/pongal-2026-04.webp", alt: "Neighbours in festive sarees under a sugarcane arch" },
      { src: "assets/img/gallery/pongal-2026-05.webp", alt: "Friends and kids posing under the sugarcane arches" }
    ]
  },

  sponsorship: {
    show: false,   // hidden from the site for now. Set to true to bring the sponsorship card, links and contact back.
    eyebrow: "Sponsor the festival",
    heading: "Want your business in on the fun?", headingEm: "in on the fun?",
    body: [
      "We're bringing Canvas & Cove together for two days of cooking, kites, games, food and dancing. If your business would like to be part of the celebration, we'd love to hear from you.",
      "Your sponsorship helps us cover festival expenses, keep the contribution lighter on families and introduce your business to our community. We'll bring the Pongal; let's talk about what you can bring to the party."
    ],
    helper: "Sponsorship options and benefits will be shared by the committee.",
    coordinator: { name: "Monish", phone: "+91 99164 36928", whatsapp: null, consent: true },   // add his number + consent: true to show the Call button
    packages: null,
    form: null
  },

  /* ------------------------------------------------------------------
     EVENTS · in page order
     ------------------------------------------------------------------ */
  events: [
    {
      id: "bhogi", tag: "Bhogi", day: 1, start: "6:00 AM", end: "8:00 AM", scene: "bhogi",
      name: "Bhogi celebration",
      em: "Bhogi",
      hook: "Out with the old, in with the new.",
      format: "Community gathering · All ages welcome",
      venue: "Bonfire area",
      description: "Let's gather around the traditional Bhogi fire to welcome new beginnings. Come along, catch up and enjoy a little warmth on a January morning.",
      form: {
        sheet: "Bhogi", title: "Joining us at the fire?", titleEm: "at the fire?", intro: "Tell us how many of you are coming, so we can plan.",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Adults", type: "number", required: true, min: 1, max: 20, value: 1 },
          { label: "Kids", type: "number", min: 0, max: 20, value: 0 }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Count me in", helper: "Let us know you're coming, so we can plan." },
      pocs: [{ name: "Bhanu Chaitanya", phone: "+91 95660 49114", whatsapp: null, consent: true }, { name: "Chakri Reddy", phone: "+91 94944 17008", whatsapp: null, consent: true }, { name: "Sirisha", phone: "+91 96209 90660", whatsapp: null, consent: true }, { name: "Preethi", phone: "+91 63801 64638", whatsapp: null, consent: true }],
      alt: "Painted Bhogi logs that catch fire and grow into a warm bonfire as you scroll."
    },
    {
      id: "pongal", tag: "Pongal", day: 1, start: "8:30 AM", end: "10:30 AM", scene: "pongal",
      name: "The great Pongal cook-off",
      em: "Pongal cook-off",
      hook: "May the best pot win!",
      format: "Team competition · Beginners welcome",
      venue: "Bonfire area",
      description: "Think you've got the winning recipe? Or never made Pongal in your life? Either way, grab a team and get cooking!\n\nWe're going old-school with clay pots, firewood and a little friendly competition. Everyone's welcome, from kitchen legends to absolute beginners.",
      howLabel: "How it works",
      how: [
        "5 people per team.",
        "60 minutes to work your magic.",
        "Ingredients, cooking equipment, clay pots and firewood are on us.",
        "The tastiest Pongal takes the crown.",
        "No team? No problem. Register individually, and we'll help you find one."
      ],
      form: {
        sheet: "Pongal cook-off", title: "Ready to stir things up?", titleEm: "stir things up?", intro: "No team? Leave that to us.",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Registering as", type: "choice", options: ["Individual", "Team"], required: true },
          { label: "Team name", type: "text", showIf: ["Registering as", "Team"] },
          { label: "Other team members", type: "textarea", hint: "Names of up to 4 teammates", showIf: ["Registering as", "Team"] }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Join the cook-off", helper: "Register on your own or with your team." },
      pocs: [{ name: "Monisha", phone: "+91 97427 46768", whatsapp: null, consent: true }, { name: "Ancy", phone: "+91 95243 66233", whatsapp: null, consent: true }, { name: "Sheela", phone: "+91 96111 03503", whatsapp: null, consent: true }, { name: "Neha", phone: "+91 93011 98526", whatsapp: null, consent: true }, { name: "Priyanka", phone: "+91 91104 53457", whatsapp: null, consent: true }, { name: "Renu", phone: "+91 88260 64707", whatsapp: null, consent: true }, { name: "Vyshnavi", phone: "+91 83404 87901", whatsapp: null, consent: true }],
      alt: "A painted clay pot over firewood. Pongal foams up and overflows as you scroll."
    },
    {
      id: "kids", tag: "Kids", day: 1, start: "11:00 AM", end: "1:00 PM", scene: "kids",
      name: "Kids' creative workshop",
      em: "creative workshop",
      hook: "A little paint never hurt a masterpiece.",
      format: "School-led creative activity · For children",
      venue: "Clubhouse",
      description: "Let the kids get creative with a fun hands-on session led by a school team. Painting is on the plan for now, with more activity details coming soon.",
      form: {
        sheet: "Kids workshop", title: "Register your child", titleEm: "your child",
        fields: [
          { label: "Parent or guardian name", type: "text", required: true, auto: "name" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Child's name", type: "text", required: true },
          { label: "Child's age", type: "number", min: 1, max: 17 }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Register your child" },
      pocs: [{ name: "Roma", phone: "+91 91370 64407", whatsapp: null, consent: true }, { name: "Shreya", phone: "+91 63602 63265", whatsapp: null, consent: true }, { name: "Nirmala", phone: "+91 91106 45960", whatsapp: null, consent: true }, { name: "Sumitha", phone: "+91 98800 43735", whatsapp: null, consent: true }],
      alt: "Two children painting a kite on an easel. The pencil sketch fills with colour as you scroll."
    },
    {
      id: "feast", tag: "Feast", day: 1, start: "1:00 PM", end: "3:00 PM", scene: "lunch",
      name: "The Sangamam feast",
      em: "Sangamam feast",
      label: "Community festive lunch",
      hook: "There's always room for seconds.",
      format: "Community gathering · Everyone welcome",
      venue: "Event area",
      price: "₹399 per person · ₹199 for ages 11–18 · Free for kids 10 and under",
      description: "Let's sit down together for a festive lunch with traditional favourites from across India. Bring your appetite. The rest can wait.",
      menuHeading: "What's on the menu?",
      menu: [
        { group: "On the side", items: ["Salt & pickle", "Kosambari (traditional)", "Chilli bajji", "Papad"] },
        { group: "Sweets", items: ["Sweet Pongal", "Holige with ghee", "Ellu bella", "Til laddu", "Dahi chura", "Pootharekulu"] },
        { group: "Vegetables", items: ["Kalagura (mixed veg)", "Avarai", "Paneer butter masala"] },
        { group: "Rice & poori", items: ["Puliyogare", "White rice", "Poori"] },
        { group: "Gravies & curd", items: ["Tamil sambar", "Rasam", "Andhra pappu", "Curd"] },
        { group: "To finish", items: ["Sweet beeda", "Water bottle"] }
      ],
      form: {
        sheet: "Feast", title: "How many plates?", titleEm: "plates?", intro: "₹399 per person. ₹199 for ages 11 to 18. Free for kids aged 10 and under.",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Adults (19 and up)", type: "number", required: true, min: 0, max: 30, value: 1, hint: "₹399 each" },
          { label: "Ages 11 to 18", type: "number", min: 0, max: 20, value: 0, hint: "₹199 each" },
          { label: "Kids aged 10 and under", type: "number", min: 0, max: 20, value: 0, hint: "Free" }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Book your feast", helper: null, payUrl: "/pay" },  // payUrl: with contribution.payPage.live, the feast is booked and paid on its own event page
      pocs: [{ name: "Eshwar", phone: "+91 98450 61453", whatsapp: null, consent: true }, { name: "Monish", phone: "+91 99164 36928", whatsapp: null, consent: true }, { name: "Akshit", phone: "+91 97898 64638", whatsapp: null, consent: true }, { name: "Dheeraj", phone: "+91 90661 11424", whatsapp: null, consent: true }, { name: "Jitender", phone: "+91 89714 37025", whatsapp: null, consent: true }, { name: "Maga", phone: "+91 99948 67369", whatsapp: null, consent: true }],
      alt: "Dishes are served one by one on a banana leaf as you scroll: rice, sweets, vegetables, gravies and poori, until the whole feast is steaming."
    },
    {
      id: "uriadi", tag: "Uriadi", day: 1, start: "4:00 PM", end: "7:00 PM", scene: "uri",
      name: "Uriadi: Pot-breaking challenge",
      em: "Pot-breaking challenge",
      hook: "A lot of confidence. Absolutely no visibility.",
      format: "Competition · Adults",
      venue: "Beach volleyball court",
      description: "A blindfold, a stick and a hanging clay pot. Sounds easy, right? Give this traditional pot-breaking game a go, or come cheer for the brave ones.",
      form: {
        sheet: "Uriadi", title: "Take the challenge", titleEm: "challenge",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Take the challenge" },
      pocs: [{ name: "Maga", phone: "+91 99948 67369", whatsapp: null, consent: true }, { name: "Saba", phone: "+91 85469 61441", whatsapp: null, consent: true }, { name: "Himanshu", phone: "+91 96865 61185", whatsapp: null, consent: true }, { name: "Gautham", phone: "+91 99000 38061", whatsapp: null, consent: true }, { name: "Chakri Reddy", phone: "+91 94944 17008", whatsapp: null, consent: true }, { name: "Dheeraj", phone: "+91 90661 11424", whatsapp: null, consent: true }],
      alt: "A blindfolded man swings a stick and breaks a hanging clay pot while friends cheer."
    },
    {
      id: "harvest", tag: "Harvest", day: 2, start: "7:00 AM", end: "9:00 AM", scene: "plant",
      name: "Harvest experience: Planting",
      em: "Planting",
      hook: "Time to get our hands a little dirty.",
      format: "Group activity · For kids",
      venue: "Lawn area",
      description: "Get a little closer to the harvest traditions with a hands-on planting activity. Come learn, take part and enjoy the experience together.",
      form: {
        sheet: "Harvest experience", title: "Coming to the farm morning?", titleEm: "farm morning?", intro: "Tell us how many kids are coming, so we can plan.",
        fields: [
          { label: "Parent or guardian name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Number of kids", type: "number", required: true, min: 1, max: 10, value: 1 },
          { label: "Adults coming along", type: "number", min: 0, max: 10, value: 1 }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Count me in", helper: "Let us know how many kids are coming, so we can plan." },
      pocs: [{ name: "Suhas", phone: "+91 77607 91599", whatsapp: null, consent: true }, { name: "Gautham", phone: "+91 99000 38061", whatsapp: null, consent: true }, { name: "Bhanu Chaitanya", phone: "+91 95660 49114", whatsapp: null, consent: true }, { name: "Rahul Poduval", phone: "+91 97319 66700", whatsapp: null, consent: true }, { name: "Navjeet", phone: "+91 77394 06004", whatsapp: null, consent: true }, { name: "Naveen", phone: "+91 95905 44676", whatsapp: null, consent: true }],
      alt: "A small patch of soil. As you scroll, a hole is dug, a seedling is planted and a watering can gives it a drink."
    },
    {
      id: "rangoli", tag: "Rangoli", day: 2, start: "9:00 AM", end: "11:00 AM", scene: "kolam",
      name: "Rangoli competition",
      em: "Rangoli",
      hook: "Think outside the dots.",
      format: "Competition · Open to all",
      venue: "Clubhouse",
      theme: "Harvest",
      description: "Kolam, muggu, rangoli or a design of your own. Bring your ideas to the floor and give it a go, even if the last rangoli you drew was in school.",
      form: {
        sheet: "Rangoli", title: "Enter the competition", titleEm: "competition",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Drawing with others?", type: "textarea", hint: "Add their names if you're entering together" }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Enter the competition" },
      pocs: [{ name: "Nicky Jha", phone: "+91 93530 65063", whatsapp: null, consent: true }, { name: "Preethi", phone: "+91 95303 44956", whatsapp: null, consent: true }, { name: "Abhilasha", phone: "+91 63631 33865", whatsapp: null, consent: true }, { name: "Sumitha", phone: "+91 98800 43735", whatsapp: null, consent: true }],
      alt: "A white kolam is drawn loop by loop around a grid of dots on a terracotta diamond, framed with marigolds and mango leaves."
    },
    {
      id: "kites", tag: "Kites", day: 2, start: "10:30 AM", end: "4:30 PM", scene: "kite",
      name: "The great kite challenge",
      em: "kite challenge",
      label: "Two rounds: make it, then fly it",
      hook: "Looks great on the ground. But will it fly?",
      format: "Team competition · 3 per team · All materials provided",
      description: "Here's the challenge: make a kite with your team and see how long you can keep it in the air. Team up with family or friends, teach someone how it's done, or figure it out together. You don't have to be a kite expert to join.",
      howLabel: "How it works",
      how: [
        "3 people per team.",
        "Open to men, women, children and mixed-age teams.",
        "All kite-making materials provided.",
        "Make and fly the same kite.",
        "One registration covers both rounds.",
        "The kite that stays in the air the longest wins (judging rules to be confirmed)."
      ],
      slots: [
        { title: "Round 1: Make your kite", start: "10:30 AM", end: "12:00 PM", venue: "Clubhouse", text: "Design and build your kite using the materials provided.", schedule: "The great kite challenge: Kite making" },
        { title: "Lunch & drying break", start: "12:00 PM", end: "3:00 PM", text: "Go grab some lunch while your kite dries. Even great engineering needs a little time.", gap: true },
        { title: "Round 2: Fly your kite", start: "3:00 PM", end: "4:30 PM", venue: "Beach volleyball court", text: "Bring back the kite you made and put it to the test. Let's see whose stays up the longest!", schedule: "The great kite challenge: Kite flying", serves: "Followed by refreshments." }
      ],
      form: {
        sheet: "Kite challenge", title: "Ready for take-off?", titleEm: "take-off?", intro: "One sign-up for kite making and flying.",
        fields: [
          { label: "Team name", type: "text", hint: "Optional" },
          { label: "Contact person", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "Participant 1", type: "text", required: true },
          { label: "Participant 2", type: "text", required: true },
          { label: "Participant 3", type: "text", required: true }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Register your team of 3", helper: "One sign-up for kite making and flying." },
      pocs: [{ name: "Navjeet", phone: "+91 77394 06004", whatsapp: null, consent: true }, { name: "Dheeraj", phone: "+91 90661 11424", whatsapp: null, consent: true }, { name: "Surya Arun", phone: "+91 91593 86704", whatsapp: null, consent: true }, { name: "Saba", phone: "+91 85469 61441", whatsapp: null, consent: true }],
      teams: [
        { label: "Kite making", pocs: [{ name: "Navjeet", phone: "+91 77394 06004", whatsapp: null, consent: true }, { name: "Dheeraj", phone: "+91 90661 11424", whatsapp: null, consent: true }, { name: "Surya Arun", phone: "+91 91593 86704", whatsapp: null, consent: true }, { name: "Saba", phone: "+91 85469 61441", whatsapp: null, consent: true }] },
        { label: "Kite flying", pocs: [{ name: "Aniket", phone: "+91 73038 95798", whatsapp: null, consent: true }, { name: "Akshay", phone: "+91 99005 71093", whatsapp: null, consent: true }, { name: "Rajeev Singh", phone: "+91 99728 25516", whatsapp: null, consent: true }, { name: "Pranav", phone: "+91 78488 65063", whatsapp: null, consent: true }, { name: "Pradeep", phone: "+91 99021 24007", whatsapp: null, consent: true }, { name: "Navjeet", phone: "+91 77394 06004", whatsapp: null, consent: true }] }
      ],
      alt: "Seen from above, paper, sticks and glue become a purple and yellow kite with a bow tail, which then takes off into the sky as you scroll."
    },
    {
      id: "cultural", tag: "Culture & DJ", day: 2, start: "5:00 PM", end: "10:00 PM", scene: "dance",
      name: "Cultural programme & DJ night",
      em: "DJ night",
      label: "Open stage for all ages",
      hook: "Good moves, bad moves. All moves welcome.",
      format: "Open stage · Kids & adults · Solo or group",
      venue: "Lawn amphitheatre",
      description: "Got a song, a dance or a talent you've been keeping to yourself? This is your stage. Kids, adults, grandparents: everyone can perform, on your own or as a group. Give us your name and we'll fit you into the evening. Then stay on for DJ night. No audition for the dance floor.",
      perform: { heading: "What can you perform?", items: ["Singing", "Music", "Dance (solo or group)", "Stand-up comedy", "Mimicry", "Skit or drama", "Something else"] },
      programHeading: "Evening lineup",
      program: [
        { time: "5:00 PM", title: "Cultural performances & activities" },
        { time: "8:30 PM", title: "Prize distribution" },
        { time: "9:00 PM", title: "DJ night" },
        { time: "9:55 PM", title: "Vote of thanks" }
      ],
      form: {
        sheet: "Performers", title: "Take the stage", titleEm: "the stage", intro: "One sign-up per act. Signing up for a child or a group? Fill this in for them. Just coming to dance? No sign-up needed for DJ night.",
        fields: [
          { label: "Your name", type: "text", required: true, auto: "name" },
          { label: "Flat number", type: "text", required: true, placeholder: "e.g. A123" },
          { label: "Phone number", type: "tel", required: true, auto: "tel" },
          { label: "What will you perform?", type: "choice", options: ["Singing", "Music", "Dance", "Stand-up comedy", "Mimicry", "Skit or drama", "Something else"], required: true },
          { label: "Solo or group?", type: "choice", options: ["Solo", "Group"], required: true },
          { label: "Who's performing?", type: "choice", options: ["Kids", "Teens", "Adults", "Mixed ages"], required: true },
          { label: "Number of performers", type: "number", min: 1, max: 40, value: 1 },
          { label: "Performer names", type: "textarea", hint: "For a group or a child, list everyone who will be on stage" },
          { label: "Anything we should know?", type: "textarea", hint: "Song or dance name, how long it runs, props, mic or music needs" }
        ]
      },
      registration: { type: "site", url: null, closes: null, cta: "Sign up to perform", helper: "Kids, adults, solo or group: everyone's welcome on stage." },
      pocs: [{ name: "Surya Arun", phone: "+91 91593 86704", whatsapp: null, consent: true }, { name: "Maga", phone: "+91 99948 67369", whatsapp: null, consent: true }, { name: "Sirisha", phone: "+91 96209 90660", whatsapp: null, consent: true }, { name: "Vyshnavi", phone: "+91 83404 87901", whatsapp: null, consent: true }, { name: "Neha", phone: "+91 93011 98526", whatsapp: null, consent: true }, { name: "Priyanka", phone: "+91 91104 53457", whatsapp: null, consent: true }],
      teams: [
        { label: "Cultural programme", pocs: [{ name: "Surya Arun", phone: "+91 91593 86704", whatsapp: null, consent: true }, { name: "Maga", phone: "+91 99948 67369", whatsapp: null, consent: true }, { name: "Sirisha", phone: "+91 96209 90660", whatsapp: null, consent: true }, { name: "Vyshnavi", phone: "+91 83404 87901", whatsapp: null, consent: true }, { name: "Neha", phone: "+91 93011 98526", whatsapp: null, consent: true }, { name: "Priyanka", phone: "+91 91104 53457", whatsapp: null, consent: true }] },
        { label: "DJ night", pocs: [{ name: "Surya Arun", phone: "+91 91593 86704", whatsapp: null, consent: true }, { name: "Sandesh", phone: "+91 83284 57269", whatsapp: null, consent: true }, { name: "Ajeesh", phone: "+91 99459 28337", whatsapp: null, consent: true }, { name: "Ratheesh", phone: "+91 81979 66999", whatsapp: null, consent: true }, { name: "Navjeet", phone: "+91 77394 06004", whatsapp: null, consent: true }] }
      ],
      alt: "As you scroll, a girl in a pavadai twirls while a drummer plays, kids dance, friends clap along and a DJ cheers behind the decks."
    }
  ]
};
