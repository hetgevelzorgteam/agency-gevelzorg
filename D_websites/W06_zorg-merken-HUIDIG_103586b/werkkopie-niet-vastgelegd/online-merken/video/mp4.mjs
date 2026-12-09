// Leest een MP4 uit Chrome (MediaRecorder schrijft "gefragmenteerde" MP4) en schrijft er een gewone MP4 van:
// één moov met volledige tabellen en de juiste duur vooraan (faststart), zodat elke app en elk sociaal netwerk hem goed leest.
// Gebruik: node mp4.mjs in.mp4 [uit.mp4]   (zonder uit: toont alleen de sporen, frames en duur)
import { readFileSync, writeFileSync } from "node:fs";

function dozen(buf, van = 0, tot = buf.length) {
  const uit = [];
  for (let p = van; p + 8 <= tot;) {
    let grootte = buf.readUInt32BE(p), kop = 8; const type = buf.toString("latin1", p + 4, p + 8);
    if (grootte === 1) { grootte = Number(buf.readBigUInt64BE(p + 8)); kop = 16; } else if (grootte === 0) grootte = tot - p;
    uit.push({ type, start: p, kop: p + kop, eind: p + grootte }); p += grootte;
  }
  return uit;
}
const kind = (buf, doos, type) => dozen(buf, doos.kop, doos.eind).find((d) => d.type === type);
const pad = (buf, doos, ...types) => types.reduce((d, t) => d && kind(buf, d, t), doos);
const CONTAINER = new Set(["moov", "trak", "mdia", "minf", "stbl", "dinf", "edts", "mvex", "moof", "traf"]);

export function lees(bestand) {
  const buf = readFileSync(bestand), top = dozen(buf);
  const moov = top.find((d) => d.type === "moov");
  const sporen = new Map();
  for (const trak of dozen(buf, moov.kop, moov.eind).filter((d) => d.type === "trak")) {
    const tkhd = kind(buf, trak, "tkhd"), v = buf[tkhd.kop];
    const trackId = buf.readUInt32BE(tkhd.kop + (v ? 20 : 12));
    const mdhd = pad(buf, trak, "mdia", "mdhd"), mv = buf[mdhd.kop];
    const tijdschaal = buf.readUInt32BE(mdhd.kop + (mv ? 20 : 12));
    const hdlr = pad(buf, trak, "mdia", "hdlr"), soort = buf.toString("latin1", hdlr.kop + 8, hdlr.kop + 12);
    sporen.set(trackId, { trackId, trak, tijdschaal, soort, monsters: [], tkhd, mdhd });
  }
  const trex = new Map();
  const mvex = kind(buf, moov, "mvex");
  if (mvex) for (const t of dozen(buf, mvex.kop, mvex.eind).filter((d) => d.type === "trex"))
    trex.set(buf.readUInt32BE(t.kop + 4), { duur: buf.readUInt32BE(t.kop + 12), grootte: buf.readUInt32BE(t.kop + 16), vlag: buf.readUInt32BE(t.kop + 20) });
  for (const moof of top.filter((d) => d.type === "moof")) {
    for (const traf of dozen(buf, moof.kop, moof.eind).filter((d) => d.type === "traf")) {
      const tfhd = kind(buf, traf, "tfhd"), tf = buf.readUInt32BE(tfhd.kop) & 0xffffff; let q = tfhd.kop + 4;
      const tid = buf.readUInt32BE(q); q += 4; const def = { ...(trex.get(tid) || { duur: 0, grootte: 0, vlag: 0 }) };
      let basis = moof.start;
      if (tf & 1) { basis = Number(buf.readBigUInt64BE(q)); q += 8; }
      if (tf & 2) q += 4;
      if (tf & 8) { def.duur = buf.readUInt32BE(q); q += 4; }
      if (tf & 0x10) { def.grootte = buf.readUInt32BE(q); q += 4; }
      if (tf & 0x20) { def.vlag = buf.readUInt32BE(q); q += 4; }
      for (const trun of dozen(buf, traf.kop, traf.eind).filter((d) => d.type === "trun")) {
        const kv = buf.readUInt32BE(trun.kop), versie = kv >>> 24, f = kv & 0xffffff; let r = trun.kop + 4;
        const n = buf.readUInt32BE(r); r += 4; let pos = basis;
        if (f & 1) { pos = basis + buf.readInt32BE(r); r += 4; }
        let eersteVlag = null; if (f & 4) { eersteVlag = buf.readUInt32BE(r); r += 4; }
        for (let i = 0; i < n; i++) {
          const m = { duur: def.duur, grootte: def.grootte, vlag: i === 0 && eersteVlag !== null ? eersteVlag : def.vlag, cts: 0 };
          if (f & 0x100) { m.duur = buf.readUInt32BE(r); r += 4; }
          if (f & 0x200) { m.grootte = buf.readUInt32BE(r); r += 4; }
          if (f & 0x400) { m.vlag = buf.readUInt32BE(r); r += 4; }
          if (f & 0x800) { m.cts = versie ? buf.readInt32BE(r) : buf.readUInt32BE(r); r += 4; }
          m.data = buf.subarray(pos, pos + m.grootte); pos += m.grootte;
          sporen.get(tid).monsters.push(m);
        }
      }
    }
  }
  return { buf, moov, sporen: [...sporen.values()] };
}

