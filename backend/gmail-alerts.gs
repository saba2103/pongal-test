/* Optional, instead of (or as well as) the SMS forwarder phone.
   Forwards bank "credited" alert emails to the site so bookings are confirmed automatically.
   Works when the receiving bank account sends an email for each UPI credit.

   Setup (in the Google account that gets the bank's emails):
   1. script.google.com > New project, paste this file.
   2. Set SITE (your Vercel address) and SMS_KEY (same as the Vercel SMS_KEY variable) below.
   3. Set QUERY to match your bank's alert emails (check one in Gmail first).
   4. Run "check" once and allow access. Then Triggers > Add trigger > check, time-driven, every minute.
   Free Gmail accounts can run this every minute all day within Google's quotas. */
var SITE = 'https://YOUR-SITE.vercel.app';
var SMS_KEY = 'paste SMS_KEY here';
var QUERY = 'from:(alerts@hdfcbank.net OR alerts@icicibank.com OR alerts@axisbank.com) (credited OR received) newer_than:1d -label:pgl-done';

function check() {
  var done = GmailApp.getUserLabelByName('pgl-done') || GmailApp.createLabel('pgl-done');
  GmailApp.search(QUERY, 0, 30).forEach(function (thread) {
    thread.getMessages().forEach(function (m) {
      var text = (m.getSubject() + ' ' + m.getPlainBody()).replace(/\s+/g, ' ').slice(0, 600);
      UrlFetchApp.fetch(SITE + '/api/pgl?sms=' + encodeURIComponent(SMS_KEY), {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ from: 'gmail', text: text })
      });
    });
    thread.addLabel(done);
  });
}
