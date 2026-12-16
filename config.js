/* =====================================================================
   SANKRANTI SANGAMAM 2027 · settings for the pay, booking, desk and scanner pages
   Edit this file only. Prices here are for display; the backend
   (Script properties MEAL_PRICE etc.) decides the real amount.
   ===================================================================== */
window.PGL = {
  // "/api/pgl" = the Vercel backend in this repo. A Google Apps Script /exec URL also works. "" = local test server.
  apiUrl: "/api/pgl",

  // Fallback UPI ID when UPI_ID is not set in Vercel Environment Variables.
  // To rotate without editing code, set UPI_ID in Vercel → Settings → Environment Variables and redeploy.
  upiId: "9916436928@ptsbi",
  payeeName: "Sankranti Sangamam",   // sent to the UPI app; residents see the bank's own account name there

  // Set true only with a merchant/business UPI ID (personal UPI IDs fail upi://pay intent links under NPCI risk rules).
  upiAppLink: false,

  // App buttons in the "How to pay" sheet when upiAppLink is false (opens each app's home screen only, no upi://pay).
  // Remove any entry whose button doesn't open on phones; iosScheme defaults to scheme when omitted.
  upiApps: [
    { name: "GPay",        scheme: "tez",                        iosScheme: "gpay",    pkg: "com.google.android.apps.nbu.paisa.user" },
    { name: "PhonePe",     scheme: "phonepe",                                          pkg: "com.phonepe.app" },
    { name: "Paytm",       scheme: "paytmmp",                                          pkg: "net.one97.paytm" },
    { name: "Navi",        scheme: "navi",                                             pkg: "com.naviapp" },
    { name: "CRED",        scheme: "cred",                       iosScheme: "credpay", pkg: "com.dreamplug.androidapp" },
    { name: "BHIM",        scheme: "bhim",                                             pkg: "in.org.npci.upiapp" },
    { name: "Amazon Pay",  scheme: "com.amazon.mobile.shopping",                       pkg: "in.amazon.mShop.android.shopping" },
    { name: "super.money", scheme: "super",                                            pkg: "money.super.payments" }
  ],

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
  helpText: "Questions? Message the payment desk on the community WhatsApp group.",

  // Person to call or WhatsApp about a booking, shown under the success cards on /status. null hides it.
  helpContact: { name: "Saba", phone: "+91 85469 61441" }
};
