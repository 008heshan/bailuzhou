/* ============================================================
   音乐站 · 发现
   推荐歌单 / 排行榜 / 每日推荐，按音源分别向平台取数据。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { kugouRankCharts } from './_lib/kugou.js';

const QQ_CHARTS = [
  { id: '26', title: '热歌榜', subtitle: '每天更新' },
  { id: '4', title: '新歌榜', subtitle: '每天更新' },
  { id: '62', title: '飙升榜', subtitle: '每天更新' },
];

const https = (value) => String(value || '').replace(/^http:/, 'https:');

const neteaseDiscover = async (session) => {
  const out = { playlists: [], charts: [], daily: null };

  try {
    const { data } = await weapiFetch(
      'https://music.163.com/weapi/personalized/playlist',
      { limit: 12, total: true, n: 1000 },
      { timeout: 9000 }
    );
    out.playlists = ((data && data.result) || []).map((item) => ({
      id: String(item.id),
      title: String(item.name || ''),
      cover: https(item.picUrl),
      playCount: Number(item.playCount) || 0,
      trackCount: Number(item.trackCount) || 0,
    })).filter((item) => item.id && item.title);
  } catch (e) { /* 推荐歌单失败不影响排行榜 */ }

  try {
    const { data } = await weapiFetch('https://music.163.com/weapi/toplist', {}, { timeout: 9000 });
    out.charts = ((data && data.list) || []).slice(0, 6).map((item) => ({
      id: String(item.id),
      title: String(item.name || ''),
      subtitle: String(item.updateFrequency || ''),
      cover: https(item.coverImgUrl),
    })).filter((item) => item.id && item.title);
  } catch (e) { /* 排行榜失败时保持空列表 */ }

  if (session && session.cookie) {
    try {
      const cookie = mergeCookieHeaders(session.cookie, 'os=pc; appver=2.10.13');
      const { data } = await weapiFetch(
        'https://music.163.com/weapi/v1/discovery/recommend/songs',
        {},
        { cookie, timeout: 9000 }
      );
      const songs = (data && (data.recommend || data.dailySongs)) || [];
      if (songs.length) {
        const first = songs[0] || {};
        const album = first.al || first.album || {};
        out.daily = {
          id: 'daily',
          title: '每日推荐',
          subtitle: '根据你的口味生成',
          count: songs.length,
          cover: https(album.picUrl || first.picUrl || ''),
        };
      }
    } catch (e) { /* 未登录或风控时不给每日推荐 */ }
  }

  return out;
};

export async function onRequestGet({ request, env }) {
  const source = (new URL(request.url).searchParams.get('source') || 'netease').toLowerCase();

  if (source === 'qq') {
    return json({ source, playlists: [], charts: QQ_CHARTS, daily: null }, 200, {
      'cache-control': 'public, max-age=300',
    });
  }

  if (source === 'kugou') {
    try {
      const charts = await kugouRankCharts(8);
      return json({ source, playlists: [], charts, daily: null }, 200, {
        'cache-control': 'public, max-age=300',
      });
    } catch (e) {
      return json({ source, playlists: [], charts: [], daily: null, error: 'upstream' }, 200);
    }
  }

  const session = await readSession(request, env, SESSION_COOKIES.netease);
  try {
    const data = await neteaseDiscover(session);
    return json({ source: 'netease', ...data }, 200, {
      'cache-control': data.daily ? 'private, no-store' : 'public, max-age=300',
    });
  } catch (e) {
    return json({ source: 'netease', playlists: [], charts: [], daily: null, error: 'upstream' }, 200);
  }
}
