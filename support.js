/* support.js: the Support Community screen and the "Scan to support" QR screen. */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     YOUR SUPPORT DETAILS: swap these with your real ones.
     The bank details are never printed on the screen. They appear only
     after someone scans the QR code.
     whatsapp = your WhatsApp link, used for help and for proof of support.
  ------------------------------------------------------------------ */
  var SUPPORT = {
    bankName: "Your Bank Name",
    accountName: "Your Account Name",
    accountNumber: "0123456789",
    whatsapp: "https://wa.me/15551234567",
    proofMessage: "Hello, I have supported Connect. Here is my proof of support.",
    helpMessage: "Hello, I could not scan the QR code and need one-on-one help to support Connect."
  };

  var NAIRA = "\u20A6";

  var INTRO = [
    "At the Support Community, we believe everyone deserves access to high-quality digital applications without having to pay expensive subscription fees or endure irrelevant, intrusive advertisements.",
    "While many applications on popular app stores come with costly subscriptions, others interrupt users with distracting advertisements. We are committed to providing world-class web applications that remain free, accessible and distraction-free.",
    "However, developing, maintaining and improving reliable digital applications comes with ongoing monthly and yearly operational expenses. We count it all joy to keep our applications accessible without paywalls or disruptive advertisements, but we cannot sustain this mission alone.",
    "Would you consider becoming a member of our Support Community?",
    "Your modest monthly or yearly contribution helps us maintain existing applications, develop new digital solutions and make quality digital tools accessible to everyone."
  ];

  var TIERS = [
    {
      n: "1", name: "Widow's Mite", price: NAIRA + "5,000 monthly ($5)", popular: true,
      perks: [
        "Special recognition in appreciation of your monthly contributions",
        "Personal phone call of appreciation.",
        "Regular updates via WhatsApp."
      ]
    },
    {
      n: "2", name: "Kingdom Partner", price: NAIRA + "10,000 monthly ($10)",
      perks: [
        "Special recognition in appreciation of your monthly contributions",
        "Featured in our Community App.",
        "Special monthly WhatsApp briefing."
      ]
    },
    {
      n: "3", name: "King's Gift", price: NAIRA + "20,000 monthly ($20)",
      perks: [
        "Special recognition in appreciation of your monthly contributions.",
        "Featured profile in our Community App, including a concise bio.",
        "Special monthly briefing via WhatsApp or your preferred communication channel.",
        "Notice of new developments across our digital ecosystem."
      ]
    },
    {
      n: "4", name: "Annual Partner", price: "Yearly Contribution: As determined by you.",
      perks: [
        "Special recognition for your generosity.",
        "Complimentary digital shareable souvenir.",
        "Regular updates on our digital developments through WhatsApp."
      ]
    }
  ];

  var ONE_TIME = "One-time support of any size and be recognised for your selfless support.";
  var CLOSING = "Choose a membership category that works for you and help us keep quality digital applications accessible to everyone.";
  var ANON = "You may contribute without disclosing your identity or receiving public recognition.";
  var THANKS = "Thank you for believing in our mission and helping us build a future where quality digital applications remain accessible to all.";

  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }

  /* every category has its own Support button; all of them open the same QR screen */
  function supportBtn(label) {
    var b = el("button", "btn-share");
    b.type = "button";
    b.insertAdjacentHTML("beforeend", HEART);
    b.appendChild(el("span", "", "Support"));
    b.addEventListener("click", function () { openScan(label); });
    return b;
  }

  function tierCard(t) {
    var card = el("div", t.popular ? "tier pop" : "tier");
    var head = el("div", "tier-head");
    head.appendChild(el("span", "tier-no", t.n));
    head.appendChild(el("h4", "", t.name));
    card.appendChild(head);
    if (t.popular) { card.appendChild(el("span", "pop-badge", "Most Popular")); }
    card.appendChild(el("p", "tier-price", t.price));
    card.appendChild(el("p", "tier-lab", "Benefits:"));
    var ul = el("ul", "perks");
    t.perks.forEach(function (text) {
      var li = document.createElement("li");
      li.insertAdjacentHTML("beforeend", CHECK);
      li.appendChild(el("span", "", text));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    card.appendChild(supportBtn(t.name));
    return card;
  }

  function oneTimeCard() {
    var card = el("div", "tier");
    var head = el("div", "tier-head");
    head.appendChild(el("span", "tier-no", "5"));
    head.appendChild(el("p", "tier-one", ONE_TIME));
    card.appendChild(head);
    card.appendChild(supportBtn("One-time support"));
    return card;
  }

  var built = false;

  function build() {
    var box = $("supportBody");
    box.textContent = "";
    INTRO.forEach(function (text) { box.appendChild(el("p", "", text)); });
    box.appendChild(el("h3", "", "Support High-Quality Digital Applications"));
    TIERS.forEach(function (t) { box.appendChild(tierCard(t)); });
    box.appendChild(el("h3", "", "Become a member"));
    box.appendChild(oneTimeCard());
    box.appendChild(el("p", "", CLOSING));
    box.appendChild(el("h3", "", "Prefer to give anonymously?"));
    box.appendChild(el("p", "", ANON));
    box.appendChild(el("p", "", THANKS));

    box.appendChild(supportBtn(""));
    built = true;
  }

  function openSupport() {
    if (!built) { build(); }
    $("supportBody").scrollTop = 0;
    $("support").classList.add("on");
  }

  /* WhatsApp link with a message already typed in */
  function waLink(text) {
    var base = SUPPORT.whatsapp;
    return base + (base.indexOf("?") === -1 ? "?" : "&") + "text=" + encodeURIComponent(text);
  }

  /* the proof message names the category the supporter chose */
  function proofText(label) {
    return label ? "Hello, I have supported Connect (" + label + "). Here is my proof of support." : SUPPORT.proofMessage;
  }

  /* the QR code is made only when the screen opens, and cleared when it closes */
  function openScan(label) {
    var payload = [
      "Bank: " + SUPPORT.bankName,
      "Account name: " + SUPPORT.accountName,
      "Account number: " + SUPPORT.accountNumber
    ].join("\n");
    $("qrBox").innerHTML = window.QR.svg(payload, "QR code. Scan it with your phone to get the support details.");
    $("oneLink").href = waLink(SUPPORT.helpMessage);
    $("proofLink").href = waLink(proofText(label));
    $("scanBody").scrollTop = 0;
    $("scan").classList.add("on");
  }

  function closeScan() {
    $("scan").classList.remove("on");
    $("qrBox").textContent = "";
  }

  $("btnSupport").addEventListener("click", openSupport);
  $("supportClose").addEventListener("click", function () { $("support").classList.remove("on"); });
  $("scanClose").addEventListener("click", closeScan);
})();
