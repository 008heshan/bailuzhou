import { json } from '../../_lib/session.js';
import { weapiFetch } from '../../_lib/weapi.js';

const create = async () => {
  try {
    // 与 DangoMusic / 网页版一致：走 weapi 加密的 unikey 接口
    const { data } = await weapiFetch(
      'https://music.163.com/weapi/login/qrcode/unikey',
      { type: 1 },
      { timeout: 8000 }
    );
    if (!data || Number(data.code) !== 200 || !data.unikey) {
      return json({ error: 'upstream' }, 502);
    }

    return json({
      key: data.unikey,
      url: 'https://music.163.com/login?codekey=' + encodeURIComponent(data.unikey),
      token: '',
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
