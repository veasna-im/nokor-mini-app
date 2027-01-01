// Plain JavaScript for old web views: no ?., ??, .at(), replaceAll() or class fields.
(function () {
  "use strict";
  document.documentElement.className = "started";

  var TEXTS = {
    en: {
      hello: "Hello", add: "Add one", saved: "Saved",
      notSaved: "Not saved. Check your connection and try again.",
      other: "ខ្មែរ", askDelete: "Delete my data", privacy: "Privacy",
      confirm: "Delete your saved count?", cancel: "Cancel", del: "Delete",
      deleted: "Your data is deleted.",
      openInside: "Please open this from its bot in Nokor IM.",
      openAgain: "Please close this and open it again from Nokor IM.",
      offline: "Can't reach the server.",
    },
    km: {
      hello: "សួស្តី", add: "បន្ថែមមួយ", saved: "បានរក្សាទុក",
      notSaved: "មិនបានរក្សាទុកទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។",
      other: "English", askDelete: "លុបទិន្នន័យរបស់ខ្ញុំ", privacy: "ឯកជនភាព",
      confirm: "លុបចំនួនដែលបានរក្សាទុកមែនទេ?", cancel: "បោះបង់", del: "លុប",
      deleted: "ទិន្នន័យរបស់អ្នកត្រូវបានលុបហើយ។",
      openInside: "សូមបើកទំព័រនេះពី bot របស់វានៅក្នុង Nokor IM។",
      openAgain: "សូមបិទទំព័រនេះ ហើយបើកវាម្តងទៀតពី Nokor IM។",
      offline: "មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។",
    },
  };

  var session = "";
  var name = "";
  var state = { count: 0, lang: "en" };
  var $ = function (id) { return document.getElementById(id); };
  var t = function (key) { return TEXTS[state.lang][key]; };

  // Storage can be refused, and it is emptied when the window closes.
  // It is only used so that a reload works. Real progress is on the server.
  function remember(key, value) {
    try { sessionStorage.setItem(key, value); } catch (e) { /* works without it */ }
  }
  function recall(key) {
    try { return sessionStorage.getItem(key) || ""; } catch (e) { return ""; }
  }

  function api(path, body) {
    var options = { headers: { "Content-Type": "application/json" }, cache: "no-store" };
    if (session) options.headers.Authorization = "Bearer " + session;
    if (body) {
      options.method = "POST";
      options.body = JSON.stringify(body);
    }
    return fetch(path, options).then(function (res) {
      if (!res.ok) throw Object.assign(new Error("failed"), { status: res.status });
      return res.json();
    });
  }

  function draw() {
    document.documentElement.lang = state.lang;
    $("hello").textContent = name ? t("hello") + " " + name : t("hello");
    $("count").textContent = state.count;
    $("add").textContent = t("add");
    $("lang").textContent = t("other");
    $("ask-delete").textContent = t("askDelete");
    $("privacy").textContent = t("privacy");
    $("confirm-text").textContent = t("confirm");
    $("cancel").textContent = t("cancel");
    $("delete").textContent = t("del");
    $("message").hidden = true;
    $("app").hidden = false;
  }

  function stop(key, retry) {
    // The language isn't known before the server answers, so show both.
    $("message-text").textContent = TEXTS.en[key] + " " + TEXTS.km[key];
    $("retry").onclick = retry || null;
    $("retry").hidden = !retry;
    $("message").hidden = false;
    $("app").hidden = true;
  }

  function change(path, body, doneText) {
    $("add").disabled = true;
    return api(path, body || {}).then(function (answer) {
      state = answer.state;
      draw();
      $("saved").textContent = t(doneText);
    }).catch(function (error) {
      if (error.status === 401) stop("openAgain");
      else $("saved").textContent = t("notSaved");
    }).then(function () {
      $("add").disabled = false;
    });
  }

  $("add").onclick = function () { change("/api/add", null, "saved"); };
  $("lang").onclick = function () {
    change("/api/lang", { lang: state.lang === "en" ? "km" : "en" }, "saved");
  };
  $("ask-delete").onclick = function () { $("confirm").hidden = false; $("cancel").focus(); };
  $("cancel").onclick = function () { $("confirm").hidden = true; };
  $("delete").onclick = function () {
    $("confirm").hidden = true;
    change("/api/delete", null, "deleted");
  };

  // Nokor IM puts the signed launch data after the # of the address.
  var launchData = new URLSearchParams(location.hash.slice(1)).get("tgWebAppData");
  if (launchData) history.replaceState(null, "", location.pathname + location.search);

  function start() {
    var work;
    if (launchData) {
      // A new opening always signs in again and never falls back to an older session.
      session = "";
      work = api("/api/login", { launchData: launchData }).then(function (answer) {
        session = answer.session;
        name = answer.name;
        remember("session", session);
        remember("name", name);
        return answer;
      });
    } else {
      session = recall("session");
      name = recall("name");
      if (!session) return stop("openInside");
      work = api("/api/state");
    }
    work.then(function (answer) {
      state = answer.state;
      draw();
    }).catch(function (error) {
      if (error.status === 401) stop("openAgain");
      else stop("offline", start);
    });
  }
  start();
})();
