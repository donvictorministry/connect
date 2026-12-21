/* app.js: everything the visitor sees and taps. Backend calls live in api.js. */
(function () {
  "use strict";

  var DV = window.DV;

  /* ------------------------------------------------------------------
     CONFIG
     link         = address people receive when they share. Leave empty to use this page's own address.
     previewChars = how much of a reflection goes into the shared preview.
  ------------------------------------------------------------------ */
  var CONFIG = {
    link: "",
    previewChars: 160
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
  function Clamp(el, btn, onState) {
    var open = false;

    /* tells the caller whether the full text is showing (opened, or short enough to need no Learn more) */
    function sync() { if (onState) { onState(open || btn.hidden); } }

    function measure() {
      if (open) { sync(); return; }
      el.classList.add("clamped");
      var over = el.scrollHeight > el.clientHeight + 1;
      btn.hidden = !over;
      if (!over) { el.classList.remove("clamped"); }
      sync();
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
        sync();
      } else {
        btn.textContent = "Learn more";
        measure();
      }
    });

    return { measure: measure, reset: reset };
  }

  var bioClamp = Clamp($("bio"), $("bioMore"));
  var cardClamps = [];

  function measureAll() {
    bioClamp.measure();
    cardClamps.forEach(function (c) { c.measure(); });
  }

  measureAll();
  window.addEventListener("resize", measureAll);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(measureAll); }

  /* ---------- Reflections feed: one card per reflection, newest first ---------- */
  var SAMPLE = "Every great journey begins with a single decision to show up. When I started building tools for my community, I had no big budget, no large team and no guarantee that anyone would care. What I did have was a clear reason. I wanted to make it easier for ordinary people to learn, connect and grow, using nothing more than the phone already in their pocket.\n\nAlong the way I learned three lessons I want to share with you. First, simple wins. A tool that does one thing well will always beat a tool that tries to do everything. People do not want complexity, they want results they can feel in the first minute.\n\nSecond, consistency beats intensity. Small steps taken every day will carry you further than a loud burst of effort that fades by the end of the week. Show up, serve well, and let the results speak for you.\n\nThird, community is the real engine. Every person who joins brings new ideas, new energy and new encouragement. When you invite a friend, you are not just growing a number, you are opening a door for someone to belong, to be heard and to be helped.\n\nThat is why I built this page. If these words speak to you, please do not keep them to yourself. Share them with the people you care about. A single message can reach someone who needs to hear it today.\n\nThank you for being part of this journey. I read every message and I am grateful for every one of you. Together we can reach further than any one of us could alone. Keep learning, keep serving and keep inviting others to walk with us. The best is still ahead, and I am glad you are here.";
  var SAMPLE_ITEM = { i: "", d: "", x: SAMPLE, l: 0 };

  var HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  var SHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';

  var feedBox = $("feed");
  var shown = false;
  var loaded = 0;
  var feedKey = "";
  var shownIds = {};
  var postEls = {};

  /* what goes into a share: a short preview of this card plus a link that opens it */
  function buildText(text, url) {
    var name = $("name").textContent.trim();
    var preview = text.replace(/\s+/g, " ").trim();
    if (preview.length > CONFIG.previewChars) {
      preview = preview.slice(0, CONFIG.previewChars);
      preview = preview.slice(0, preview.lastIndexOf(" ")) + "...";
    }
    return name + " invites you to read this:\n\n\"" + preview + "\"\n\nLearn more: " + url;
  }

  function share(text) {
    if (navigator.share) {
      navigator.share({ title: $("name").textContent.trim(), text: text }).catch(function (err) {
        if (err && err.name !== "AbortError") { showToast("Sharing is not available"); }
      });
    } else {
      window.location.href = "https://wa.me/?text=" + encodeURIComponent(text);
    }
  }

  function postCard(item) {
    var card = document.createElement("article");
    card.className = "post";
    if (item.i) { card.id = "r-" + item.i; }

    if (item.d) {
      var date = document.createElement("p");
      date.className = "post-date";
      date.textContent = item.d;
      card.appendChild(date);
    }

    var body = document.createElement("div");
    body.className = "thought clamp";
    item.x.split(/\n{2,}/).forEach(function (para) {
      var p = document.createElement("p");
      p.textContent = para.replace(/\n/g, " ");
      body.appendChild(p);
    });
    card.appendChild(body);

    var more = document.createElement("button");
    more.type = "button";
    more.className = "more";
    more.hidden = true;
    more.textContent = "Learn more";
    card.appendChild(more);

    var acts = document.createElement("div");
    acts.className = "acts";
    var countEl = null;

    if (item.i) {
      var like = document.createElement("button");
      like.type = "button";
      like.className = "act like" + (DV.isPostLiked(item.i) ? " on" : "");
      like.setAttribute("aria-label", "Like this reflection");
      like.insertAdjacentHTML("beforeend", HEART);
      countEl = document.createElement("span");
      countEl.textContent = fmt(item.l);
      like.appendChild(countEl);
      like.addEventListener("click", function () {
        if (!DV.live) { showToast("Likes are not connected yet"); return; }
        if (!flags.lk) { showToast("Likes are turned off right now"); return; }
        if (DV.isPostLiked(item.i)) { showToast("You already liked this reflection"); return; }
        item.l += 1;
        countEl.textContent = fmt(item.l);
        like.classList.add("on");
        DV.likePost(item.i);
      });
      acts.appendChild(like);
    }

    /* Share shows only while the full reflection is showing */
    var go = document.createElement("button");
    go.type = "button";
    go.className = "act go";
    go.hidden = true;
    go.insertAdjacentHTML("beforeend", SHARE_ICON);
    var goLabel = document.createElement("span");
    goLabel.textContent = "Share";
    go.appendChild(goLabel);
    go.addEventListener("click", function () {
      share(buildText(item.x, item.i ? link + "#r-" + item.i : link));
    });
    acts.appendChild(go);
    card.appendChild(acts);

    var clamp = Clamp(body, more, function (full) { go.hidden = !full; });
    return { el: card, clamp: clamp, count: countEl, item: item };
  }

  function addPost(item, atTop) {
    if (item.i && shownIds[item.i]) { return; }
    var entry = postCard(item);
    if (atTop && feedBox.firstChild) { feedBox.insertBefore(entry.el, feedBox.firstChild); }
    else { feedBox.appendChild(entry.el); }
    if (item.i) { shownIds[item.i] = true; postEls[item.i] = entry; }
    cardClamps.push(entry.clamp);
    entry.clamp.measure();
  }

  function showFeed(list, more) {
    feedBox.textContent = "";
    cardClamps = []; shownIds = {}; postEls = {};
    var items = list.length ? list : [SAMPLE_ITEM];
    items.forEach(function (it) { addPost(it, false); });
    loaded = list.length;
    shown = true;
    $("olderFoot").hidden = !(list.length && more);
  }

  function feedKeyOf(list) { return JSON.stringify(list.map(function (x) { return [x.i, x.x]; })); }

  function updateCounts(list) {
    list.forEach(function (it) {
      var e = postEls[it.i];
      if (e && e.count) { e.item.l = it.l; e.count.textContent = fmt(it.l); }
    });
  }

  $("btnOlder").addEventListener("click", function () {
    var btn = $("btnOlder");
    btn.disabled = true;
    DV.more(loaded).then(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) { showToast("Could not load older reflections. Please try again"); return; }
      r.items.forEach(function (it) { addPost(it, false); });
      loaded += r.items.length;
      $("olderFoot").hidden = !r.more;
    });
  });

  /* a shared link ends in #r-ID: open the page at that reflection */
  var hashDone = false;

  function focusHash() {
    if (hashDone) { return; }
    hashDone = true;
    var m = /^#r-([A-Za-z0-9]+)$/.exec(window.location.hash);
    if (!m) { return; }
    function go() {
      var el = $("r-" + m[1]);
      if (!el) { return; }
      el.scrollIntoView({ block: "start" });
      el.classList.add("hl");
      setTimeout(function () { el.classList.remove("hl"); }, 2600);
    }
    if ($("r-" + m[1])) { go(); return; }
    DV.one(m[1]).then(function (r) {
      if (r && r.ok) { addPost(r.item, true); go(); }
    });
  }

  /* ---------- Reviews from the backend ---------- */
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
      var key = feedKeyOf(r.ft);
      if (!shown || key !== feedKey) { feedKey = key; showFeed(r.ft, r.fm); }
      else { updateCounts(r.ft); }
      DV.saveFeed(r.ft, r.fm);
      renderReviews(r.rl);
      paintStats();
      lockUI();
      focusHash();
    });
  }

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
  /* shows only the parts of the centered screen that belong to the current state */
  function setNotice(spin, ok, bad, close, text) {
    [["nSpin", spin], ["nOk", ok], ["nBad", bad], ["nClose", close]].forEach(function (x) {
      $(x[0]).toggleAttribute("hidden", !x[1]);
    });
    $("nText").textContent = text;
    $("toast").classList.remove("show");
    $("notice").classList.add("on");
  }

  function noticeBusy(text) { setNotice(true, false, false, false, text); }
  function noticeDone(text) { setNotice(false, true, false, true, text); }
  function noticeFail(text) { setNotice(false, false, true, true, text); }

  function noticeHide() { $("notice").classList.remove("on"); }

  $("nClose").addEventListener("click", noticeHide);

  /* ---------- Contact form ---------- */
  var cFields = [$("cName"), $("cGender"), $("cPurpose"), $("cPrefer"), $("cDetail"), $("cMessage"), $("cSend")];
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
    return {
      name: $("cName").value.replace(/\s+/g, " ").trim(),
      gender: $("cGender").value,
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
    var f = readForm(), err = formError(f);
    if (err) { showToast(err); return; }
    if (!DV.live) { noticeFail("The contact form is not connected yet. Please try again later."); return; }
    contactBusy = true;
    noticeBusy("Sending your message");
    DV.contact(f).then(function (r) {
      contactBusy = false;
      if (r.ok) {
        $("cName").value = ""; $("cDetail").value = ""; $("cMessage").value = ""; $("cCount").textContent = "0 / 500";
        $("cGender").selectedIndex = 0; $("cPurpose").selectedIndex = 0; $("cPrefer").selectedIndex = 0;
        noticeDone("Thank you. Your message has been delivered to the man of God.");
        lockUI();
      } else if (r.code === "NET") {
        noticeFail("Could not send your message. Please check your connection and try again.");
      } else if (r.code === "RATE") {
        lockUI();
        noticeFail("You can send another message in " + fmtWait(r.w || DV.remaining("contact")) + ".");
      } else {
        noticeFail(r.msg || "Could not send your message. Please try again.");
      }
    });
  });

  /* ---------- Terms of Use and Privacy Policy ---------- */
  function openLegal() {
    var body = $("legalBody");
    body.textContent = "";
    body.appendChild($("tplLegal").content.cloneNode(true));
    body.scrollTop = 0;
    $("legal").classList.add("on");
  }

  $("btnTerms").addEventListener("click", openLegal);

  /* the four jump buttons at the top of the screen */
  $("legalBody").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-go]");
    if (!b) { return; }
    var target = $("legalBody").querySelector('[data-part="' + b.getAttribute("data-go") + '"]');
    if (target) { target.scrollIntoView({ block: "start" }); }
  });
  $("legalClose").addEventListener("click", function () { $("legal").classList.remove("on"); });

  /* ---------- Start ---------- */
  renderReviews([]);

  DV.boot().then(function () {
    paintStats();
    lockUI();
    if (!DV.live) { showFeed([], false); return; }

    /* show the copy kept on the phone at once, then refresh from the server */
    var cached = DV.cachedFeed();
    if (cached && cached.list.length) {
      feedKey = feedKeyOf(cached.list);
      showFeed(cached.list, cached.more);
    } else {
      var wait = document.createElement("p");
      wait.className = "empty";
      wait.textContent = "Loading reflections...";
      feedBox.appendChild(wait);
    }
    DV.start().then(loadHome).then(function () { if (!shown) { showFeed([], false); } });
  });

  window.addEventListener("load", function () {
    if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () {}); }
  });
})();
