import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../../../assets/projection-core.js');
const core = globalThis.LZProjectionCore;

/* ---------- 最小 NBT 编码器，用来造一个已知结构的 .litematic ---------- */
const u8 = (n) => Buffer.from([n]);
const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n);
  return b;
};
const i32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n);
  return b;
};
const long = (n) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt.asUintN(64, n));
  return b;
};
const str = (s) => {
  const bytes = Buffer.from(s, 'utf8');
  return Buffer.concat([u16(bytes.length), bytes]);
};
const named = (type, name, payload) => Buffer.concat([u8(type), str(name), payload]);
const intTag = (name, n) => named(3, name, i32(n));
const strTag = (name, value) => named(8, name, str(value));
const compound = (children) => Buffer.concat([...children, u8(0)]);
const compoundTag = (name, children) => named(10, name, compound(children));
const listTag = (name, type, items) => named(9, name, Buffer.concat([u8(type), i32(items.length), ...items]));

/**
 * 造一个 4 × 3 × 5 的投影：
 * 调色板 40 项（每项 6 位，跨 32/64 位边界），
 * 只在存储序号 10 和 47 放两块不同方块。
 */
const buildLitematic = () => {
  const w = 4;
  const h = 3;
  const l = 5;
  const volume = w * h * l;
  const palette = ['air', ...Array.from({ length: 39 }, (_, i) => 'test_' + (i + 1))];
  const bits = 6;
  const longs = new Array(Math.ceil(volume * bits / 64)).fill(0n);
  for (let i = 0; i < volume; i += 1) {
    const value = i === 10 ? 10n : i === 47 ? 39n : 0n;
    const bit = i * bits;
    const li = Math.floor(bit / 64);
    const off = bit % 64;
    longs[li] = BigInt.asUintN(64, longs[li] | (value << BigInt(off)));
    if (off + bits > 64) longs[li + 1] |= value >> BigInt(64 - off);
  }

  const paletteList = listTag('BlockStatePalette', 10,
    palette.map((name) => compound([strTag('Name', 'minecraft:' + name)])));

  const region = compound([
    compoundTag('Position', [intTag('x', 0), intTag('y', 0), intTag('z', 0)]),
    compoundTag('Size', [intTag('x', w), intTag('y', h), intTag('z', l)]),
    paletteList,
    named(12, 'BlockStates', Buffer.concat([i32(longs.length), ...longs.map((v) => long(v))])),
    listTag('Entities', 10, []),
    listTag('TileEntities', 10, []),
    listTag('PendingBlockTicks', 10, []),
    listTag('PendingFluidTicks', 10, []),
  ]);

  const root = compound([
    intTag('Version', 7),
    intTag('MinecraftDataVersion', 4671),
    compoundTag('Metadata', [
      strTag('Name', '测试投影'),
      strTag('Author', '白鹭洲'),
    ]),
    compoundTag('Regions', [
      named(10, 'Test Region', region),
    ]),
  ]);

  return zlib.gzipSync(Buffer.concat([u8(10), str(''), root]));
};

const bounds = (positions) => {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }
  return { min, max };
};

