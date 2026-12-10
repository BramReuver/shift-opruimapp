/* Nep-Microsoft Graph voor de e2e-test. Geen echt account, geen netwerk.
   - Een OneDrive met een testmap SHIFT-test (2 pagina's), een submap, een gedeelde map,
     een "gedeeld met mij"-item (remoteItem) en een map Documenten die nooit aangeraakt mag worden.
   - DELETE vereist het schrijf-token; daarna geeft GET op het item 404.
   - Eén bestand is "gewijzigd sinds het laden" (412), één bestaat al niet meer (404).
   - Alle verzoeken worden gelogd: GET /__log, POST /__reset.
   Gebruik: const g = await require('./fake-graph.cjs').start(4174) */
const http = require('node:http');

const DAY = 86400000;
const iso = (d) => new Date(Date.now() - d * DAY).toISOString();
const MB = 1024 * 1024;

function tree() {
  const f = (id, name, size, days, extra = {}) => ({ id, name, size, file: { mimeType: 'application/octet-stream' }, eTag: `"${id}-v1"`, lastModifiedDateTime: iso(days), webUrl: `https://example.invalid/${id}`, ...extra });
  const folder = (id, name, n, extra = {}) => ({ id, name, folder: { childCount: n }, ...extra });
  return {
    root: [folder('T', 'SHIFT-test', 9), folder('DOCS', 'Documenten', 2), folder('X', 'Gedeeld met mij', 1, { remoteItem: { id: 'R0' } })],
    T: [
      f('t1', 'Download (1).pdf', 3 * MB, 500),
      f('t2', 'Verslag_v1.docx', 1.2 * MB, 420),
      f('t3', 'Verslag_v2.docx', 1.3 * MB, 30),
      f('t4', 'Schermafbeelding 2024-03-01.png', 2 * MB, 280, { fileSystemInfo: { lastAccessedDateTime: iso(260) } }),
      folder('SUB', 'Oud', 2),
    ],
    'T:2': [
      f('t5', 'Groepsopdracht.docx', 800 * 1024, 300, { shared: { scope: 'users' } }),
      f('t6', 'gewijzigd.xlsx', 500 * 1024, 200),
      f('t7', 'al-weg.txt', 10 * 1024, 365),
      f('t8', 'van een ander.docx', 50 * 1024, 100, { remoteItem: { id: 'R1' } }),
      folder('G', 'Projectgroep', 1, { shared: { scope: 'users' } }),
    ],
    SUB: [f('s1', 'Download (1).pdf', 3 * MB, 700), f('s2', 'Kopie van notities.docx', 40 * 1024, 400)],
    G: [f('g1', 'Notulen.docx', 30 * 1024, 150)],
    DOCS: [f('never1', 'Belangrijk.docx', 100 * 1024, 900), f('never2', 'Paspoort.pdf', 900 * 1024, 900)],
  };
}

async function start(port = 4174) {
  let t = tree();
  let deleted = new Set();
  let log = [];
  const changed = new Set(['t6']);
  const gone = new Set(['t7']);
  const allIds = () => new Set(Object.values(t).flat().map((i) => i.id));

  const server = http.createServer((req, res) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, If-Match, Content-Type', 'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS' };
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { ...cors, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers });
      res.end(body ? JSON.stringify(body) : undefined);
    };
    const url = new URL(req.url, `http://localhost:${port}`);
    if (req.method === 'OPTIONS') return send(204);
    if (url.pathname === '/__log') return send(200, { log, deleted: [...deleted] });
    if (url.pathname === '/__reset') {
      t = tree();
      deleted = new Set();
      log = [];
      return send(204);
    }
    const auth = req.headers.authorization || '';
    log.push({ method: req.method, path: url.pathname, query: url.search, auth, ifMatch: req.headers['if-match'] || null });
    if (!/^Bearer fake-(read|write)-token$/.test(auth)) return send(401, { error: { code: 'InvalidAuthenticationToken' } });
    if (/permanentDelete|recycleBin|restore/i.test(url.pathname)) return send(400, { error: { code: 'forbiddenInTest' } });

    const p = url.pathname.replace(/^\/v1\.0/, '');
    const list = (key, nextKey) => {
      const value = (t[key] || []).filter((i) => !deleted.has(i.id));
      const body = { value };
      if (nextKey) body['@odata.nextLink'] = `http://localhost:${port}/v1.0/me/drive/items/${key}/children?$select=${encodeURIComponent(url.searchParams.get('$select') || '')}&$skiptoken=2`;
      return send(200, body);
    };
    if (req.method === 'GET' && p === '/me/drive/root/children') return list('root');
    let m = p.match(/^\/me\/drive\/items\/([^/]+)\/children$/);
    if (req.method === 'GET' && m) {
      const id = decodeURIComponent(m[1]);
      if (id === 'T') return url.searchParams.get('$skiptoken') ? list('T:2') : list('T', true);
      return t[id] ? list(id) : send(404, { error: { code: 'itemNotFound' } });
    }
    m = p.match(/^\/me\/drive\/items\/([^/]+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      if (req.method === 'GET') return deleted.has(id) || gone.has(id) || !allIds().has(id) ? send(404, { error: { code: 'itemNotFound' } }) : send(200, { id });
      if (req.method === 'DELETE') {
        if (auth !== 'Bearer fake-write-token') return send(403, { error: { code: 'accessDenied' } });
        if (deleted.has(id) || gone.has(id) || !allIds().has(id)) return send(404, { error: { code: 'itemNotFound' } });
        if (changed.has(id)) return send(412, { error: { code: 'resourceModified' } });
        deleted.add(id);
        return send(204);
      }
    }
    return send(404, { error: { code: 'itemNotFound' } });
  });
  await new Promise((r) => server.listen(port, r));
  return { port, close: () => new Promise((r) => server.close(r)) };
}

module.exports = { start };
if (require.main === module) start(Number(process.env.PORT || 4174)).then((g) => console.log(`nep-Graph op http://localhost:${g.port}/v1.0`));
