/* ============================================================
   音乐站 · 本地缓存
   搜索与歌词缓存：先读旧数据，再静默更新。
   ============================================================ */

const SEARCH_CACHE_KEY = 'bz:music:searches';
const SEARCH_CACHE_MAX = 12;
export const SEARCH_CACHE_TTL = 6 * 60 * 60 * 1000;

const searchCacheKey = (source, q) => source + ':' + String(q || '').trim().toLowerCase();

export const readSearchCache = (source, q) => {
  try {
    const box = JSON.parse(localStorage.getItem(SEARCH_CACHE_KEY) || '{}');
    const hit = box && box[searchCacheKey(source, q)];
    if (!hit || !Array.isArray(hit.songs) || !hit.songs.length) return null;
    return { songs: hit.songs, t: Number(hit.t) || 0 };
  } catch (e) {
    return null;
  }
};

export const writeSearchCache = (source, q, songs) => {
  if (!Array.isArray(songs) || !songs.length) return;
  try {
    const box = JSON.parse(localStorage.getItem(SEARCH_CACHE_KEY) || '{}') || {};
    box[searchCacheKey(source, q)] = { t: Date.now(), songs: songs.slice(0, 60) };
    const keys = Object.keys(box).sort((a, b) => (Number(box[b] && box[b].t) || 0) - (Number(box[a] && box[a].t) || 0));
    while (keys.length > SEARCH_CACHE_MAX) delete box[keys.pop()];
    localStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(box));
  } catch (e) {
    /* 容量满了就放弃缓存，不影响搜索 */
  }
};

const LYRIC_CACHE_KEY = 'bz:music:lyrics:v2';
const LYRIC_CACHE_MAX = 24;

export const readLyricCache = (id) => {
  try {
    const box = JSON.parse(localStorage.getItem(LYRIC_CACHE_KEY) || '{}');
    const hit = box && box[String(id)];
    return hit && Array.isArray(hit.lines) && hit.lines.length ? hit.lines : null;
  } catch (e) {
    return null;
  }
};

export const writeLyricCache = (id, lines) => {
  if (!Array.isArray(lines) || !lines.length) return;
  try {
    const box = JSON.parse(localStorage.getItem(LYRIC_CACHE_KEY) || '{}') || {};
    box[String(id)] = { t: Date.now(), lines };
    const keys = Object.keys(box).sort((a, b) => (Number(box[b] && box[b].t) || 0) - (Number(box[a] && box[a].t) || 0));
    while (keys.length > LYRIC_CACHE_MAX) delete box[keys.pop()];
    localStorage.setItem(LYRIC_CACHE_KEY, JSON.stringify(box));
  } catch (e) {
    /* 容量满了就放弃缓存，不影响歌词 */
  }
};
