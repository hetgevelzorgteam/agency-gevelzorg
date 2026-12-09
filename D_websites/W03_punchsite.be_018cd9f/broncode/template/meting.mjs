// Google Ads-meting per merk. Dit zijn geen wachtwoorden: ze staan zichtbaar in de website.
// adsId: "AW-1234567890". Labels: het stuk na de schuine streep in de conversiecode van Google Ads.
// Leeg = niets versturen. Is er voor een merk geen enkel label, dan komt er geen banner en geen Google-code.
const leeg = () => ({ formulier: "", whatsapp: "", bellen: "" });

export default {
  adsId: "", // geldt voor alle merken; een merk mag een eigen adsId opgeven
  merken: {
    "keukensvoordeel": leeg(),
    "badkamervoordeel": leeg(),
    "ramen-en-deurenvoordeel": leeg(),
    "binnendeurenvoordeel": leeg(),
    "steigerdirect": leeg(),
    "pleisterwerkvoordeel": leeg(),
    "ondernemersvoordeel": leeg(),
    "handelsvoordeel": leeg(),
  },
};
