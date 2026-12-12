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

/* 3×2×2 的小场景：左下一块石头，右边一块石头，右上方再压一块，用来触发角落遮蔽 */
const buildAOFixture = () => {
  const w = 3;
  const h = 2;
  const l = 2;
  const volume = w * h * l;
  const bits = 2;
  const longs = new Array(Math.ceil(volume * bits / 64)).fill(0n);
  for (const index of [0, 1, 7]) {
    const bit = index * bits;
    const li = Math.floor(bit / 64);
    const off = bit % 64;
    longs[li] = BigInt.asUintN(64, longs[li] | (1n << BigInt(off)));
  }

  const region = compound([
    compoundTag('Position', [intTag('x', 0), intTag('y', 0), intTag('z', 0)]),
    compoundTag('Size', [intTag('x', w), intTag('y', h), intTag('z', l)]),
    listTag('BlockStatePalette', 10, ['air', 'stone'].map((name) => compound([strTag('Name', 'minecraft:' + name)]))),
    named(12, 'BlockStates', Buffer.concat([i32(longs.length), ...longs.map((v) => long(v))])),
    listTag('Entities', 10, []),
    listTag('TileEntities', 10, []),
    listTag('PendingBlockTicks', 10, []),
    listTag('PendingFluidTicks', 10, []),
  ]);

  const root = compound([
    intTag('Version', 7),
    intTag('MinecraftDataVersion', 4671),
    compoundTag('Regions', [named(10, 'AO', region)]),
  ]);

  return zlib.gzipSync(Buffer.concat([u8(10), str(''), root]));
};