test('机器投影：解析 .litematic 的调色板、位数组和坐标', async () => {
  const result = await core.parse(buildLitematic());

  assert.deepEqual(result.size, [4, 3, 5]);
  assert.equal(result.blocks, 2);
  assert.equal(result.regionCount, 1);
  assert.equal(result.opaqueFaces, 12);
  assert.equal(result.faces, 12);
  assert.equal(result.transparentFaces, 0);

  const ids = result.topBlocks.map((item) => item.id).sort();
  assert.deepEqual(ids, ['test_10', 'test_39']);
  assert.match(result.topBlocks[0].hex, /^#[0-9a-f]{6}$/);

  assert.equal(result.meta.name, '测试投影');
  assert.equal(result.meta.author, '白鹭洲');

  const box = bounds(result.opaque.positions);
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  [0, -1.5, -1.5].forEach((v, i) => assert.ok(near(box.min[i], v), '最小坐标 ' + i));
  [2, 1.5, 0.5].forEach((v, i) => assert.ok(near(box.max[i], v), '最大坐标 ' + i));

  assert.equal(result.opaque.positions.length, 12 * 4 * 3);
  assert.equal(result.opaque.indices.length, 12 * 6);
});

test('机器投影：带模型表时输出 UV、模型面和中文材料', async () => {
  const face = [0, 0, 0, 0, 16, 16, 16, 16, 16];
  const meta = {
    tile: 16,
    cols: 2,
    rows: 2,
    textureCount: 3,
    models: [
      { b: [[0, 0, 0, 16, 8, 16]], f: [[face, face, face, face, face, face]] },
    ],
    blocks: {
      test_10: { name: '测试方块甲', icon: 0, variants: [[[], 0, 0, 0]] },
      test_39: { name: '测试方块乙', icon: 1, parts: [[null, 0, 0, 0]] },
    },
  };
  const result = await core.parse(buildLitematic(), { meta });
  assert.equal(result.textured, true);
  assert.equal(result.materials.length, 2);
  assert.deepEqual(
    result.materials.map((item) => item.name).sort(),
    ['测试方块甲', '测试方块乙'].sort()
  );
  assert.equal(result.opaqueFaces, 12);
  assert.equal(result.opaque.uvs.length, result.opaqueFaces * 8);
  result.opaque.uvs.forEach((v) => assert.ok(v >= 0 && v <= 1));
  assert.ok(result.materials.every((item) => item.icon >= 0));
});

test('机器投影：原版材质表带中文名和方块模型', () => {
  const root = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
  const meta = JSON.parse(fs.readFileSync(path.join(root, 'assets/mc/meta.json'), 'utf8'));
  assert.ok(fs.existsSync(path.join(root, 'assets/mc/atlas.png')));
  assert.equal(meta.blocks.grass_block.name, '草方块');
  assert.equal(meta.blocks.oak_planks.name, '橡木木板');
  assert.ok(Array.isArray(meta.models) && meta.models.length > 1000);
  assert.ok(meta.blocks.oak_stairs.variants.length >= 4);
  assert.ok(meta.blocks.oak_slab.variants.length >= 3);
  assert.ok(meta.blocks.oak_fence.parts.length >= 1);
  assert.ok(meta.blocks.grass_block.icon >= 0);
  assert.equal(meta.blocks.redstone_wire.double, true);
  assert.equal(meta.blocks.short_grass.double, true);
  assert.ok(meta.blocks.chest.variants.length >= 4);
  assert.ok(meta.blocks.chest.icon >= 0);
  assert.equal(meta.version, '26.3');
  assert.ok(meta.blocks.bubble_column.icon >= 0);
  assert.ok(meta.items.diamond >= 0);
  assert.ok(meta.frames.item_frame >= 0);
  assert.ok(meta.blocks.glass.icon >= 0);
  assert.ok(meta.blocks.heavy_core.icon >= 0);
  assert.equal(meta.blocks.oak_leaves.noOcclude, true);
  assert.ok(meta.blocks.redstone_wire.parts.some((part) => JSON.stringify(part[0]).includes('side|up')));
  const rail = meta.blocks.rail;
  const railAscending = rail.variants.find((variant) => JSON.stringify(variant[0]).includes('ascending_north'));
  assert.ok(railAscending, '铁轨斜坡变体');
  assert.ok(meta.models[railAscending[1]].b.some((box) => box.length === 11), '铁轨斜坡带旋转');
  const fan = meta.blocks.tube_coral_wall_fan;
  assert.ok(meta.models[fan.variants[0][1]].b.some((box) => box.length === 11 && (box[2] < 0 || box[5] > 16)),
    '珊瑚扇带旋转和超出方块范围的缩放');
  assert.ok(meta.blocks.copper_chest.model >= 0);
  assert.ok(meta.blocks.moving_piston.variants.length > 0);
  assert.ok(meta.blocks.white_bed.variants.length >= 4);
  assert.ok(meta.blocks.white_shulker_box.model >= 0);
  assert.ok(meta.blocks.item_frame.variants.length >= 2);
});

test('机器投影：不是 litematic 的文件会给出明确错误', async () => {
  await assert.rejects(
    core.parse(Buffer.from('not a litematic')),
    (err) => err && (err.code === 'bad-format' || err.code === 'bad-nbt')
  );
});

test('机器投影：投影库入口、上传逻辑和数据库迁移都已就位', () => {
  const root = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
  const html = fs.readFileSync(path.join(root, 'main/projection/index.html'), 'utf8');
  assert.match(html, /id="projLibBtn"/);
  assert.match(html, /id="projLibList"/);
  assert.match(html, /id="projUploadForm"/);
  assert.match(html, /id="projDownload"/);
  assert.match(html, /assets\/auth\.js/);

  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'dev/supabase/manifest.json'), 'utf8'));
  assert.ok(manifest.files.includes('phase13-projections.sql'));

  const sql = fs.readFileSync(path.join(root, 'dev/supabase/phase13-projections.sql'), 'utf8');
  assert.match(sql, /create table if not exists public\.projections/);
  assert.match(sql, /projection-limit/);
  assert.match(sql, /bucket_id = 'projections'/);

  const js = fs.readFileSync(path.join(root, 'assets/projection.js'), 'utf8');
  assert.match(js, /LIB_BUCKET = 'projections'/);
  assert.match(js, /const loadLibrary = async/);
  assert.match(js, /const submitShare = async/);
  assert.match(js, /const downloadProjection = async/);
});
