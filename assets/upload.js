/* ============================================================
   白鹭洲 · 图片上传（前台/后台共用）
   把图片传到 Supabase Storage 的 media 桶，回一个公开地址。
   用法：const { url, name } = await window.BZUpload.upload(client, file);
   ============================================================ */
window.BZUpload = (() => {
  'use strict';

  const BUCKET = 'media';
  const MAX_SIDE = 1600;              // 长边超过就缩到这个尺寸
  const MAX_BYTES = 4 * 1024 * 1024;  // 原图上限（桶上还有一层 5MB）
  const OK_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];

  /* 图像解码偶尔会卡住，给个上限，超时就按原图传 */
  const guard = (run, ms) =>
    new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error('timeout'));
      }, ms);
      const finish = (fn) => (v) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        fn(v);
      };
      run(finish(resolve), finish(reject));
    });

  /* canvas.toBlob 是异步的，个别环境里干脆不回来；
     同步的 toDataURL 转 Blob 稳一点，反正只处理 1920 以内的图 */
  const canvasBlob = (canvas, type, quality) => {
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL(type, quality);
    } catch (e) {
      return null;
    }
    if (!dataUrl || dataUrl.indexOf('data:') !== 0) return null;
    const comma = dataUrl.indexOf(',');
    const mime = dataUrl.slice(5, comma).split(';')[0] || type;
    const binary = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  };

  const EXT_OF = {
    'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png',
    'image/gif': 'gif', 'image/avif': 'avif',
  };

  /* 文件头校验：Content-Type 可以伪造，至少挡掉明显不对的文件 */
  const sniff = async (file) => {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const text = (start, end) => String.fromCharCode.apply(null, head.slice(start, end));
    switch (file.type) {
      case 'image/png':
        return head[0] === 0x89 && text(1, 4) === 'PNG';
      case 'image/jpeg':
        return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      case 'image/gif':
        return text(0, 4) === 'GIF8';
      case 'image/webp':
        return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
      case 'image/avif':
        return text(4, 8) === 'ftyp' && /avi[fs]/.test(text(8, 12));
      default:
        return false;
    }
  };

  /* 手机照片动辄七八兆，先按长边缩一下；动图和别的格式原样传 */
  async function shrink(file) {
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) return file;
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await guard((ok, fail) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => fail(new Error('decode-failed'));
        i.src = objUrl;
      }, 6000);

      const w0 = img.naturalWidth;
      const h0 = img.naturalHeight;
      const tooBig = Math.max(w0, h0) > MAX_SIDE;
      const tooHeavy = file.size > 600 * 1024;
      if (!tooBig && !tooHeavy) return file;

      const scale = tooBig ? MAX_SIDE / Math.max(w0, h0) : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w0 * scale);
      canvas.height = Math.round(h0 * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = canvasBlob(canvas, 'image/webp', 0.82);
      if (!blob || blob.size >= file.size) return file;
      const ext = EXT_OF[blob.type] || 'png';
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: blob.type });
    } catch (e) {
      return file;  // 缩不了就原样传，别把上传卡住
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  /* 传一张图，回 { url, name }。路径带 uid 前缀，跟 storage 的策略对上 */
  async function upload(client, file) {
    if (!client) throw new Error('还没登录');
    if (!OK_TYPES.includes(file.type)) {
      throw new Error('只收 png / jpg / webp / gif / avif');
    }
    const { data } = await client.auth.getUser();
    const uid = data && data.user ? data.user.id : null;
    if (!uid) throw new Error('登录状态没了，重新登录再传');

    // 先缩再称重：手机原图七八兆是常态，缩完往往就一二百 K
    const prepared = await shrink(file);
    if (!(await sniff(prepared))) {
      throw new Error('文件内容和图片格式不匹配');
    }
    if (prepared.size > MAX_BYTES) {
      throw new Error('缩完还有 ' + (prepared.size / 1048576).toFixed(1) + 'MB，太大了');
    }
    const ext = EXT_OF[prepared.type]
      || ((/\.([a-z0-9]+)$/i.exec(prepared.name) || [, 'jpg'])[1] || 'jpg').toLowerCase();
    const now = new Date();
    const month = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `${uid}/${month}/${Date.now().toString(36)}-${rand}.${ext}`;

    const { error } = await client.storage.from(BUCKET).upload(path, prepared, {
      cacheControl: '31536000',
      contentType: prepared.type,
      upsert: false,
    });
    if (error) throw error;

    const pub = client.storage.from(BUCKET).getPublicUrl(path);
    return { url: pub.data.publicUrl, name: prepared.name };
  }

  /* 把 storage 的英文报错翻成能照着做的句子 */
  const hint = (err) => {
    const m = String((err && err.message) || err || '');
    if (/Bucket not found/i.test(m)) return '还没有 media 桶：去 Supabase 跑一遍 supabase/storage.sql';
    if (/security|policy|Unauthorized|JWT/i.test(m)) return '没有上传权限：检查登录状态和 storage 策略';
    if (/maximum allowed size|too large/i.test(m)) return '图片超过桶的上限了';
    return '上传失败：' + m;
  };

  return { upload, hint };
})();
