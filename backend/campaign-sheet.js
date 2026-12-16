// Live reader for the WhatsApp campaign tracker Google Sheet ("Posts" tab).
// Uses the sheet's .xlsx export (zero dependencies, built-in Node zlib) so cell
// hyperlinks (=HYPERLINK(...) and Cmd+K links) and dates come through intact
// with zero cache delay when General access is "Anyone with the link: Viewer".
const zlib = require('zlib');

const CAMPAIGN_SHEET_ID = '1PKCdFszUHc3HPdcWEZaHkEZWfPqyqATUPl-kfRSndxY';
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

const unesc = s => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const attr = (tag, k) => {
  const m = tag.match(new RegExp('(?:^|\\s)' + k + '="([^"]*)"'));
  return m ? unesc(m[1]) : '';
};

function unzip(buf) {
  let eocd = buf.length - 22;
  const min = Math.max(0, buf.length - 65557);
  while (eocd >= min && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < min) throw new Error('Invalid xlsx archive');
  const count = buf.readUInt16LE(eocd + 10), cdOff = buf.readUInt32LE(eocd + 16);
  const out = {};
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lhoff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8');
    const dataOff = lhoff + 30 + buf.readUInt16LE(lhoff + 26) + buf.readUInt16LE(lhoff + 28);
    const raw = buf.subarray(dataOff, dataOff + csize);
    if (name.startsWith('xl/') && (name.endsWith('.xml') || name.endsWith('.rels'))) {
      out[name] = (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8');
    }
    p += 46 + nlen + elen + clen;
  }
  return out;
}