/* 1×1×1 的箱子，Items 里放钻石、红石和一个带内容的潜影盒 */
const buildContainerFixture = () => {
  const region = compound([
    compoundTag('Position', [intTag('x', 10), intTag('y', 0), intTag('z', 0)]),
    compoundTag('Size', [intTag('x', -3), intTag('y', 1), intTag('z', 1)]),
    listTag('BlockStatePalette', 10, ['air', 'chest'].map((name) => compound([strTag('Name', 'minecraft:' + name)]))),
    named(12, 'BlockStates', Buffer.concat([i32(1), long(21n)])),
    listTag('Entities', 10, []),
    listTag('TileEntities', 10, [
      compound([
        strTag('id', 'minecraft:chest'),
        intTag('x', 0),
        intTag('y', 0),
        intTag('z', 0),
        listTag('Items', 10, [
          compound([strTag('id', 'minecraft:diamond'), named(1, 'Count', u8(64)), named(1, 'Slot', u8(0))]),
          compound([strTag('id', 'minecraft:redstone'), named(1, 'Count', u8(32)), named(1, 'Slot', u8(1))]),
          compound([
            strTag('id', 'minecraft:shulker_box'),
            named(1, 'Count', u8(1)),
            named(1, 'Slot', u8(2)),
            compoundTag('tag', [
              compoundTag('BlockEntityTag', [
                listTag('Items', 10, [
                  compound([strTag('id', 'minecraft:diamond'), named(1, 'Count', u8(16)), named(1, 'Slot', u8(0))]),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
      compound([
        strTag('id', 'minecraft:chest'),
        intTag('x', 1),
        intTag('y', 0),
        intTag('z', 0),
      ]),
    ]),
    listTag('PendingBlockTicks', 10, []),
    listTag('PendingFluidTicks', 10, []),
  ]);

  const root = compound([
    intTag('Version', 7),
    intTag('MinecraftDataVersion', 4671),
    compoundTag('Regions', [named(10, 'Chest', region)]),
  ]);

  return zlib.gzipSync(Buffer.concat([u8(10), str(''), root]));
};

const buildSingleBlock = (names) => {
  const palette = ['air', ...names];
  const region = compound([
    compoundTag('Position', [intTag('x', 0), intTag('y', 0), intTag('z', 0)]),
    compoundTag('Size', [intTag('x', 1), intTag('y', 1), intTag('z', 1)]),
    listTag('BlockStatePalette', 10, palette.map((name) => compound([strTag('Name', 'minecraft:' + name)]))),
    named(12, 'BlockStates', Buffer.concat([i32(1), long(1n)])),
    listTag('Entities', 10, []),
    listTag('TileEntities', 10, []),
    listTag('PendingBlockTicks', 10, []),
    listTag('PendingFluidTicks', 10, []),
  ]);
  const root = compound([
    intTag('Version', 7),
    intTag('MinecraftDataVersion', 4671),
    compoundTag('Regions', [named(10, 'Block', region)]),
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

test('机器投影：相邻方块让面角产生环境光遮蔽', async () => {
  const result = await core.parse(buildAOFixture());
  const colors = result.opaque.colors;
  let shaded = false;
  for (let v = 0; v < colors.length; v += 12) {
    const r = [colors[v], colors[v + 3], colors[v + 6], colors[v + 9]];
    if (Math.max(...r) - Math.min(...r) > 0.02) {
      shaded = true;
      break;
    }
  }
  assert.ok(shaded, '相邻方块应让面角顶点变暗');
});

test('机器投影：容器里的物品会被解析并计入统计', async () => {
  const result = await core.parse(buildContainerFixture());
  assert.equal(result.containerCount, 1);
  assert.equal(result.containerItemTotal, 113);
  const counts = Object.fromEntries(result.containerItems.map((item) => [item.id, item.count]));
  assert.equal(counts.diamond, 80);
  assert.equal(counts.redstone, 32);
  assert.equal(counts.shulker_box, 1);
  assert.equal(result.containerItems[0].id, 'diamond');

  assert.equal(result.containers.length, 2);
  const chest = result.containers[0];
  assert.equal(chest.id, 'chest');
  assert.deepEqual(chest.coord, [0, 0, 0]);
  assert.equal(result.containers[1].items.length, 0);
  assert.equal(chest.items.length, 3);
  const diamond = chest.items.find((item) => item.id === 'diamond');
  assert.equal(diamond.count, 64);
  assert.equal(diamond.slot, 0);
  const shulker = chest.items.find((item) => item.id === 'shulker_box');
  assert.equal(shulker.nested.length, 1);
  assert.equal(shulker.nested[0].id, 'diamond');
  assert.equal(shulker.nested[0].count, 16);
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
  assert.equal(meta.itemNames.diamond, '钻石');
  assert.ok(meta.frames.item_frame >= 0);
  assert.ok(meta.blocks.glass.icon >= 0);
  assert.ok(meta.blocks.heavy_core.icon >= 0);
  assert.equal(meta.blocks.oak_leaves.noOcclude, true);
  assert.equal(meta.textureNames[meta.blocks.grass_block.icon], 'grass_block_top');
  const grassModel = meta.models[meta.blocks.grass_block.variants[0][1]];
  assert.ok(grassModel.f.some((faces) => faces.some((face) => face && face[9] === 1)),
    '草方块侧面叠加层需要 tintindex');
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

test('机器投影：旧版红珊瑚 id 会映射到 26.3 的火珊瑚', async () => {
  const meta = JSON.parse(fs.readFileSync(path.resolve('C:/Users/Administrator/Desktop/bailuzhou/assets/mc/meta.json'), 'utf8'));
  for (const id of ['red_coral_fan', 'red_coral_wall_fan', 'red_coral_block']) {
    const result = await core.parse(buildSingleBlock([id]), { meta });
    const material = result.materials.find((item) => item.id === id);
    assert.ok(material, id);
    assert.notEqual(material.name, '未知方块', id);
    assert.ok(material.icon >= 0, id);
  }
});

test('机器投影：收藏、投影房间的界面、迁移和逻辑都已就位', () => {
  const root = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
  const html = fs.readFileSync(path.join(root, 'main/projection/index.html'), 'utf8');
  for (const id of [
    'projLibView', 'projRoomsView', 'projRoomTitle', 'projRoomCreateBtn', 'projFav',
    'projRoom', 'projRoomName', 'projRoomLive', 'projRoomMembers', 'projRoomItems',
    'projRoomAdd', 'projRoomUpload', 'projRoomEnd', 'projRoomLeave', 'projRoomFold',
    'projLibFlash', 'projUploadNote', 'projLibSearch', 'projLibSort',
    'projRoomUnlisted', 'projRoomVoteLen', 'projRoomVoteState', 'projRoomResult',
    'projRoomEndVote', 'projRoomInvite', 'projShot', 'projLink', 'projRoomFlash',
    'projShareList', 'projShareTitleField', 'projShareNoteField',
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
  assert.match(html, /type="file"[^>]*multiple/);
  assert.match(html, /可多选/);
  assert.match(html, /data-lib-tab="fav"/);
  assert.match(html, /data-lib-tab="rooms"/);

  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'dev/supabase/manifest.json'), 'utf8'));
  assert.ok(manifest.files.includes('phase14-rooms-favorites.sql'));
  assert.ok(manifest.files.includes('phase15-room-uploads.sql'));
  assert.ok(manifest.files.includes('phase16-covers-votes.sql'));

  const sql = fs.readFileSync(path.join(root, 'dev/supabase/phase14-rooms-favorites.sql'), 'utf8');
  assert.match(sql, /create table if not exists public\.projection_favorites/);
  assert.match(sql, /create table if not exists public\.projection_rooms/);
  assert.match(sql, /create table if not exists public\.projection_room_items/);
  assert.match(sql, /create table if not exists public\.projection_room_members/);
  assert.match(sql, /create table if not exists public\.projection_room_votes/);
  assert.match(sql, /alter publication supabase_realtime add table public\.projection_rooms/);
  assert.match(sql, /room-items-limit/);
  assert.match(sql, /primary key \(item_id, user_id\)/);

  const sql15 = fs.readFileSync(path.join(root, 'dev/supabase/phase15-room-uploads.sql'), 'utf8');
  assert.match(sql15, /create table if not exists public\.projection_room_uploads/);
  assert.match(sql15, /'room-projections'/);
  assert.match(sql15, /num_nonnulls\(projection_id, upload_id\) = 1/);
  assert.match(sql15, /create policy room_projections_storage_read on storage\.objects/);

  const sql16 = fs.readFileSync(path.join(root, 'dev/supabase/phase16-covers-votes.sql'), 'utf8');
  assert.match(sql16, /add column if not exists cover_path/);
  assert.match(sql16, /'projection-covers'/);
  assert.match(sql16, /add column if not exists is_listed/);
  assert.match(sql16, /add column if not exists vote_deadline/);
  assert.match(sql16, /add column if not exists votes_closed/);
  assert.match(sql16, /votes_closed = false/);
  assert.match(sql16, /create or replace function public\.transfer_projection_room/);

  const js = fs.readFileSync(path.join(root, 'assets/projection.js'), 'utf8');
  assert.match(js, /const toggleFavorite = async/);
  assert.match(js, /const loadFavorites = async/);
  assert.match(js, /const enterRoom = async/);
  assert.match(js, /const castVote = async/);
  assert.match(js, /const setRoomActive = async/);
  assert.match(js, /postgres_changes/);
  assert.match(js, /ROOM_POLL_MS = 3000/);
  assert.match(js, /const followActiveItem =/);
  assert.match(js, /openShare\(\{ forRoom: true \}\)/);
  assert.match(js, /ROOM_BUCKET = 'room-projections'/);
  assert.match(js, /const roomItemMedia =/);
  assert.match(js, /createSignedUrl/);
  assert.match(js, /upload:projection_room_uploads/);
  assert.match(js, /const makeCoverBlob =/);
  assert.match(js, /const roomVotingOpen =/);
  assert.match(js, /const bootFromUrl = async/);
  assert.match(js, /const takeShot =/);
  assert.match(js, /transfer_projection_room/);
  assert.match(js, /const prepareShareFiles = async/);
  assert.match(js, /const shareEntryTitle =/);
  assert.match(js, /const syncShareSubmit =/);
  assert.match(js, /ready > 1/);
  assert.match(js, /uploadedRows/);

  const css = fs.readFileSync(path.join(root, 'assets/style.css'), 'utf8');
  assert.match(css, /\.proj-room \{/);
  assert.match(css, /\.proj-lib-tab\.is-on/);
  assert.match(css, /\.proj-room-vote\.is-on/);
  assert.match(css, /\.proj-lib-tools/);
  assert.match(css, /\.proj-room-bar/);
  assert.match(css, /\.proj-rooms-cover/);
  assert.match(css, /\.proj-share-row/);
});

test('机器投影：投影库入口、上传逻辑和数据库迁移都已就位', () => {
  const root = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
  const html = fs.readFileSync(path.join(root, 'main/projection/index.html'), 'utf8');
  assert.match(html, /id="projLibBtn"/);
  assert.match(html, /id="projLibList"/);
  assert.match(html, /id="projUploadForm"/);
  assert.match(html, /id="projDownload"/);
  assert.match(html, /id="projLit"/);
  assert.match(html, /id="projContainersOpen"/);
  assert.match(html, /id="projBoxesList"/);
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
