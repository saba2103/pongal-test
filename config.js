/* =====================================================================
   PONGAL PAYMENTS · settings for the pages
   Edit this file only. Prices here are for display; the backend
   (Script properties MEAL_PRICE etc.) decides the real amount.
   ===================================================================== */
window.PGL = {
  // "/api/pgl" = the Vercel backend in this repo. A Google Apps Script /exec URL also works. "" = local test server.
  apiUrl: "/api/pgl",

  // PLACEHOLDER: replace with the committee's verified UPI ID before going live.
  // A merchant/business UPI ID is strongly recommended: some apps cap or block
  // prefilled-amount links to personal UPI IDs.
  upiId: "sabarathinamk@ybl",      // TEST: Saba's own UPI for the ₹1 trial
  payeeName: "Pongal Test",

  eventTitle: "Makar Sankranti 2027",
  mealLabel: "Community lunch coupons",
  mealDetail: "Day 1 · Big Bang Community Lunch · 1 to 3 PM",
  mealPrice: 1,              // shown until the server sends its MEAL_PRICE
  maxMeals: 12,
  contributionChips: [0, 1, 2, 5],   // TEST amounts; live: [0, 500, 1000, 1500]
  minContribution: 1,

  // WhatsApp number of the committee's ticket bot (WhatsApp Cloud API), with country code,
  // e.g. "919876543210". "" hides the "Send to my WhatsApp" button. See README.
  whatsappBot: "",

  // Where residents ask questions about payment (shown on pages). null hides it.
  helpText: "Questions? Message the payment desk on the community WhatsApp group."
};
