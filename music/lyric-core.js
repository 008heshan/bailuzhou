/* ============================================================
   音乐站 · 歌词解析核心（纯函数，无 DOM 依赖）
   供 music.js 与自动化测试共用。
   ============================================================ */

export const parseLrcText = (text) => {
  const map = new Map();
  const tag = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  (text || '').split(/\r?\n/).forEach((line) => {
    const stamps = [];
    tag.lastIndex = 0;
    let m = tag.exec(line);
    while (m) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const frac = m[3] ? Number('0.' + m[3]) : 0;
      stamps.push(Math.round((min * 60 + sec + frac) * 1000));
      m = tag.exec(line);
    }
    if (!stamps.length) return;
    const body = line.replace(tag, '').trim();
    if (!body) return;
    stamps.forEach((t) => map.set(t, body));
  });
  return map;
};

export const parseLyrics = (lrc, tlyric, words) => {
  const trans = Array.from(parseLrcText(tlyric).entries());
  const findTrans = (t) => {
    for (let i = 0; i < trans.length; i += 1) {
      if (Math.abs(trans[i][0] - t) < 500) return trans[i][1];
    }
    return '';
  };
  if (Array.isArray(words) && words.length) {
    return words.map((line) => {
      const list = Array.isArray(line.words) ? line.words : [];
      const text = list.map((word) => word.text).join('');
      if (!text.trim()) return null;
      return {
        t: Number(line.t) || 0,
        text,
        tr: findTrans(Number(line.t) || 0),
        words: list,
      };
    }).filter(Boolean).sort((a, b) => a.t - b.t);
  }
  const main = parseLrcText(lrc);
  return Array.from(main.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([t, text]) => ({ t, text, tr: findTrans(t) }));
};

export const lyricSungRatio = (line, ms) => {
  const words = Array.isArray(line.words) ? line.words : [];
  if (!words.length) return 0;
  const lengths = words.map((word) => Array.from(String(word.text || '')).length);
  const total = lengths.reduce((sum, value) => sum + value, 0);
  if (!total) return 0;
  let done = 0;
  for (let i = 0; i < words.length; i += 1) {
    const start = Number(words[i].t) || 0;
    const duration = Math.max(1, Number(words[i].d) || 1);
    if (ms >= start + duration) {
      done += lengths[i];
      continue;
    }
    if (ms > start) done += lengths[i] * ((ms - start) / duration);
    break;
  }
  return Math.max(0, Math.min(1, done / total));
};
