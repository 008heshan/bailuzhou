/* ============================================================
   网易云 weapi 请求加密
   与网页版 / DangoMusic 一致：
   AES-CBC 两次（预设 key + 随机 secKey），再用 RSA 加密 secKey，
   最后以 params + encSecKey 的表单提交。
   ============================================================ */
import { getSetCookies } from './session.js';

const PRESET_KEY = '0CoJUm6Qyw8W8jud';
const IV = '0102030405060708';
const PUB_EXP = 0x10001n;
const MODULUS = BigInt(
  '0x00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e41762' +
  '9ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b42' +
  '4d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7'
);
const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const BASE_COOKIE = 'os=pc; appver=2.10.13';

const textEnc = new TextEncoder();

const toBase64 = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
};

const aes = async (text, keyStr) => {
  const key = await crypto.subtle.importKey(
    'raw',
    textEnc.encode(keyStr),
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: textEnc.encode(IV) },
    key,
    textEnc.encode(text)
  );
  return toBase64(new Uint8Array(encrypted));
};

const modPow = (base, exp, mod) => {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
};

const rsa = (secKey) => {
  const bytes = textEnc.encode(Array.from(secKey).reverse().join(''));
  let m = 0n;
  for (let i = 0; i < bytes.length; i += 1) m = (m << 8n) | BigInt(bytes[i]);
  return modPow(m, PUB_EXP, MODULUS).toString(16).padStart(256, '0');
};

const randomKey = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += CHARS[bytes[i] % CHARS.length];
  return out;
};

/* 返回 { res, data, cookies }；data 解析失败时为 null */
export const weapiFetch = async (url, payload, opts = {}) => {
  const json = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  const secKey = randomKey();
  const params = await aes(await aes(json, PRESET_KEY), secKey);
  const body = 'params=' + encodeURIComponent(params) + '&encSecKey=' + encodeURIComponent(rsa(secKey));

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: 'https://music.163.com/',
      'User-Agent': UA,
      Accept: 'application/json',
      Cookie: opts.cookie || BASE_COOKIE,
      ...(opts.headers || {}),
    },
    body,
    signal: AbortSignal.timeout(opts.timeout || 9000),
  });

  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  return { res, data, cookies: getSetCookies(res.headers) };
};
