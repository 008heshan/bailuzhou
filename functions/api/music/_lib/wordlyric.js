/* ============================================================
   逐字歌词解析：网易云 YRC / 酷狗 KRC
   QQ QRC 在 qrc.js 中解密后由 parseQrc 处理。
   统一输出：[{ t, d, words: [{ t, d, text }] }]
   ============================================================ */

const KRC_KEY = Uint8Array.from([64, 71, 97, 119, 94, 50, 116, 71, 81, 54, 49, 45, 206, 210, 110, 105]);

const unescapeText = (value) => String(value || '')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

const inflateZlib = async (data) => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** 把 LRC 行时间转成统一的逐字行（用于退化时仍返回 lrc 文本） */
export const wordLinesToLrc = (lines) => lines.map((line) => {
  const total = Math.max(0, Number(line.t) || 0);
  const mm = String(Math.floor(total / 60000)).padStart(2, '0');
  const ss = String(Math.floor((total % 60000) / 1000)).padStart(2, '0');
  const xx = String(Math.floor((total % 1000) / 10)).padStart(2, '0');
  return `[${mm}:${ss}.${xx}]` + line.words.map((word) => word.text).join('');
}).join('\n');

/**
 * 网易云 YRC：
 * [行起点,行时长](字起点,字时长,0)字...
 * 字起点在新格式里是绝对毫秒，兼容少量返回相对值的旧数据。
 */
export const parseYrc = (text) => {
  const lines = [];
  String(text || '').split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    const head = line.match(/^\[(\d+),(\d+)\](.*)$/);
    if (!head) return;
    const start = Number(head[1]);
    const duration = Number(head[2]);
    const words = [];
    const re = /\((\d+),(\d+),\d+\)([^(]*)/g;
    let word;
    while ((word = re.exec(head[3]))) {
      const value = word[3];
      if (!value) continue;
      const rawStart = Number(word[1]);
      words.push({
        t: rawStart >= start ? rawStart : start + rawStart,
        d: Number(word[2]),
        text: unescapeText(value),
      });
    }
    if (words.length) lines.push({ t: start, d: duration, words });
  });
  return lines;
};

/**
 * 酷狗 KRC：
 * [行起点,行时长]<字相对起点,字时长,0>字...
 * 解密：base64 → 跳过 krc1 头 → XOR → zlib 解压
 */
export const parseKrc = (text) => {
  const lines = [];
  String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    const head = line.match(/^\[(\d+),(\d+)\](.*)$/);
    if (!head) return;
    const start = Number(head[1]);
    const duration = Number(head[2]);
    const words = [];
    let rest = head[3];
    for (;;) {
      const word = rest.match(/^<(\d+),(\d+),\d+>([^<]*)/);
      if (!word) break;
      if (word[3]) {
        words.push({
          t: start + Number(word[1]),
          d: Number(word[2]),
          text: unescapeText(word[3]),
        });
      }
      rest = rest.slice(word[0].length);
    }
    if (words.length) lines.push({ t: start, d: duration, words });
  });
  return lines;
};

export const decryptKrc = async (base64) => {
  if (!base64) return '';
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (bytes.length <= 4) return '';
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'krc1') return '';
  const data = bytes.slice(4);
  for (let i = 0; i < data.length; i += 1) data[i] ^= KRC_KEY[i % KRC_KEY.length];
  const output = await inflateZlib(data);
  return new TextDecoder('utf-8').decode(output);
};
