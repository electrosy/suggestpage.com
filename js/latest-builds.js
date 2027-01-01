/*! latest-builds.js — render the 3 newest changelog Atom entries on the home pages.
 *  Fetches /changelog/feed.xml (same origin), parses with DOMParser, and writes
 *  titles and dates with textContent. If fetch or parse fails, the static
 *  fallback line stays visible. Never throws uncaught.
 */
(function () {
  'use strict';

  var FEED_URL = '/changelog/feed.xml';
  var LIMIT = 3;
  var ATOM_NS = 'http://www.w3.org/2005/Atom';

  function childText(el, localName) {
    if (!el) return '';
    var nodes = el.getElementsByTagNameNS(ATOM_NS, localName);
    if (!nodes.length) nodes = el.getElementsByTagName(localName);
    if (!nodes.length) return '';
    return String(nodes[0].textContent || '').replace(/\s+/g, ' ').trim();
  }

  function dayFrom(raw) {
    if (!raw) return '';
    var day = String(raw).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
    var d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1);
    var dd = String(d.getUTCDate());
    if (m.length < 2) m = '0' + m;
    if (dd.length < 2) dd = '0' + dd;
    return y + '-' + m + '-' + dd;
  }

  function parseEntries(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (!doc || !doc.documentElement) return [];
    if (doc.getElementsByTagName('parsererror').length) return [];
    var entries = doc.getElementsByTagNameNS(ATOM_NS, 'entry');
    if (!entries.length) entries = doc.getElementsByTagName('entry');
    var items = [];
    var i, entry, title, summary, published, updated, sortKey, day;
    for (i = 0; i < entries.length; i++) {
      entry = entries[i];
      title = childText(entry, 'title');
      summary = childText(entry, 'summary') || childText(entry, 'content');
      published = childText(entry, 'published');
      updated = childText(entry, 'updated');
      sortKey = published || updated;
      day = dayFrom(sortKey);
      if (!title && !summary) continue;
      items.push({
        title: title || summary,
        day: day,
        sort: sortKey || ''
      });
    }
    items.sort(function (a, b) {
      if (a.sort === b.sort) return 0;
      return a.sort < b.sort ? 1 : -1;
    });
    return items.slice(0, LIMIT);
  }

  function clearList(list) {
    while (list.firstChild) list.removeChild(list.firstChild);
  }

  function showFallback(section) {
    var list = section.querySelector('[data-latest-builds-list]');
    var fallback = section.querySelector('[data-latest-builds-fallback]');
    if (list) {
      clearList(list);
      list.hidden = true;
    }
    if (fallback) fallback.hidden = false;
  }

  function render(section, items) {
    var list = section.querySelector('[data-latest-builds-list]');
    var fallback = section.querySelector('[data-latest-builds-fallback]');
    var i, item, li, time, span;
    if (!list) return;
    clearList(list);
    for (i = 0; i < items.length; i++) {
      item = items[i];
      li = document.createElement('li');
      time = document.createElement('time');
      if (item.day) time.setAttribute('datetime', item.day);
      time.textContent = item.day || '';
      span = document.createElement('span');
      span.setAttribute('dir', 'auto');
      span.textContent = item.title;
      li.appendChild(time);
      li.appendChild(span);
      list.appendChild(li);
    }
    list.hidden = false;
    if (fallback) fallback.hidden = true;
  }

  function boot() {
    var section = document.querySelector('[data-latest-builds]');
    if (!section) return;
    try {
      if (typeof fetch !== 'function' || typeof DOMParser !== 'function') {
        showFallback(section);
        return;
      }
      fetch(FEED_URL, { credentials: 'same-origin' })
        .then(function (res) {
          if (!res || !res.ok) throw new Error('feed');
          return res.text();
        })
        .then(function (text) {
          var items = parseEntries(text);
          if (!items.length) {
            showFallback(section);
            return;
          }
          render(section, items);
        })
        .catch(function () {
          showFallback(section);
        });
    } catch (e) {
      showFallback(section);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
