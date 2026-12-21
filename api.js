/* api.js: talks to your Google Apps Script backend. State and the offline queue live in IndexedDB. No UI code here. */
(function () {
  "use strict";

  /* Paste your deployed Google Apps Script web app URL here */
  var API_URL = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec";

  var DAY = 86400000;
  var live = API_URL.indexOf("YOUR_DEPLOYMENT_ID") === -1;
  var state = { d: "", liked: false, viewDay: "", queue: [], lock: { review: 0, contact: 0 }, posts: {}, feed: null };
  var booted = null;
  var flushing = false;

  /* ---------- IndexedDB ---------- */
  var dbp = null;

  function db() {
    if (!dbp) {
      dbp = new Promise(function (res, rej) {
        var r = indexedDB.open("dv_sharekit", 1);
        r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    }
    return dbp;
  }

  function kv(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var q = fn(d.transaction("kv", mode).objectStore("kv"));
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }

  function kget(k) { return kv("readonly", function (s) { return s.get(k); }).catch(function () { return null; }); }
  function kset(k, v) { return kv("readwrite", function (s) { return s.put(v, k); }).catch(function () {}); }

  function newId() {
    var a = new Uint8Array(18);
    crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }

  /* ---------- Network ---------- */
  function post(body) {
    return fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow"
    }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, code: "NET" }; });
  }

  /* ---------- State ---------- */
  function boot() {
    if (!booted) {
      booted = Promise.all([kget("d"), kget("liked"), kget("viewDay"), kget("queue"), kget("lockReview"), kget("lockContact"), kget("pl"), kget("feed")]).then(function (v) {
        state.d = v[0] || newId();
        if (!v[0]) { kset("d", state.d); }
        state.liked = !!v[1];
        state.viewDay = v[2] || "";
        state.queue = Array.isArray(v[3]) ? v[3] : [];
        state.lock.review = Number(v[4]) || 0;
        state.lock.contact = Number(v[5]) || 0;
        state.posts = v[6] && typeof v[6] === "object" ? v[6] : {};
        state.feed = v[7] && Array.isArray(v[7].list) ? v[7] : null;
      });
    }
    return booted;
  }

  function saveQueue() { return kset("queue", state.queue); }

  function flush() {
    if (!live || flushing) { return Promise.resolve(); }
    flushing = true;
    function next() {
      if (!state.queue.length) { flushing = false; return Promise.resolve(); }
      return post(state.queue[0]).then(function (r) {
        if (r.code === "NET") { flushing = false; return; }
        state.queue.shift();
        return saveQueue().then(next);
      });
    }
    return next();
  }

  /* count today's view once, then send anything waiting in the queue */
  function start() {
    return boot().then(function () {
      if (!live) { return; }
      var day = new Date().toISOString().slice(0, 10);
      if (state.viewDay !== day) {
        state.viewDay = day;
        kset("viewDay", day);
        state.queue.push({ a: "view", d: state.d });
      }
      return saveQueue().then(flush);
    });
  }

  function home() { return post({ a: "home" }); }

  /* reflections: older pages, a single post (for shared links), and a copy kept on the phone for offline reading */
  function more(offset) { return post({ a: "feed", o: offset }); }
  function one(id) { return post({ a: "post", i: id }); }
  function saveFeed(list, hasMore) { state.feed = { list: list, more: !!hasMore }; return kset("feed", state.feed); }
  function cachedFeed() { return state.feed; }

  function isPostLiked(id) { return !!state.posts[id]; }

  function likePost(id) {
    return boot().then(function () {
      state.posts[id] = true;
      kset("pl", state.posts);
      state.queue.push({ a: "tlike", d: state.d, i: id });
      return saveQueue().then(flush);
    });
  }

  function like() {
    return boot().then(function () {
      state.liked = true;
      kset("liked", true);
      state.queue.push({ a: "like", d: state.d });
      return saveQueue().then(flush);
    });
  }

  function setLock(kind, until) {
    state.lock[kind] = until;
    return kset(kind === "review" ? "lockReview" : "lockContact", until);
  }

  function remaining(kind) { return Math.max(0, state.lock[kind] - Date.now()); }

  /* reviews and messages: once every 24 hours. The server decides, this copy only remembers it. */
  function send(kind, body) {
    return boot().then(function () {
      body.d = state.d;
      return post(body);
    }).then(function (r) {
      if (r.ok) { setLock(kind, Date.now() + DAY); }
      else if (r.code === "RATE" && r.w) { setLock(kind, Date.now() + Number(r.w)); }
      return r;
    });
  }

  function review(stars, text) { return send("review", { a: "review", s: stars, x: text }); }

  function contact(f) {
    return send("contact", { a: "contact", n: f.name, g: f.gender, p: f.purpose, f: f.prefer, c: f.detail, m: f.message });
  }

  window.DV = {
    live: live,
    boot: boot,
    start: start,
    home: home,
    more: more,
    one: one,
    saveFeed: saveFeed,
    cachedFeed: cachedFeed,
    isPostLiked: isPostLiked,
    likePost: likePost,
    like: like,
    review: review,
    contact: contact,
    remaining: remaining,
    isLiked: function () { return state.liked; }
  };
})();
