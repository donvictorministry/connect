/* faq.js: the five questions in the Support Community screen. Edit the words here. */
(function () {
  "use strict";

  var ITEMS = [
    {
      q: "What is Connect and what is its use case?",
      a: "Connect is a free, distraction-free web app for faith, inspiration and community. Read reflections that inspire and empower, like and share them, write a review, join our WhatsApp group, send a message for prayer or counselling, and support the mission. What you gain: encouragement and wisdom for daily life, a caring community, and a direct line to the man of God, all free, with no subscriptions and no advertisements."
    },
    {
      q: "Who developed and built Connect?",
      a: "Connect was designed and built by Chris Johnson, PhD, a developer of free web applications for education, community, productivity and engagement."
    },
    {
      q: "How do you use Connect?",
      a: "Read the reflections and tap Learn more to open one fully. Tap the heart to like it and Share to send it to family and friends. Use Write a review, the Contact Form and Join our group to take part. To keep Connect on your phone, open your browser menu and choose Install app or Add to Home screen."
    },
    {
      q: "Do I have to pay to use Connect?",
      a: "No. Connect is free to use, with no paywalls and no advertisements. Support is entirely voluntary and, once given, is non-refundable."
    },
    {
      q: "What does my support pay for?",
      a: "It helps cover the ongoing monthly and yearly costs of maintaining our existing applications, developing new digital solutions and keeping quality digital tools accessible to everyone."
    },
    {
      q: "How do I become a member?",
      a: "Tap the Support button, scan the code with your phone to get the support details, and make your support. Then send your proof of support to us on WhatsApp so we can acknowledge and document it. Monthly members give each month and may stop at any time."
    },
    {
      q: "Can I support anonymously?",
      a: "Yes. You may support without disclosing your identity or receiving public recognition. Still send your proof on WhatsApp and tell us you prefer to stay anonymous, so we can acknowledge you privately."
    },
    {
      q: "Who can use Connect?",
      a: "Connect is for people aged 20 and above. Teenagers are not eligible to use the app."
    }
  ];

  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  /* the app name is always bold and prominent */
  function brandText(el, text) {
    text.split(/(Connect)/).forEach(function (part) {
      if (part === "Connect") {
        var b = document.createElement("strong");
        b.className = "brand";
        b.textContent = part;
        el.appendChild(b);
      } else if (part) {
        el.appendChild(document.createTextNode(part));
      }
    });
  }

  function render(box) {
    box.textContent = "";
    ITEMS.forEach(function (item, i) {
      var wrap = document.createElement("div");
      wrap.className = "faq-item";

      var q = document.createElement("button");
      q.type = "button";
      q.className = "faq-q";
      q.setAttribute("aria-expanded", "false");
      q.setAttribute("aria-controls", "faqA" + i);
      var label = document.createElement("span");
      brandText(label, item.q);
      q.appendChild(label);
      q.insertAdjacentHTML("beforeend", CHEVRON);

      var a = document.createElement("div");
      a.className = "faq-a";
      a.id = "faqA" + i;
      a.hidden = true;
      var p = document.createElement("p");
      brandText(p, item.a);
      a.appendChild(p);

      q.addEventListener("click", function () {
        var open = q.getAttribute("aria-expanded") === "true";
        Array.prototype.forEach.call(box.querySelectorAll(".faq-q"), function (b) { b.setAttribute("aria-expanded", "false"); });
        Array.prototype.forEach.call(box.querySelectorAll(".faq-a"), function (d) { d.hidden = true; });
        if (!open) {
          q.setAttribute("aria-expanded", "true");
          a.hidden = false;
        }
      });

      wrap.appendChild(q);
      wrap.appendChild(a);
      box.appendChild(wrap);
    });
  }

  /* the FAQ button opens its own full-page screen */
  var built = false;

  document.getElementById("btnFaq").addEventListener("click", function () {
    var body = document.getElementById("faqBody");
    if (!built) {
      var list = document.createElement("div");
      list.className = "faq";
      render(list);
      body.appendChild(list);
      built = true;
    }
    body.scrollTop = 0;
    document.getElementById("faqSheet").classList.add("on");
  });

  document.getElementById("faqClose").addEventListener("click", function () {
    document.getElementById("faqSheet").classList.remove("on");
  });
})();
