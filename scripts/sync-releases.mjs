import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const repo = 'michelecoppi/tabellino-releases';
const hub = 'https://github.com/' + repo + '/releases';
const api = 'https://api.github.com/repos/' + repo + '/releases';
const dir = process.env.TABELLINO_SITE_DIR ?? 'dist';
const decode = new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'Europe/Rome' });
const formatting = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const escape = (x) => String(x).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const plain = (x) => x.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|\x60/g, '');

function parse(body) {
  const groups = [{ title: 'In breve', lines: [] }];
  let current = groups[0];
  for (const raw of String(body ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(?:#{1,6}\s+(.+)|\*\*([^*]+)\*\*[:]?)$/.exec(line);
    if (heading) {
      current = { title: plain(heading[1] ?? heading[2]), lines: [] };
      groups.push(current);
    } else {
      current.lines.push(plain(line.replace(/^[-*+]\s+/, '')));
    }
  }
  return groups.filter((g) => g.lines.length > 0);
}

function normalize(r) {
  if (r?.draft || r?.prerelease || !/^v\d+\.\d+\.\d+$/.test(r?.tag_name ?? '')) return null;
  const published = new Date(r.published_at);
  if (!Number.isFinite(published.getTime())) return null;
  const tag = r.tag_name;
  const a = r.assets?.find((x) => /^Tabellino_[\d.]+_x64-setup\.exe$/i.test(x.name));
  const canonicalAsset = a ? hub + '/download/' + tag + '/' + a.name : '';
  return {
    version: tag.slice(1), tag, date: decode.format(published), url: hub + '/tag/' + tag,
    setup: a?.browser_download_url === canonicalAsset && a?.size > 0 ? {
      url: canonicalAsset, size: formatting.format(a.size / 1048576) + ' MB',
      checksum: /^sha256:[a-f0-9]{64}$/.test(a.digest ?? '') ? a.digest.slice(7) : '',
    } : null,
    groups: parse(r.body),
  };
}

async function source(input) {
  if (input) return JSON.parse(await readFile(input, 'utf8'));
  const all = [];
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(api + '?per_page=100&page=' + page, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw Error('GitHub Releases: HTTP ' + res.status);
    const entries = await res.json();
    if (!Array.isArray(entries)) throw Error('Risposta GitHub non valida.');
    all.push(...entries);
    if (entries.length < 100) return all;
  }
  throw Error('Limite di paginazione raggiunto.');
}

const data = (await source(process.argv[2])).map(normalize).filter(Boolean);
const latest = data[0];
if (!latest?.setup) throw Error('L’ultima release stabile non ha un installer Windows valido: mantengo i dati esistenti.');
const patch = (html, section, fragment) => {
  const rx = new RegExp('(<!-- '+section+':start -->)[\\s\\S]*?(<!-- '+section+':end -->)');
  if (!rx.test(html)) throw Error('Blocco mancante: ' + section);
  return html.replace(rx, (_, a, b) => a + '\n' + fragment + '\n          ' + b);
};
const safeGroups = latest.groups.filter((g) => g.title !== 'In breve' && g.title.toLowerCase() !== 'online');
const featured = safeGroups.length ? safeGroups.slice(0, 3) : latest.groups.slice(0, 3);
const intro = safeGroups.length ? latest.groups.find((g) => g.title === 'In breve')?.lines[0] : null;
const online = latest.groups.find((g) => g.title.toLowerCase() === 'online');
const featHtml = `          <article class="featured" id="release-${latest.tag}">
            <div class="featured-top">
              <div><p class="release-tag">Release in primo piano · ${escape(latest.date)}</p><h3>Versione ${latest.version}</h3></div>
              <a href="${latest.url}">Note complete su GitHub</a>
            </div>
            ${intro ? '<p class="release-intro">'+escape(intro)+'</p>' : ''}
            ${featured.length ? '<ul class="release-highlights">'+featured.map((g) => '<li><strong>'+escape(g.title)+'</strong><p>'+escape(g.lines[0])+'</p></li>').join('')+'</ul>' : ''}
            ${online?.lines[0] ? '<p class="online-note"><strong>Lega online:</strong> '+escape(online.lines[0])+'</p>' : ''}
          </article>`;
const panel = `          <p class="release-tag">Windows · x64</p>
          <a class="button" href="${latest.setup.url}">Scarica Tabellino ${latest.version}</a>
          <p class="download-meta">${escape(latest.setup.size)} · ${escape(latest.date)}</p>
          ${latest.setup.checksum ? '<details class="checksum"><summary>SHA-256 del file</summary><code>'+latest.setup.checksum+'</code></details>' : ''}`;
const index = join(dir, 'index.html');
let html = await readFile(index, 'utf8');
html = patch(html, 'release-featured', featHtml);
html = patch(html, 'release-panel', panel);
html = patch(html, 'release-download', `            <a class="button" id="hero-download" href="${latest.setup.url}">Scarica per Windows</a>`);
await writeFile(index, html);
await writeFile(join(dir, 'releases-data.js'), 'window.tabellinoReleases = '+JSON.stringify(data,null,2)+';\n');
console.log(data.length + ' release incluse; installer ' + latest.tag + ' (' + latest.setup.size + ').');