function parseDate(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d+(\.\d+)?$/.test(s)) return new Date(Math.round((+s - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?/);
  if (m) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (mo) {
      const y = m[3] ? +m[3] : (mo >= 11 ? 2026 : 2027);
      return `${y}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
    }
  }
  return s;
}

function driveId(s) {
  if (!s) return null;
  const m = String(s).match(/\/file\/d\/([A-Za-z0-9_-]+)/)
    || String(s).match(/\/d\/([A-Za-z0-9_-]{20,})/)
    || String(s).match(/[?&]id=([A-Za-z0-9_-]+)/)
    || String(s).trim().match(/^([A-Za-z0-9_-]{25,})$/);
  return m ? m[1] : null;
}

function parseCampaignXlsx(buf) {
  const files = unzip(buf);
  const ssXml = files['xl/sharedStrings.xml'] || '';
  const sst = [...ssXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m =>
    [...m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(t => unesc(t[1])).join('')
  );

  const wb = files['xl/workbook.xml'] || '';
  const wbRels = files['xl/_rels/workbook.xml.rels'] || '';
  const sheets = [...wb.matchAll(/<sheet\b([^>]*)\/?>/g)].map(m => ({ name: attr(m[1], 'name'), rid: attr(m[1], 'r:id') }));
  const chosen = sheets.find(s => s.name.toLowerCase() === 'posts') || sheets[0];
  if (!chosen) throw new Error('No worksheet found');

  const wbRelMap = {};
  for (const m of wbRels.matchAll(/<Relationship\b([^>]*)\/?>/g)) wbRelMap[attr(m[1], 'Id')] = attr(m[1], 'Target');
  const target = (wbRelMap[chosen.rid] || 'worksheets/sheet1.xml').replace(/^\//, '');
  const sheetPath = target.startsWith('xl/') ? target : 'xl/' + target;
  const relsPath = sheetPath.replace(/([^/]+)$/, '_rels/$1.rels');

  const sXml = files[sheetPath];
  if (!sXml) throw new Error('Worksheet XML missing: ' + sheetPath);
  const relMap = {};
  for (const m of (files[relsPath] || '').matchAll(/<Relationship\b([^>]*)\/?>/g)) relMap[attr(m[1], 'Id')] = attr(m[1], 'Target');
  const cellLinks = {};
  for (const m of sXml.matchAll(/<hyperlink\b([^>]*)\/?>/g)) {
    const ref = attr(m[1], 'ref'), rid = attr(m[1], 'r:id'), loc = attr(m[1], 'location');
    if (ref) cellLinks[ref] = (rid && relMap[rid]) || loc || '';
  }

  let colMap = { n: 'A', d: 'B', post: 'C', goal: 'D', status: 'E', phase: 'F', copy: 'G', wa: 'H', brief: 'I', link: 'J' };
  const posts = [];

  for (const rm of sXml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rnum = +attr(rm[1], 'r');
    const cols = {}, forms = {}, refs = {};
    for (const cm of rm[2].matchAll(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const fullRef = attr(cm[1], 'r');
      const col = fullRef.replace(/\d+/g, '');
      const t = attr(cm[1], 't');
      const body = cm[2] || '';
      const fm = body.match(/<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/);
      const vm = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
      let val = '';
      if (t === 'inlineStr') val = [...body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(x => unesc(x[1])).join('');
      else if (vm) val = t === 's' ? (sst[+vm[1]] ?? '') : unesc(vm[1]);
      cols[col] = val;
      if (fm) forms[col] = unesc(fm[1]);
      refs[col] = fullRef;
    }

    if (rnum === 1) {
      const byHeader = {};
      for (const [c, label] of Object.entries(cols)) {
        const h = String(label || '').trim().toLowerCase();
        if (h === '#' || h === 'no' || h === 'post #') byHeader.n = c;
        else if (h.startsWith('send date') || h === 'date') byHeader.d = c;
        else if (h === 'post' || h === 'title') byHeader.post = c;
        else if (h.startsWith('goal')) byHeader.goal = c;
        else if (h.startsWith('status')) byHeader.status = c;
        else if (h.startsWith('phase')) byHeader.phase = c;
        else if (h.startsWith('post copy') || h === 'copy') byHeader.copy = c;
        else if (h.startsWith('whatsapp') || h.includes('caption')) byHeader.wa = c;
        else if (h.includes('brief')) byHeader.brief = c;
        else if (h.includes('creative link') || h.includes('drive')) byHeader.link = c;
      }
      colMap = { ...colMap, ...byHeader };
      continue;
    }

    const n = parseInt(cols[colMap.n], 10);
    const title = String(cols[colMap.post] || '').trim();
    if (!n || !title) continue;
    const d = parseDate(cols[colMap.d]);
    if (!d) continue;

    const lc = colMap.link;
    const linkRaw = forms[lc] || cellLinks[refs[lc]] || cols[lc] || '';
    const did = driveId(linkRaw);
    const p = {
      n,
      d,
      post: title,
      goal: String(cols[colMap.goal] || '').replace(/\r\n/g, '\n').trim(),
      status: String(cols[colMap.status] || '').trim(),
      phase: String(cols[colMap.phase] || '').trim(),
      copy: String(cols[colMap.copy] || '').replace(/\r\n/g, '\n').trim(),
      wa: String(cols[colMap.wa] || '').replace(/\r\n/g, '\n').trim(),
      brief: String(cols[colMap.brief] || '').replace(/\r\n/g, '\n').trim(),
      drive: did
    };
    const linkText = String(cols[lc] || '').trim();
    if (!did && linkText) p.note = linkText;
    posts.push(p);
  }
  return posts;
}

async function fetchCampaignPosts(sheetId) {
  const id = sheetId || CAMPAIGN_SHEET_ID;
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/export?format=xlsx`;
  const r = await fetch(url, {
    cache: 'no-store',
    headers: { 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('Google Sheet HTTP ' + r.status);
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('text/html')) throw new Error('Google Sheet requires link-sharing access');
  const buf = Buffer.from(await r.arrayBuffer());
  return parseCampaignXlsx(buf);
}

async function probeDrivePublic(id) {
  if (!id || !/^[A-Za-z0-9_-]{15,80}$/.test(id)) return false;
  try {
    const r = await fetch(`https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w200`, {
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(4000)
    });
    return r.ok && (r.headers.get('content-type') || '').startsWith('image/');
  } catch {
    return false;
  }
}

async function fetchDriveCreative(id) {
  if (!id || !/^[A-Za-z0-9_-]{15,80}$/.test(id)) return null;
  try {
    const r = await fetch(`https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=s0`, {
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000)
    });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !ct.startsWith('image/')) return null;
    return { buf: Buffer.from(await r.arrayBuffer()), type: ct };
  } catch {
    return null;
  }
}

module.exports = { CAMPAIGN_SHEET_ID, parseCampaignXlsx, fetchCampaignPosts, probeDrivePublic, fetchDriveCreative };