// ---------- schrijven ----------
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const doos = (type, ...delen) => { const inhoud = Buffer.concat(delen.flat()); return Buffer.concat([u32(8 + inhoud.length), Buffer.from(type, "latin1"), inhoud]); };
const vol = (type, versie, vlag, ...delen) => doos(type, u32(((versie << 24) | vlag) >>> 0), ...delen);
const tabel = (type, rijen) => vol(type, 0, 0, u32(rijen.length), ...rijen.map((r) => Buffer.concat(r.map(u32))));
const rle = (waarden) => { const uit = []; for (const w of waarden) { const l = uit.at(-1); if (l && l[1] === w) l[0]++; else uit.push([1, w]); } return uit; };

export function schrijf(info, uitBestand) {
  const { buf, moov, sporen } = info;
  const mvhd = kind(buf, moov, "mvhd"), mvVersie = buf[mvhd.kop];
  const filmSchaal = buf.readUInt32BE(mvhd.kop + (mvVersie ? 20 : 12));
  const duurIn = (s) => s.monsters.reduce((t, m) => t + m.duur, 0);
  const filmDuur = Math.max(...sporen.map((s) => Math.round(duurIn(s) / s.tijdschaal * filmSchaal)));
  // eerst moov met tijdelijke offsets bouwen om de grootte te kennen, daarna met echte offsets
  const bouw = (mdatStart) => {
    let pos = mdatStart + 8;
    const traks = sporen.map((s) => {
      const offsets = s.monsters.map((m) => { const o = pos; pos += m.grootte; return o; });
      const stsdDoos = pad(buf, s.trak, "mdia", "minf", "stbl", "stsd");
      const stsd = buf.subarray(stsdDoos.start, stsdDoos.eind);
      const stbl = doos("stbl", stsd,
        tabel("stts", rle(s.monsters.map((m) => m.duur))),
        ...(s.monsters.some((m) => m.cts) ? [vol("ctts", 1, 0, u32(rle(s.monsters.map((m) => m.cts)).length), ...rle(s.monsters.map((m) => m.cts)).map(([n, w]) => Buffer.concat([u32(n), u32(w)])))] : []),
        ...(s.soort === "vide" ? [tabel("stss", s.monsters.map((m, i) => [(m.vlag & 0x10000) ? 0 : i + 1]).filter(([i]) => i))] : []),
        tabel("stsc", [[1, 1, 1]]),
        vol("stsz", 0, 0, u32(0), u32(s.monsters.length), ...s.monsters.map((m) => u32(m.grootte))),
        tabel("stco", offsets.map((o) => [o])));
      const minf = pad(buf, s.trak, "mdia", "minf");
      const kop = dozen(buf, minf.kop, minf.eind).filter((d) => d.type !== "stbl").map((d) => buf.subarray(d.start, d.eind));
      const mdia = pad(buf, s.trak, "mdia");
      const mdhdOud = buf.subarray(s.mdhd.start, s.mdhd.eind), mdhd = Buffer.from(mdhdOud), mv = mdhd[8];
      if (mv) mdhd.writeBigUInt64BE(BigInt(duurIn(s)), 8 + 4 + 20); else mdhd.writeUInt32BE(duurIn(s), 8 + 4 + 12);
      const hdlr = kind(buf, mdia, "hdlr");
      const tkhd = Buffer.from(buf.subarray(s.tkhd.start, s.tkhd.eind)), tv = tkhd[8], d = Math.round(duurIn(s) / s.tijdschaal * filmSchaal);
      if (tv) tkhd.writeBigUInt64BE(BigInt(d), 8 + 4 + 24); else tkhd.writeUInt32BE(d, 8 + 4 + 16);
      return doos("trak", tkhd, doos("mdia", mdhd, buf.subarray(hdlr.start, hdlr.eind), doos("minf", ...kop, stbl)));
    });
    const mv = Buffer.from(buf.subarray(mvhd.start, mvhd.eind));
    if (mvVersie) mv.writeBigUInt64BE(BigInt(filmDuur), 8 + 4 + 20); else mv.writeUInt32BE(filmDuur, 8 + 4 + 12);
    return doos("moov", mv, ...traks);
  };
  const ftyp = doos("ftyp", Buffer.from("isom", "latin1"), u32(512), Buffer.from("isomiso2avc1mp41", "latin1"));
  const proefMoov = bouw(0);
  const moovNieuw = bouw(ftyp.length + proefMoov.length);
  const data = sporen.flatMap((s) => s.monsters.map((m) => m.data));
  const mdat = Buffer.concat([u32(8 + data.reduce((t, d) => t + d.length, 0)), Buffer.from("mdat", "latin1"), ...data]);
  writeFileSync(uitBestand, Buffer.concat([ftyp, moovNieuw, mdat]));
}

