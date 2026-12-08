/* ============================================================
   音乐站 · 系统媒体控制与分享
   与播放器解耦：通过 getCurrent/actions 回调节省主脚本体积。
   ============================================================ */

export const createMediaController = ({ audio, getCurrent, actions, showToast }) => {
  const updateTrack = (track) => {
    if (!('mediaSession' in navigator)) return;
    try {
      if (!track) {
        navigator.mediaSession.metadata = null;
        return;
      }
      if (typeof MediaMetadata === 'undefined') return;
      const cover = String(track.cover || '').replace(/^http:/, 'https:');
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || '',
        artist: track.artist || '',
        album: track.album || '',
        artwork: cover ? [{ src: cover, sizes: '300x300', type: 'image/jpeg' }] : [],
      });
    } catch (e) {
      /* 旧内核忽略 */
    }
  };

  const syncState = () => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
      if (typeof navigator.mediaSession.setPositionState === 'function'
        && Number.isFinite(audio.duration) && audio.duration > 0) {
        navigator.mediaSession.setPositionState({
          duration: audio.duration,
          playbackRate: audio.playbackRate || 1,
          position: Math.min(Math.max(0, audio.currentTime), audio.duration),
        });
      }
    } catch (e) {
      /* 忽略 */
    }
  };

  const setup = () => {
    if (!('mediaSession' in navigator)) return;
    const handlers = {
      play: () => actions.play(),
      pause: () => actions.pause(),
      previoustrack: () => actions.prev(),
      nexttrack: () => actions.next(),
      seekbackward: () => { audio.currentTime = Math.max(0, audio.currentTime - 10); },
      seekforward: () => {
        const max = Number.isFinite(audio.duration) ? audio.duration : Infinity;
        audio.currentTime = Math.min(max, audio.currentTime + 10);
      },
      seekto: (details) => {
        if (details && Number.isFinite(details.seekTime)) audio.currentTime = details.seekTime;
      },
    };
    Object.entries(handlers).forEach(([name, fn]) => {
      try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) { /* 不支持该动作 */ }
    });
  };

  const share = async () => {
    const track = getCurrent();
    if (!track) {
      showToast('还没有正在播放的歌曲');
      return;
    }
    const text = (track.title || '') + ' - ' + (track.artist || '');
    const query = (track.title || '') + ' ' + (track.artist || '');
    const siteUrl = location.origin + '/music/?q=' + encodeURIComponent(query.trim())
      + '&source=' + encodeURIComponent(track.source || 'netease');
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url: siteUrl });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text + '\n' + siteUrl);
      showToast('歌曲链接已复制到剪贴板');
    } catch (e) {
      showToast('分享失败，请手动复制');
    }
  };

  return { setup, updateTrack, syncState, share };
};
