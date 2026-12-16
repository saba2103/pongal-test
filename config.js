/* =====================================================================
   SANKRANTI SANGAMAM 2027 · settings for the pay, booking, desk and scanner pages
   Edit this file only. Prices here are for display; the backend
   (Script properties MEAL_PRICE etc.) decides the real amount.
   ===================================================================== */
window.PGL = {
  // "/api/pgl" = the Vercel backend in this repo. A Google Apps Script /exec URL also works. "" = local test server.
  apiUrl: "/api/pgl",

  // Committee UPI ID used for feast bookings and festival fund contributions.
  // A merchant/business UPI ID is recommended if any app caps prefilled amounts to personal IDs.
  upiId: "9916436928@ptsbi",
  // Personal UPI IDs: keep false. Since NPCI's 2024 risk rules, UPI apps decline "open UPI app" (upi://) payments
  // to personal IDs, so phones get "copy UPI ID" and "save QR" steps instead. Set true only for a merchant/business UPI ID.
  upiAppLink: false,
  payeeName: "Sankranti Sangamam",   // sent to the UPI app; residents see the bank's own account name there

  eventTitle: "Sankranti Sangamam 2027",
  mealLabel: "The Sangamam feast",
  mealDetail: "Sat 9 Jan · 1 to 3 PM · Event area",
  mealPrice: 399,             // ages 19 and up; shown until the server sends its MEAL_PRICE
  teenPrice: 199,             // ages 11 to 18; shown until the server sends its TEEN_PRICE (kids 10 and under are free)
  maxMeals: 12,
  contributionChips: [0, 200, 500, 1000, 1500],   // minimum ₹200, as the festival site says (Vercel MIN_CONTRIBUTION=200)
  minContribution: 200,

  // WhatsApp number of the committee's ticket bot (WhatsApp Cloud API), with country code,
  // e.g. "919876543210". "" hides the "Send to my WhatsApp" button. See README.
  whatsappBot: "",

  // Where residents ask questions about payment (shown on pages). null hides it.
  helpText: "Questions? Message the payment desk on the community WhatsApp group."
};
