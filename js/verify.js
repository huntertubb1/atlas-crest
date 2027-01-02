/* Atlas Crest LLC — live inspector badge check for /verify.
   Badge QR codes point at https://atlascrestllc.com/verify?id=AC-1001.
   Checks Atlas Command's live public badge registry first (reflecting instant admin
   activate/deactivate and auto-generated badges), with static fallback to
   /assets/inspectors/badges.json if unreachable. Displays ONLY name, photo,
   active/inactive status, and office line (863) 633-1078 — zero other PII. */

(function () {
  "use strict";

  var LIVE_VERIFY_URL = "https://command.atlascrestllc.com/api/public/verify-badge";
  var ROSTER_URL = "/assets/inspectors/badges.json";
  var PHOTO_DIR = "/assets/inspectors/";

  var root = document.querySelector("[data-verify]");
  if (!root) return;

  /* Valid codes: "1001", "ac 1001", "AC1001", "AC-1001" -> "AC-1001"; sandbox "AC-TEST1234" -> "AC-TEST1234".
     Malformed or made-up strings return "" so bad codes fail closed without mangling or hitting the API. */
  function normalize(raw) {
    var s = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.indexOf("AC") === 0) s = s.slice(2);
    if (!/^(?:\d{3,6}|TEST\d{3,6})$/.test(s)) return "";
    return "AC-" + s;
  }

  function sanitizeDisplayCode(raw) {
    var cleaned = String(raw || "").replace(/[<>"'`\r\n\t]/g, "").trim().slice(0, 24);
    return cleaned || "entered";
  }

  function card(state) {
    return root.querySelector('[data-state="' + state + '"]');
  }

  function fill(el, slot, text) {
    el.querySelectorAll('[data-slot="' + slot + '"]').forEach(function (node) {
      node.textContent = text;
    });
  }

  function show(state, title) {
    root.querySelectorAll("[data-state]").forEach(function (el) {
      el.hidden = el.getAttribute("data-state") !== state;
    });
    document.title = title + " — Atlas Crest LLC";
  }

  function note(text) {
    var el = root.querySelector('[data-slot="note"]');
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  function initials(name) {
    var parts = String(name || "AC").trim().split(/\s+/);
    var first = parts[0] ? parts[0].charAt(0) : "";
    var last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase() || "AC";
  }

  /* The live Eastern clock shows the check just happened on this phone, not in a screenshot. */
  function startClock(el) {
    if (!el) return;
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        weekday: "short", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit", second: "2-digit",
        hour12: true
      });
    } catch (e) {
      fmt = null;
    }
    function tick() {
      var now = new Date();
      el.textContent = (fmt ? fmt.format(now) : now.toLocaleString()) + " ET";
    }
    tick();
    window.setInterval(tick, 1000);
  }

  function renderPhoto(photoBox, name, sources, onHasPhoto, onNoPhoto) {
    if (!photoBox) return;
    function useInitials() {
      while (photoBox.firstChild) photoBox.removeChild(photoBox.firstChild);
      photoBox.classList.remove("has-photo");
      var mono = document.createElement("span");
      mono.textContent = initials(name);
      photoBox.appendChild(mono);
      if (onNoPhoto) onNoPhoto();
    }

    var queue = (sources || []).filter(Boolean);
    function mountImg(imgSrc, isBlobUrl) {
      while (photoBox.firstChild) photoBox.removeChild(photoBox.firstChild);
      var img = document.createElement("img");
      img.alt = "Photo of " + name;
      img.width = 112;
      img.height = 136;
      img.decoding = "async";
      img.addEventListener("error", function () {
        if (isBlobUrl) { try { URL.revokeObjectURL(imgSrc); } catch (e) {} }
        tryNext();
      });
      img.addEventListener("load", function () {
        photoBox.classList.add("has-photo");
        if (onHasPhoto) onHasPhoto();
      });
      img.src = imgSrc;
      photoBox.appendChild(img);
    }

    function tryNext() {
      if (!queue.length) {
        useInitials();
        return;
      }
      var src = queue.shift();
      // Fetch cross-origin Command badge photo via connect-src and display as blob: URL
      // so Cloudflare's strict img-src 'self' data: blob: CSP stays 100% intact with zero violations.
      if (/^https:\/\/command\.atlascrestllc\.com\/api\/public\/verify-badge-photo\?/.test(src)) {
        fetch(src, { cache: "no-store", credentials: "omit" })
          .then(function (r) {
            if (!r.ok) throw new Error("photo " + r.status);
            return r.blob();
          })
          .then(function (blob) {
            mountImg(URL.createObjectURL(blob), true);
          })
          .catch(tryNext);
        return;
      }
      mountImg(src, false);
    }
    tryNext();
  }

  function buildPhotoSources(person, id) {
    var sources = [];
    if (person && typeof person.photo_url === "string" && /^https:\/\/command\.atlascrestllc\.com\/api\/public\/verify-badge-photo\?/.test(person.photo_url)) {
      sources.push(person.photo_url);
    }
    var localPhoto = String((person && person.photo) || "");
    if (/^[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(localPhoto)) {
      sources.push(PHOTO_DIR + localPhoto);
    } else if (/^AC-[A-Z0-9]+$/.test(id)) {
      sources.push(PHOTO_DIR + id + ".jpg");
    }
    return sources;
  }

  function showActive(person, id) {
    var el = card("active");
    var name = String(person.name || "").trim();
    fill(el, "name", name);
    fill(el, "role", String(person.role || "Field Inspector"));
    fill(el, "badge", id);

    renderPhoto(
      el.querySelector('[data-slot="photo"]'),
      name,
      buildPhotoSources(person, id),
      function () {
        note("Make sure the photo and name match the person in front of you. You can also ask to see a photo ID.");
      },
      function () {
        note("Make sure this name matches the name on the badge. You can ask to see a photo ID.");
      }
    );

    startClock(el.querySelector('[data-slot="clock"]'));
    show("active", name + " · Active inspector");
  }

  function showInactive(person, id) {
    var el = card("inactive");
    fill(el, "badge", id);
    var name = String((person && person.name) || "").trim();
    var personWrap = el.querySelector('[data-slot="inactive-person"]');
    if (personWrap && name) {
      personWrap.hidden = false;
      fill(el, "name", name);
      fill(el, "role", String((person && person.role) || "Field Inspector"));
      renderPhoto(
        el.querySelector('[data-slot="photo"]'),
        name,
        buildPhotoSources(person, id)
      );
    } else if (personWrap) {
      personWrap.hidden = true;
    }
    note("");
    show("inactive", "Badge not active");
  }

  function handleLookupResult(person, id, raw) {
    if (!person) {
      var miss = card("notfound");
      fill(miss, "badge", id);
      var inp = miss.querySelector('[data-slot="input"]');
      if (inp) inp.value = raw;
      note("");
      show("notfound", "Badge not found");
    } else if (person.status !== "active") {
      showInactive(person, id);
    } else {
      showActive(person, id);
    }
  }

  function lookupStaticRoster(id, raw) {
    return fetch(ROSTER_URL + "?t=" + Date.now(), { cache: "no-store", credentials: "omit" })
      .then(function (res) {
        if (!res.ok) throw new Error("roster " + res.status);
        return res.json();
      })
      .then(function (data) {
        var badges = (data && data.badges) || [];
        var person = null;
        for (var i = 0; i < badges.length; i++) {
          if (normalize(badges[i].badge) === id) { person = badges[i]; break; }
        }
        handleLookupResult(person, id, raw);
      });
  }

  var params = new URLSearchParams(window.location.search);
  var hasIdParam = params.has("id");
  var raw = (params.get("id") || "").slice(0, 24);
  var trimmedRaw = raw.trim();
  var id = normalize(trimmedRaw);

  if (!hasIdParam || !trimmedRaw) {
    show("lookup", "Verify an Inspector");
    return;
  }

  if (!id) {
    handleLookupResult(null, sanitizeDisplayCode(trimmedRaw), trimmedRaw.replace(/[<>]/g, ""));
    return;
  }

  fetch(LIVE_VERIFY_URL + "?id=" + encodeURIComponent(id) + "&t=" + Date.now(), {
    cache: "no-store",
    credentials: "omit"
  })
    .then(function (res) {
      if (!res.ok) throw new Error("live " + res.status);
      return res.json();
    })
    .then(function (data) {
      if (!data || data.ok !== true) throw new Error("live invalid");
      if (data.found) {
        handleLookupResult({
          badge: data.badge_id || id,
          name: data.name || "",
          role: data.role || "Field Inspector",
          status: data.status === "active" ? "active" : "inactive",
          photo_url: data.photo_url || ""
        }, id, raw);
      } else {
        return lookupStaticRoster(id, raw);
      }
    })
    .catch(function () {
      return lookupStaticRoster(id, raw).catch(function () {
        var retry = card("error").querySelector('[data-slot="retry"]');
        if (retry) retry.href = window.location.href;
        show("error", "Can't check right now");
      });
    });
})();
