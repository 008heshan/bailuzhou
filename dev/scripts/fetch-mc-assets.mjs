/**
 * 下载机器投影用的原版材质、方块状态、模型和中文语言文件。
 * 用法：node dev/scripts/fetch-mc-assets.mjs [版本]
 * 默认缓存到 %TEMP%/mc-assets-<版本>，生成图集时由 build-mc-assets.py 读取。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const VERSION = process.argv[2] || '26.3';
const CACHE = path.join(os.tmpdir(), 'mc-assets-' + VERSION);
const TREE_URL = `https://api.github.com/repos/InventivetalentDev/minecraft-assets/git/trees/${VERSION}?recursive=1`;
const CDN = `https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@${VERSION}/`;

const tree = await fetch(TREE_URL, { headers: { 'user-agent': 'bailuzhou-local' } }).then((r) => {
  if (!r.ok) throw new Error('无法读取资源清单：HTTP ' + r.status);
  return r.json();
});
if (tree.truncated) console.warn('警告：GitHub 返回的资源清单被截断');
const wanted = tree.tree
  .map((item) => item.path)
  .filter((item) => /^assets\/minecraft\/(textures\/block\/.*\.png|textures\/item\/.*\.png|textures\/entity\/chest\/.*\.png|textures\/entity\/shulker\/.*\.png|textures\/entity\/item_frame\.png|textures\/entity\/glow_item_frame\.png|blockstates\/.*\.json|models\/block\/.*\.json|lang\/zh_cn\.json)$/.test(item));
console.log(`版本 ${VERSION}，需要下载 ${wanted.length} 个文件`);

let next = 0;
let done = 0;
const failed = [];

const grab = async (rel) => {
  const out = path.join(CACHE, rel);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const res = await fetch(CDN + rel, { headers: { 'user-agent': 'bailuzhou-local' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (err) {
      if (attempt === 3) {
        failed.push([rel, err.message]);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }
};

const workers = Array.from({ length: 24 }, async () => {
  for (;;) {
    const index = next;
    next += 1;
    if (index >= wanted.length) return;
    await grab(wanted[index]);
    done += 1;
    if (done % 250 === 0) console.log(`已下载 ${done} / ${wanted.length}`);
  }
});

await Promise.all(workers);
console.log(`完成 ${done} 个，失败 ${failed.length} 个`);
if (failed.length) {
  console.log(failed.slice(0, 20));
  process.exitCode = 1;
}
