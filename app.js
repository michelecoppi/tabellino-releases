(function () {
  'use strict';
  function node(tag, value) {
    var el = document.createElement(tag);
    if (value) el.textContent = value;
    return el;
  }

  var archive = document.getElementById('release-list');
  var input = document.getElementById('release-search');
  var count = document.getElementById('release-count');
  var releases = (window.tabellinoReleases || []).slice(1);
  function clean(s) {
    return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it');
  }
  function render() {
    var query = clean(input.value.trim());
    archive.replaceChildren();
    var found = releases.filter(function (r) {
      return !query || clean([r.version, r.date].concat(r.groups.flatMap(function (g) { return [g.title].concat(g.lines); })).join(' ')).includes(query);
    });
    count.textContent = found.length === 0 ? 'Nessuna versione precedente corrisponde alla ricerca.' : found.length + (found.length === 1 ? ' versione precedente' : ' versioni precedenti');
    found.forEach(function (r) {
      var details = node('details');
      details.className = 'release-row';
      details.id = 'release-' + r.tag;
      var summary = node('summary');
      var info = node('span');
      info.className = 'release-summary';
      info.append(node('span', 'Versione ' + r.version), node('small', r.date));
      summary.append(info);
      details.append(summary);
      r.groups.forEach(function (g) {
        details.append(node('strong', g.title));
        var items = node('ul');
        g.lines.forEach(function (line) { items.append(node('li', line)); });
        details.append(items);
      });
      var links = node('p');
      var permalink = node('a', 'Link a questa versione');
      permalink.href = '#' + details.id;
      var official = node('a', 'Release su GitHub');
      official.href = r.url;
      links.append(permalink, document.createTextNode(' · '), official);
      links.style.marginBlock = '0.5rem 1rem';
      details.append(links);
      archive.append(details);
    });
  }
  function openHash() {
    var id = location.hash.slice(1);
    var target = document.getElementById(id);
    if (!target && /^release-v\d+\.\d+\.\d+$/.test(id) && releases.some(function (r) { return 'release-' + r.tag === id; })) {
      input.value = '';
      render();
      target = document.getElementById(id);
    }
    if (!target) return;
    if (target.tagName === 'DETAILS') target.open = true;
    if (id.startsWith('release-') || id === 'primo-avvio') target.scrollIntoView();
  }
  if (releases.length) {
    document.getElementById('archive-controls').hidden = false;
    input.addEventListener('input', render);
    render();
  }
  window.addEventListener('hashchange', openHash);
  openHash();

  // Video di apertura: parte da solo solo se è in vista e se chi guarda non ha chiesto meno movimento
  // o meno dati. Senza JavaScript restano i comandi del browser.
  var video = document.getElementById('hero-video');
  var toggle = document.getElementById('video-toggle');
  if (video && toggle && 'IntersectionObserver' in window) {
    var saveData = navigator.connection && navigator.connection.saveData;
    var wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches && !saveData;
    var play = function () { var p = video.play(); if (p) p.catch(function () {}); };
    var label = function () { toggle.textContent = video.paused ? 'Guarda' : 'Pausa'; };
    video.controls = false;
    toggle.hidden = false;
    label();
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    toggle.addEventListener('click', function () {
      wanted = video.paused;
      if (wanted) play(); else video.pause();
    });
    new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting) video.pause();
      else if (wanted) play();
    }, { threshold: 0.25 }).observe(video);
  }

  var dialog = document.getElementById('zoom');
  var caption = document.getElementById('zoom-title');
  var picture = document.getElementById('zoom-image');
  if (dialog && typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-zoom]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        var thumbnail = link.querySelector('img');
        picture.src = link.href;
        picture.alt = thumbnail.alt;
        caption.textContent = link.dataset.zoom;
        dialog.showModal();
      });
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) {
        var box = dialog.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
      }
    });
  }
})();
