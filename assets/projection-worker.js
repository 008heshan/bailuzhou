/* ============================================================
   白鹭洲 · 机器投影解析线程
   解析和网格生成都放在 Worker 里，大文件也不卡页面。
   ============================================================ */
'use strict';

importScripts('projection-core.js' + (self.location.search || ''));

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type !== 'parse') return;
  try {
    const result = await self.LZProjectionCore.parse(data.buffer, {
      maxFaces: data.maxFaces,
      meta: data.meta,
      onProgress: (stage, value) => {
        self.postMessage({ type: 'progress', stage, value });
      },
    });
    const transfer = [
      result.opaque.positions.buffer,
      result.opaque.colors.buffer,
      result.opaque.indices.buffer,
      result.transparent.positions.buffer,
      result.transparent.colors.buffer,
      result.transparent.indices.buffer,
    ];
    if (result.opaque.uvs) transfer.push(result.opaque.uvs.buffer);
    if (result.transparent.uvs) transfer.push(result.transparent.uvs.buffer);
    if (result.doubleSided) {
      transfer.push(
        result.doubleSided.positions.buffer,
        result.doubleSided.colors.buffer,
        result.doubleSided.indices.buffer
      );
      if (result.doubleSided.uvs) transfer.push(result.doubleSided.uvs.buffer);
    }
    for (const cap of [result.caps, result.capsTransparent]) {
      if (!cap) continue;
      transfer.push(cap.positions.buffer, cap.colors.buffer, cap.indices.buffer);
      if (cap.uvs) transfer.push(cap.uvs.buffer);
    }
    if (result.frames) {
      transfer.push(
        result.frames.positions.buffer,
        result.frames.colors.buffer,
        result.frames.uvs.buffer,
        result.frames.indices.buffer
      );
    }
    self.postMessage({ type: 'done', result }, transfer);
  } catch (err) {
    self.postMessage({
      type: 'error',
      code: (err && err.code) || 'unknown',
      message: String((err && err.message) || err || '解析失败'),
    });
  }
};
