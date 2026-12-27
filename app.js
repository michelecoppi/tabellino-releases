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

  // Prima e dopo: senza JavaScript restano le due metà affiancate.
  var range = document.getElementById('compare-range');
  if (range) {
    range.hidden = false;
    range.addEventListener('input', function () { range.parentNode.style.setProperty('--cut', range.value + '%'); });
  }

  // Genera la tua squadra: `team.js` (codice del gioco) si scarica solo quando la sezione si avvicina.
  var teamSection = document.getElementById('squadra');
  if (teamSection) {
    var team = null, loading = null;
    var get = function (id) { return document.getElementById(id); };
    var say = function (text) { get('team-status').textContent = text; };
    var seedFromHash = function () { var m = /^#squadra-(\d{1,9})$/.exec(location.hash); return m ? Number(m[1]) : null; };
    var teamLink = function () { return location.href.split('#')[0] + '#squadra-' + team.seed; };
    var show = function (seed) {
      team = window.tabellinoTeam.makeTeam(seed);
      get('team-crest').innerHTML = team.crest;
      get('team-home').innerHTML = team.home;
      get('team-away').innerHTML = team.away;
      get('team-name').replaceChildren(node('span', team.city), document.createTextNode(team.nickname));
      get('team-card').style.setProperty('--team', team.field);
      say('');
    };
    var load = function () {
      loading = loading || new Promise(function (resolve, reject) {
        var script = node('script');
        script.src = 'team.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      }).then(function () {
        var seed = seedFromHash();
        show(seed === null ? Math.floor(Math.random() * 1e9) : seed);
      }).catch(function () { teamSection.hidden = true; });
      return loading;
    };
    var openTeam = function () {
      var seed = seedFromHash();
      if (seed === null) return;
      load().then(function () { if (team.seed !== seed) show(seed); teamSection.scrollIntoView(); });
    };
    teamSection.hidden = false;
    if ('IntersectionObserver' in window) {
      var near = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { near.disconnect(); load(); }
      }, { rootMargin: '900px' });
      near.observe(teamSection);
    } else load();
    window.addEventListener('hashchange', openTeam);
    openTeam();

    get('team-new').addEventListener('click', function () {
      if (!team) return;
      show(Math.floor(Math.random() * 1e9));
      history.replaceState(null, '', '#squadra-' + team.seed);
    });
    get('team-share').addEventListener('click', function () {
      if (!team) return;
      var link = teamLink();
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        navigator.share({ title: team.city + ' ' + team.nickname, text: 'La mia squadra su Tabellino', url: link }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(link).then(function () { say('Link copiato: chi lo apre vede la tua squadra.'); }, function () { say(link); });
      } else say(link);
    });
    get('team-image').addEventListener('click', function () {
      if (!team) return;
      var shown = team;
      say('Preparo l’immagine…');
      fetch('assets/fonts/barlow-condensed-latin-800-normal.woff2').then(function (r) { return r.blob(); }).then(function (blob) {
        return new Promise(function (resolve) { var f = new FileReader(); f.onload = function () { resolve(f.result); }; f.readAsDataURL(blob); });
      }).then(function (font) {
        // Gli stemmi hanno misure proprie: qui le cambio e li poso nel riquadro.
        var place = function (svg, x, y, w, h) {
          return svg.replace(/^<svg([^>]*)>/, function (_, a) {
            return '<svg xmlns="http://www.w3.org/2000/svg"' + a.replace(/ (width|height|x|y)="[^"]*"/g, '') + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '">';
          });
        };
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><style>@font-face{font-family:"Barlow Condensed";font-weight:800;src:url(' + font + ')}text{font-family:"Barlow Condensed",sans-serif;font-weight:800}</style>' +
          '<rect width="1200" height="630" fill="#090f1d"/><rect width="1200" height="16" fill="' + shown.field + '"/><rect y="614" width="1200" height="16" fill="' + shown.accent + '"/>' +
          place(shown.crest, 70, 100, 390, 429) +
          '<text x="520" y="190" font-size="68" fill="#b8c5d9">' + shown.city.toUpperCase() + '</text><text x="516" y="310" font-size="132" fill="#f4efe5"' + (shown.nickname.length > 9 ? ' textLength="620" lengthAdjust="spacingAndGlyphs"' : '') + '>' + shown.nickname.toUpperCase() + '</text>' +
          place(shown.home, 520, 350, 170, 200) + place(shown.away, 710, 350, 170, 200) +
          '<text x="1130" y="560" font-size="40" fill="#ff657d" text-anchor="end">TABELLINO</text></svg>';
        var image = new Image();
        image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        return image.decode().then(function () {
          var canvas = node('canvas');
          canvas.width = 1200; canvas.height = 630;
          canvas.getContext('2d').drawImage(image, 0, 0);
          URL.revokeObjectURL(image.src);
          return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
        });
      }).then(function (png) {
        var link = node('a');
        link.href = URL.createObjectURL(png);
        link.download = (shown.city + '-' + shown.nickname).toLowerCase() + '.png';
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 10000);
        say('Immagine scaricata.');
      }).catch(function () { say('Non riesco a creare l’immagine in questo browser.'); });
    });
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
