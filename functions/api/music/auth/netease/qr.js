import { json, neteaseFetch } from '../../_lib/session.js';

const create = async () => {
  try {
    const res = await neteaseFetch('https://music.163.com/api/login/qrcode/unikey?type=1', {
      method: 'POST',
      timeout: 6000,
    });
    const data = await res.json();
    if (!data || data.code !== 200 || !data.unikey) {
      return json({ error: 'upstream' }, 502);
    }
    return json({
      key: data.unikey,
      url: 'https://music.163.com/login?codekey=' + encodeURIComponent(data.unikey),
    });
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
};

export async function onRequestPost() {
  return create();
}

export async function onRequestGet() {
  return create();
}