// ---------- nieuwe MP4 uit WebCodecs-stukken (render.html) ----------
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n & 0xffff); return b; };
const nul = (n) => Buffer.alloc(n);
const MATRIX = Buffer.concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));
const descr = (tag, inhoud) => Buffer.concat([Buffer.from([tag, inhoud.length]), inhoud]);

export function pakketNaarMp4(pakket, uitBestand) {
  const kl = pakket.readUInt32BE(0), kop = JSON.parse(pakket.toString("utf8", 4, 4 + kl));
  let pos = 4 + kl;
  const neem = (lijst) => lijst.map(([t, sleutel, n]) => { const d = pakket.subarray(pos, pos + n); pos += n; return { t, sleutel, d }; });
  const video = neem(kop.video), audio = neem(kop.audio);
  const VS = kop.fps * 1000, vd = 1000; // tijdschaal video: 1000 per beeld
  const AS = kop.hz, ad = 1024;
  const vDuur = video.length * vd, aDuur = audio.length * ad, FS = 1000;
  const filmDuur = Math.max(Math.round(vDuur / VS * FS), Math.round(aDuur / AS * FS));

  const avc1 = doos("avc1", nul(6), u16(1), nul(16), u16(kop.w), u16(kop.h), u32(0x480000), u32(0x480000), u32(0), u16(1), nul(32), u16(0x18), u16(0xffff),
    doos("avcC", Buffer.from(kop.uitleg.video)));
  const asc = Buffer.from(kop.uitleg.audio);
  const esds = vol("esds", 0, 0, descr(3, Buffer.concat([u16(2), Buffer.from([0]),
    descr(4, Buffer.concat([Buffer.from([0x40, 0x15, 0, 0, 0]), u32(128000), u32(128000), descr(5, asc)])), descr(6, Buffer.from([2]))])));
  const mp4a = doos("mp4a", nul(6), u16(1), nul(8), u16(1), u16(16), u16(0), u16(0), u32(AS * 65536 >>> 0), esds);

  const spoor = (nr, soort, schaal, monsters, duur, stsdEntry, offsets) => {
    const tkhd = vol("tkhd", 0, 3, u32(0), u32(0), u32(nr), u32(0), u32(Math.round(duur / schaal * FS)), nul(8), u16(0), u16(0), u16(soort === "vide" ? 0 : 0x100), u16(0), MATRIX,
      u32(soort === "vide" ? kop.w * 65536 : 0), u32(soort === "vide" ? kop.h * 65536 : 0));
    const mdhd = vol("mdhd", 0, 0, u32(0), u32(0), u32(schaal), u32(duur), u16(0x55c4), u16(0)); // taal: und
    const hdlr = vol("hdlr", 0, 0, u32(0), Buffer.from(soort, "latin1"), nul(12), Buffer.from(soort === "vide" ? "PunchSite beeld\0" : "PunchSite stem\0", "latin1"));
    const kopje = soort === "vide" ? vol("vmhd", 0, 1, nul(8)) : vol("smhd", 0, 0, nul(4));
    const dinf = doos("dinf", vol("dref", 0, 0, u32(1), vol("url ", 0, 1)));
    const stbl = doos("stbl", vol("stsd", 0, 0, u32(1), stsdEntry),
      tabel("stts", [[monsters.length, soort === "vide" ? vd : ad]]),
      ...(soort === "vide" ? [tabel("stss", monsters.map((m, i) => [m.sleutel ? i + 1 : 0]).filter(([i]) => i))] : []),
      tabel("stsc", [[1, 1, 1]]),
      vol("stsz", 0, 0, u32(0), u32(monsters.length), ...monsters.map((m) => u32(m.d.length))),
      tabel("stco", offsets.map((o) => [o])));
    return doos("trak", tkhd, doos("mdia", mdhd, hdlr, doos("minf", kopje, dinf, stbl)));
  };
  const ftyp = doos("ftyp", Buffer.from("isom", "latin1"), u32(512), Buffer.from("isomiso2avc1mp41", "latin1"));
  const bouw = (mdatStart) => {
    let p = mdatStart + 8; const off = (lijst) => lijst.map((m) => { const o = p; p += m.d.length; return o; });
    const vo = off(video), ao = off(audio);
    const mvhd = vol("mvhd", 0, 0, u32(0), u32(0), u32(FS), u32(filmDuur), u32(0x10000), u16(0x100), nul(10), MATRIX, nul(24), u32(3));
    return doos("moov", mvhd, spoor(1, "vide", VS, video, vDuur, avc1, vo), spoor(2, "soun", AS, audio, aDuur, mp4a, ao));
  };
  const moov = bouw(ftyp.length + bouw(0).length);
  const data = [...video, ...audio].map((m) => m.d);
  writeFileSync(uitBestand, Buffer.concat([ftyp, moov, u32(8 + data.reduce((t, d) => t + d.length, 0)), Buffer.from("mdat", "latin1"), ...data]));
  return { beelden: video.length, fps: kop.fps, videoDuur: vDuur / VS, audioDuur: aDuur / AS, sleutelbeelden: video.filter((m) => m.sleutel).length };
}

export function samenvatting(info) {
  return info.sporen.map((s) => ({ soort: s.soort, monsters: s.monsters.length, duur: +(s.monsters.reduce((t, m) => t + m.duur, 0) / s.tijdschaal).toFixed(3),
    sleutelbeelden: s.soort === "vide" ? s.monsters.filter((m) => !(m.vlag & 0x10000)).length : undefined }));
}

if (process.argv[1]?.endsWith("mp4.mjs")) {
  const info = lees(process.argv[2]);
  console.log(JSON.stringify(samenvatting(info)));
  if (process.argv[3]) { schrijf(info, process.argv[3]); console.log(JSON.stringify(samenvatting(lees(process.argv[3])))); }
}
