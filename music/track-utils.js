/* ============================================================
   音乐站 · 曲目工具
   统一曲目结构、键值、时间/封面/音源地址与会员判断。
   ============================================================ */

const SOURCES = new Set(['netease', 'qq', 'kugou']);

export const normalizeTrack = (track) => {
  if (!track) return null;
  const source = SOURCES.has(track.source) ? track.source : 'netease';
  const id = String(track.id == null ? '' : track.id).trim();
  if (!id) return null;
  if (source === 'netease' && !/^\d{3,20}$/.test(id)) return null;
  if ((source === 'qq' || source === 'kugou') && !/^[A-Za-z0-9]{1,64}$/.test(id)) return null;
  return {
    source,
    id,
    mediaId: String(track.mediaId || track.media_mid || ''),
    albumId: String(track.albumId || track.album_id || ''),
    artistId: String(track.artistId || ''),
    title: String(track.title || track.name || ''),
    artist: String(track.artist || ''),
    artists: Array.isArray(track.artists)
      ? track.artists.map((item) => ({
        name: String((item && item.name) || ''),
        id: String((item && item.id) || ''),
      })).filter((item) => item.name)
      : [],
    album: String(track.album || ''),
    duration: Number(track.duration) || 0,
    fee: Number(track.fee) || 0,
    cover: String(track.cover || ''),
  };
};

export const trackKey = (track) => (track ? track.source + ':' + track.id : '');

export const fmt = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const total = Math.floor(ms / 1000);
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
};

export const thumb = (url) => {
  if (!url) return '';
  let next = /^http:\/\//.test(url) ? 'https://' + url.slice(7) : url;
  if (/music\.126\.net/.test(next) && !/[?&]param=/.test(next)) {
    next += (next.includes('?') ? '&' : '?') + 'param=200y200';
  }
  return next;
};

export const audioSrc = (track) => {
  const params = new URLSearchParams({
    source: track.source,
    id: track.id,
    t: String(Date.now()),
  });
  if (track.mediaId) params.set('media', track.mediaId);
  if (track.albumId) params.set('album', track.albumId);
  if (track.duration) params.set('duration', String(track.duration));
  return '/api/music/audio?' + params.toString();
};

export const isVip = (track) => {
  const fee = Number(track && track.fee);
  return fee === 1 || fee === 4;
};

export const vipWord = (track) => (Number(track && track.fee) === 4 ? '付费' : 'VIP');
