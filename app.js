/* app.js: everything the visitor sees and taps. Backend calls live in api.js. */
(function () {
  "use strict";

  var DV = window.DV;

  /* ------------------------------------------------------------------
     CONFIG
     link         = address people receive when they share. Leave empty to use this page's own address.
     previewChars = how much of your thought goes into the shared preview.
     banner*      = invite banner timing in milliseconds.
  ------------------------------------------------------------------ */
  var CONFIG = {
    link: "",
    previewChars: 160,
    bannerFirstDelay: 5000,
    bannerEvery: 25000,
    bannerDuration: 9000
  };

  var link = CONFIG.link || (window.location.origin + window.location.pathname);

  function $(id) { return document.getElementById(id); }

  var flags = { rv: true, lk: true, ct: true };
  var counts = { v: null, l: null, r: null };

  /* ---------- Centered toast ---------- */
  var toastTimer = null;

  function showToast(msg) {
    $("toastText").textContent = msg;
    $("toast").classList.add("show");
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { $("toast").classList.remove("show"); }, 2400);
  }

  function fmt(n) {
    n = Number(n) || 0;
    return n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "K" : String(n);
  }

  function fmtWait(ms) {
    var m = Math.ceil(ms / 60000), h = Math.floor(m / 60);
    m = m % 60;
    if (h && m) { return h + (h === 1 ? " hour " : " hours ") + m + (m === 1 ? " minute" : " minutes"); }
    if (h) { return h + (h === 1 ? " hour" : " hours"); }
    return Math.max(1, m) + (m === 1 ? " minute" : " minutes");
  }

  /* ---------- Learn more after five lines (bio and thoughts) ---------- */
  function Clamp(el, btn) {
    var open = false;

    function measure() {
      if (open) { return; }
      el.classList.add("clamped");
      var over = el.scrollHeight > el.clientHeight + 1;
      btn.hidden = !over;
      if (!over) { el.classList.remove("clamped"); }
    }

    function reset() {
      open = false;
      btn.textContent = "Learn more";
      measure();
    }

    btn.addEventListener("click", function () {
      open = !open;
      if (open) {
        el.classList.remove("clamped");
        btn.textContent = "Show less";
      } else {
        btn.textContent = "Learn more";
        measure();
      }
    });

    return { measure: measure, reset: reset };
  }

  var thought = $("thought");
  var bioClamp = Clamp($("bio"), $("bioMore"));
  var thoughtClamp = Clamp(thought, $("more"));

  function measureAll() { bioClamp.measure(); thoughtClamp.measure(); }

  measureAll();
  window.addEventListener("resize", measureAll);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(measureAll); }

  /* ---------- Thoughts and reviews from the backend ---------- */
  function renderThought(text) {
    thought.textContent = "";
    text.split(/\n{2,}/).forEach(function (para) {
      var p = document.createElement("p");
      p.textContent = para.replace(/\n/g, " ");
      thought.appendChild(p);
    });
    thoughtClamp.reset();
  }

  var STAR = '<svg class="CLS" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

  function renderReviews(list) {
    var box = $("revList");
    box.textContent = "";
    if (!list || !list.length) {
      var e = document.createElement("p");
      e.className = "empty";
      e.textContent = "No reviews yet. Be the first to write one.";
      box.appendChild(e);
      return;
    }
    list.forEach(function (x) {
      var item = document.createElement("div");
      item.className = "rev";

      var head = document.createElement("div");
      head.className = "rev-head";
      var stars = document.createElement("span");
      stars.className = "rstars";
      stars.setAttribute("aria-label", x.s + " out of 5 stars");
      for (var i = 1; i <= 5; i++) { stars.insertAdjacentHTML("beforeend", STAR.replace("CLS", i <= x.s ? "on" : "off")); }
      var date = document.createElement("span");
      date.className = "rev-date";
      date.textContent = x.d;
      head.appendChild(stars);
      head.appendChild(date);

      var text = document.createElement("p");
      text.textContent = x.x;

      item.appendChild(head);
      item.appendChild(text);

      if (x.r) {
        var reply = document.createElement("div");
        reply.className = "reply";
        var who = document.createElement("b");
        who.textContent = "Reply from the man of God";
        var rt = document.createElement("p");
        rt.textContent = x.r;
        reply.appendChild(who);
        reply.appendChild(rt);
        item.appendChild(reply);
      }
      box.appendChild(item);
    });
  }

  function paintStats() {
    if (counts.v !== null) { $("nViews").textContent = fmt(counts.v); }
    if (counts.l !== null) { $("nLikes").textContent = fmt(counts.l); }
    if (counts.r !== null) { $("nReviews").textContent = fmt(counts.r); }
    $("statLikes").classList.toggle("on", DV.isLiked());
  }

  function loadHome() {
    return DV.home().then(function (r) {
      if (!r || !r.ok) { return; }
      counts.v = r.v; counts.l = r.l; counts.r = r.r;
      flags.rv = r.rv; flags.lk = r.lk; flags.ct = r.ct;
      if (r.th) { renderThought(r.th); }
      renderReviews(r.rl);
      paintStats();
      lockUI();
    });
  }

  /* ---------- Share: preview of the thought plus Learn more link ---------- */
  function buildText() {
    var name = $("name").textContent.trim();
    var preview = thought.textContent.replace(/\s+/g, " ").trim();
    if (preview.length > CONFIG.previewChars) {
      preview = preview.slice(0, CONFIG.previewChars);
      preview = preview.slice(0, preview.lastIndexOf(" ")) + "...";
    }
    return name + " invites you to read this:\n\n\"" + preview + "\"\n\nLearn more: " + link;
  }

  function share() {
    var text = buildText();
    if (navigator.share) {
      navigator.share({ title: $("name").textContent.trim(), text: text }).catch(function (err) {
        if (err && err.name !== "AbortError") { showToast("Sharing is not available"); }
      });
    } else {
      window.location.href = "https://wa.me/?text=" + encodeURIComponent(text);
    }
  }

  $("btnShare").addEventListener("click", share);

  /* ---------- Likes ---------- */
  $("statLikes").addEventListener("click", function () {
    if (!DV.live) { showToast("Likes are not connected yet"); return; }
    if (!flags.lk) { showToast("Likes are turned off right now"); return; }
    if (DV.isLiked()) { showToast("You already liked this page"); return; }
    if (counts.l !== null) { counts.l += 1; }
    DV.like().then(loadHome);
    paintStats();
    showToast("Thank you for the like");
  });

  /* ---------- Review screen ---------- */
  var review = $("review");
  var starsBox = $("stars");
  var reviewText = $("reviewText");
  var picked = 0;
  var sending = false;

  function paintStars() {
    Array.prototype.forEach.call(starsBox.children, function (b, i) {
      b.classList.toggle("on", i < picked);
      b.setAttribute("aria-checked", i + 1 === picked ? "true" : "false");
    });
  }

  for (var n = 1; n <= 5; n++) {
    (function (v) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "star";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", v + (v === 1 ? " star" : " stars"));
      b.innerHTML = STAR.replace("CLS", "off");
      b.addEventListener("click", function () { picked = v; paintStars(); });
      starsBox.appendChild(b);
    })(n);
  }

  reviewText.addEventListener("input", function () {
    $("count").textContent = reviewText.value.length + " / 400";
  });

  function openReview() {
    if (!DV.live) { showToast("Reviews are not connected yet"); return; }
    if (!flags.rv) { showToast("Reviews are turned off right now"); return; }
    var wait = DV.remaining("review");
    if (wait > 0) { showToast("You can write another review in " + fmtWait(wait)); return; }
    picked = 0; paintStars();
    reviewText.value = ""; $("count").textContent = "0 / 400";
    review.classList.add("on");
  }

  $("statReviews").addEventListener("click", openReview);
  $("btnWrite").addEventListener("click", openReview);
  $("reviewCancel").addEventListener("click", function () { review.classList.remove("on"); });

  $("reviewSend").addEventListener("click", function () {
    if (sending) { return; }
    var text = reviewText.value.replace(/\s+/g, " ").trim();
    if (!picked) { showToast("Please choose a star rating"); return; }
    if (text.length < 5) { showToast("Please write at least 5 characters"); return; }
    sending = true;
    $("reviewSend").disabled = true;
    DV.review(picked, text).then(function (r) {
      sending = false;
      $("reviewSend").disabled = false;
      if (r.ok) {
        review.classList.remove("on");
        showToast(r.st === "Pending" ? "Thank you. Your review will appear after approval" : "Thank you for your review");
        loadHome();
      } else if (r.code === "NET") {
        showToast("Could not send. Please check your connection");
      } else if (r.code === "RATE") {
        review.classList.remove("on");
        showToast("You can write another review in " + fmtWait(r.w || DV.remaining("review")));
      } else {
        showToast(r.msg || "Could not send your review");
      }
    });
  });

  /* ---------- Centered sending and success screen ---------- */
  function noticeBusy(text) {
    $("nSpin").hidden = false; $("nOk").hidden = true; $("nClose").hidden = true;
    $("nText").textContent = text;
    $("notice").classList.add("on");
  }

  function noticeDone(text) {
    $("nSpin").hidden = true; $("nOk").hidden = false; $("nClose").hidden = false;
    $("nText").textContent = text;
  }

  function noticeHide() { $("notice").classList.remove("on"); }

  $("nClose").addEventListener("click", noticeHide);

  /* ---------- Contact form ---------- */
  var cFields = [$("cName"), $("cPurpose"), $("cPrefer"), $("cDetail"), $("cMessage"), $("cSend")]
    .concat(Array.prototype.slice.call(document.querySelectorAll('input[name="gender"]')));
  var lockTimer = null;

  function lockUI() {
    var wait = DV.remaining("contact");
    var closed = !flags.ct;
    var locked = wait > 0 || closed;
    cFields.forEach(function (f) { f.disabled = locked; });
    $("cLock").hidden = !locked;
    if (closed && wait <= 0) {
      $("cLock").textContent = "The contact form is closed right now. Please try again later.";
    } else if (wait > 0) {
      $("cLock").textContent = "Your message was sent. You can send another in " + fmtWait(wait) + ".";
    }
    if (wait > 0 && !lockTimer) {
      lockTimer = setInterval(function () {
        if (DV.remaining("contact") <= 0) { clearInterval(lockTimer); lockTimer = null; }
        lockUI();
      }, 30000);
    }
  }

  $("cMessage").addEventListener("input", function () {
    $("cCount").textContent = $("cMessage").value.length + " / 500";
  });

  $("cPrefer").addEventListener("change", function () {
    var f = $("cPrefer").value, d = $("cDetail");
    if (f === "Email") {
      d.type = "email"; d.inputMode = "email"; d.placeholder = "you@example.com";
      $("detailLab").textContent = "Your email address";
    } else {
      d.type = "tel"; d.inputMode = "tel"; d.placeholder = "Phone number with country code";
      $("detailLab").textContent = "Your phone number";
    }
  });

  function readForm() {
    var g = document.querySelector('input[name="gender"]:checked');
    return {
      name: $("cName").value.replace(/\s+/g, " ").trim(),
      gender: g ? g.value : "",
      purpose: $("cPurpose").value,
      prefer: $("cPrefer").value,
      detail: $("cDetail").value.replace(/\s+/g, " ").trim(),
      message: $("cMessage").value.replace(/\s+/g, " ").trim()
    };
  }

  function formError(f) {
    if (f.name.length < 2) { return "Please enter your name"; }
    if (!f.gender) { return "Please choose male or female"; }
    if (!f.purpose) { return "Please choose a purpose"; }
    if (!f.prefer) { return "Please choose how I can reach you"; }
    if (f.prefer === "Email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.detail)) { return "Please enter a valid email address"; }
    } else if (!/^\+?\d{7,15}$/.test(f.detail.replace(/[\s\-().]/g, ""))) {
      return "Please enter a valid phone number";
    }
    if (f.message.length < 10) { return "Please write at least 10 characters"; }
    return "";
  }

  var contactBusy = false;

  $("cSend").addEventListener("click", function () {
    if (contactBusy) { return; }
    if (!DV.live) { showToast("The contact form is not connected yet"); return; }
    var f = readForm(), err = formError(f);
    if (err) { showToast(err); return; }
    contactBusy = true;
    noticeBusy("Sending your message");
    DV.contact(f).then(function (r) {
      contactBusy = false;
      if (r.ok) {
        $("cName").value = ""; $("cDetail").value = ""; $("cMessage").value = ""; $("cCount").textContent = "0 / 500";
        $("cPurpose").selectedIndex = 0; $("cPrefer").selectedIndex = 0;
        Array.prototype.forEach.call(document.querySelectorAll('input[name="gender"]'), function (x) { x.checked = false; });
        noticeDone("Thank you. Your message has been delivered to the man of God.");
        lockUI();
      } else {
        noticeHide();
        if (r.code === "NET") { showToast("Could not send. Please check your connection"); }
        else if (r.code === "RATE") { lockUI(); showToast("You can send another message in " + fmtWait(r.w || DV.remaining("contact"))); }
        else { showToast(r.msg || "Could not send your message"); }
      }
    });
  });

  /* ---------- Terms of Use and Privacy Policy ---------- */
  function openLegal(title, tplId) {
    $("legalTitle").textContent = title;
    var body = $("legalBody");
    body.textContent = "";
    body.appendChild($(tplId).content.cloneNode(true));
    body.scrollTop = 0;
    $("legal").classList.add("on");
  }

  $("btnTerms").addEventListener("click", function () { openLegal("Terms of Use", "tplTerms"); });
  $("btnPrivacy").addEventListener("click", function () { openLegal("Privacy Policy", "tplPrivacy"); });
  $("legalClose").addEventListener("click", function () { $("legal").classList.remove("on"); });

  /* ---------- Invite banner ---------- */
  var parade = $("parade");
  var paradeTxt = $("paradeTxt");
  var scheduled = false;

  function schedule(delay) {
    if (scheduled) { return; }
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      paradeTxt.style.animationDuration = CONFIG.bannerDuration + "ms";
      parade.classList.add("run");
    }, delay);
  }

  function hideBanner() {
    if (!parade.classList.contains("run")) { return; }
    parade.classList.remove("run");
    schedule(CONFIG.bannerEvery);
  }

  paradeTxt.addEventListener("animationend", hideBanner);

  parade.addEventListener("click", function () {
    hideBanner();
    share();
  });

  schedule(CONFIG.bannerFirstDelay);

  /* ---------- Start ---------- */
  renderReviews([]);

  DV.boot().then(function () {
    paintStats();
    lockUI();
    if (DV.live) { DV.start().then(loadHome); }
  });

  window.addEventListener("load", function () {
    if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () {}); }
  });
})();
