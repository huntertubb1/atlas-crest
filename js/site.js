/* Atlas Crest LLC — site interactions.
   Local UI state: mobile nav drawer, apply track switcher, tab strips,
   and audience switcher + need chips (Home contact, Contact page). Nothing persisted. */

(function () {
  "use strict";

  /* activate non-blocking web fonts (CSP-safe: zero inline onload handlers) */
  document.querySelectorAll('link[data-async-fonts]').forEach(function (lnk) {
    lnk.media = "all";
  });

  /* mobile nav drawer */
  var burger = document.querySelector(".ac-burger");
  if (burger) {
    burger.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* apply page track switcher — shows one track form at a time */
  var trackRoot = document.querySelector("[data-apply-tracks]");
  if (trackRoot) {
    var trackBtns = document.querySelectorAll("[data-track-btn]");
    var trackPanels = document.querySelectorAll("[data-track-panel]");
    function activateTrack(key, scroll) {
      var chosen = key === "office" ? "office" : "field";
      trackBtns.forEach(function (btn) {
        var on = btn.getAttribute("data-track-btn") === chosen;
        btn.classList.toggle("is-active", on);
        if (btn.tagName === "BUTTON") {
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        } else {
          btn.removeAttribute("aria-pressed");
          if (on) btn.setAttribute("aria-current", "true");
          else btn.removeAttribute("aria-current");
        }
      });
      trackPanels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-track-panel") !== chosen;
      });
      if (scroll) {
        var target = (scroll === true ? null : document.getElementById(scroll)) || document.getElementById(chosen);
        if (target && typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    }
    trackBtns.forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        var key = btn.getAttribute("data-track-btn");
        if (btn.tagName === "A") ev.preventDefault();
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#" + key);
        }
        var href = btn.getAttribute("href") || "";
        var scrollTarget = btn.hasAttribute("data-track-scroll") ? (href.indexOf("#") === 0 ? href.slice(1) : true) : false;
        activateTrack(key, scrollTarget);
      });
    });
    function syncFromHash() {
      var h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
      activateTrack(h === "office" ? "office" : "field", false);
    }
    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();
  }

  /* tab strips — container: [data-tabs]; buttons: [data-tab="i"];
     panels: [data-tab-panel="i"]. First tab selected by default. */
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabs = root.querySelectorAll("[data-tab]");
    var panels = root.querySelectorAll("[data-tab-panel]");
    function select(i) {
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-tab") === i;
        t.classList.toggle("is-selected", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach(function (p) {
        p.hidden = p.getAttribute("data-tab-panel") !== i;
      });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { select(t.getAttribute("data-tab")); });
    });
    select(tabs.length ? tabs[0].getAttribute("data-tab") : "0");
  });

  /* audience switcher — form: [data-aud-form]; radios: name="audience";
     swap targets carry data-aud-0/1/2 text on [data-aud-swap] (textContent)
     or [data-aud-placeholder] (placeholder attr); chip sets: [data-chip-set="i"].
     Changing audience clears any checked chips. */
  document.querySelectorAll("[data-aud-form]").forEach(function (form) {
    var radios = form.querySelectorAll('input[name="audience"]');
    function apply(val) {
      form.querySelectorAll("[data-aud-swap]").forEach(function (el) {
        el.textContent = el.getAttribute("data-aud-" + val) || el.textContent;
      });
      form.querySelectorAll("[data-aud-placeholder]").forEach(function (el) {
        el.placeholder = el.getAttribute("data-aud-" + val) || el.placeholder;
      });
      form.querySelectorAll("[data-chip-set]").forEach(function (set) {
        var on = set.getAttribute("data-chip-set") === val;
        set.hidden = !on;
        set.querySelectorAll('input[type="checkbox"]').forEach(function (c) {
          if (!on) c.checked = false;
        });
      });
    }
    radios.forEach(function (r) {
      r.addEventListener("change", function () { apply(r.value); });
    });
    var checked = form.querySelector('input[name="audience"]:checked');
    apply(checked ? checked.value : "0");
  });
})();
