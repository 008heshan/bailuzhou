/* ============================================================
   白鹭洲 · 机器投影核心
   .litematic 的解压、NBT 解析、方块调色和网格生成都在这里。
   主线程与 Web Worker 共用同一份代码，文件不会离开浏览器。
   ============================================================ */
(function (root) {
  'use strict';

  const MAX_VOLUME = 16000000;
  const CAP_LIMIT = 1200000;

  const fail = (code, message) => {
    const err = new Error(message);
    err.code = code;
    return err;
  };

  const asBytes = (input) => {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    throw fail('bad-file', '读不到这个文件的内容。');
  };

  /* ---------- 解压 ---------- */
  const inflate = async (input) => {
    const bytes = asBytes(input);
    const gzip = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
    if (!gzip) return bytes;
    if (typeof DecompressionStream === 'undefined') {
      throw fail('no-inflate', '当前浏览器不支持解压，请换用新版 Chrome、Edge 或 Safari。');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  };

  /* ---------- NBT ---------- */
  const parseNBT = (bytes) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder('utf-8');
    let pos = 0;

    const need = (n) => {
      if (pos + n > view.byteLength) throw fail('bad-nbt', '投影文件不完整，可能在传输时被截断。');
    };
    const string = () => {
      need(2);
      const len = view.getUint16(pos);
      pos += 2;
      need(len);
      const out = decoder.decode(bytes.subarray(pos, pos + len));
      pos += len;
      return out;
    };
    const payload = (type, depth) => {
      if (depth > 64) throw fail('bad-nbt', '投影里的数据结构套得太深。');
      switch (type) {
        case 1: need(1); return view.getInt8(pos++);
        case 2: need(2); { const v = view.getInt16(pos); pos += 2; return v; }
        case 3: need(4); { const v = view.getInt32(pos); pos += 4; return v; }
        case 4: need(8); { const v = Number(view.getBigInt64(pos)); pos += 8; return v; }
        case 5: need(4); { const v = view.getFloat32(pos); pos += 4; return v; }
        case 6: need(8); { const v = view.getFloat64(pos); pos += 8; return v; }
        case 7: {
          need(4);
          const len = view.getInt32(pos);
          pos += 4;
          if (len < 0) throw fail('bad-nbt', '投影里的数组长度不对。');
          need(len);
          const out = bytes.slice(pos, pos + len);
          pos += len;
          return out;
        }
        case 8:
          return string();
        case 9: {
          need(5);
          const item = view.getUint8(pos++);
          const len = view.getInt32(pos);
          pos += 4;
          if (len < 0 || len > 2000000) throw fail('bad-nbt', '投影里的列表长度不对。');
          const out = new Array(len);
          for (let i = 0; i < len; i += 1) out[i] = payload(item, depth + 1);
          return out;
        }
        case 10: {
          const out = Object.create(null);
          for (;;) {
            need(1);
            const t = view.getUint8(pos++);
            if (t === 0) break;
            const name = string();
            out[name] = payload(t, depth + 1);
          }
          return out;
        }
        case 11: {
          need(4);
          const len = view.getInt32(pos);
          pos += 4;
          if (len < 0 || len > 4000000) throw fail('bad-nbt', '投影里的整数数组异常。');
          need(len * 4);
          const out = new Int32Array(len);
          for (let i = 0; i < len; i += 1) out[i] = view.getInt32(pos + i * 4);
          pos += len * 4;
          return out;
        }
        case 12: {
          need(4);
          const len = view.getInt32(pos);
          pos += 4;
          if (len < 0) throw fail('bad-nbt', '投影里的长整数数组异常。');
          need(len * 8);
          /* 位数组按 LSB 开始取，所以每个 long 先存低 32 位，再存高 32 位 */
          const words = new Uint32Array(len * 2);
          for (let i = 0; i < len; i += 1) {
            words[i * 2] = view.getUint32(pos + 4);
            words[i * 2 + 1] = view.getUint32(pos);
            pos += 8;
          }
          return { __bzLongs: words };
        }
        default:
          throw fail('bad-nbt', '投影里有无法识别的数据类型（' + type + '）。');
      }
    };

    need(1);
    const type = view.getUint8(pos++);
    if (type !== 10) throw fail('bad-format', '这不是一个有效的 .litematic 投影文件。');
    string();
    return payload(10, 0);
  };

  /* ---------- 方块调色 ---------- */
  const DYES = {
    white: '#e6e8e7',
    orange: '#e98a3c',
    magenta: '#bd57b8',
    light_blue: '#4fb5d8',
    yellow: '#e8c34a',
    lime: '#7ab73c',
    pink: '#e79ab2',
    gray: '#4b5256',
    light_gray: '#9a9d98',
    cyan: '#3e8f95',
    purple: '#7f4b9e',
    blue: '#3b4c9b',
    brown: '#745339',
    green: '#556f32',
    red: '#a63e37',
    black: '#25282a',
  };

  const DYE_CN = {
    white: '白色', orange: '橙色', magenta: '品红色', light_blue: '淡蓝色',
    yellow: '黄色', lime: '黄绿色', pink: '粉红色', gray: '灰色',
    light_gray: '淡灰色', cyan: '青色', purple: '紫色', blue: '蓝色',
    brown: '棕色', green: '绿色', red: '红色', black: '黑色',
  };

  const EXACT = {
    stone: '#808080', smooth_stone: '#9a9a9a', granite: '#9a6b5d',
    polished_granite: '#9d6f62', diorite: '#c4c4be', polished_diorite: '#cccbc5',
    andesite: '#8a8c88', polished_andesite: '#90928e', tuff: '#6c6f63',
    polished_tuff: '#71746a', chiseled_tuff: '#6e7166', calcite: '#dcdcd6',
    dripstone_block: '#866c5c', deepslate: '#4c4c55', cobbled_deepslate: '#4e4e56',
    polished_deepslate: '#4a4a52', deepslate_bricks: '#46464e', deepslate_tiles: '#37373e',
    chiseled_deepslate: '#3b3b42', cracked_deepslate_tiles: '#34343b',
    cobblestone: '#7a7a7a', mossy_cobblestone: '#6c7f5e', gravel: '#8a8582',
    dirt: '#79553a', coarse_dirt: '#7a583c', rooted_dirt: '#6b5038',
    grass_block: '#6a9a45', podzol: '#5f4526', mycelium: '#6f6564',
    mud: '#3c343a', packed_mud: '#8c6a4d', clay: '#a4a8b8',
    sand: '#dbd3a0', red_sand: '#b76a3c', sandstone: '#dbcf9e',
    red_sandstone: '#b8683c', smooth_sandstone: '#dcd0a0', cut_sandstone: '#d9cd9c',
    bricks: '#96604e', mud_bricks: '#6a4e42', nether_bricks: '#392427',
    red_nether_bricks: '#4c2224', stone_bricks: '#797979', mossy_stone_bricks: '#6c7a5f',
    cracked_stone_bricks: '#74746f', chiseled_stone_bricks: '#75756f',
    obsidian: '#2a2234', crying_obsidian: '#4a2a6b', bedrock: '#565656',
    netherrack: '#6f3634', soul_sand: '#5b4a3a', soul_soil: '#4e3f32',
    glowstone: '#e3b96a', shroomlight: '#e4935d', magma_block: '#8a3b1e',
    end_stone: '#d9dcae', end_stone_bricks: '#d3d6a5', purpur_block: '#a97ba9',
    purpur_pillar: '#a97ba9', quartz_block: '#e8e3da', smooth_quartz: '#e8e3da',
    prismarine: '#6fa596', dark_prismarine: '#346b5f', prismarine_bricks: '#68a08f',
    sea_lantern: '#cdd8c9', snow_block: '#eef2f2', snow: '#f4f7f7',
    ice: '#9cc6e8', packed_ice: '#99b8d5', blue_ice: '#8ab0e0', frosted_ice: '#a8cbe8',
    water: '#3f76a8', flowing_water: '#3f76a8', lava: '#d66a25',
    glass: '#b9d7e0', glass_pane: '#b9d7e0', tinted_glass: '#3c3f45',
    honey_block: '#e8a63a', slime_block: '#7fbf4a', terracotta: '#9c6b4f',
    iron_block: '#d9d9d9', gold_block: '#f2d24f', diamond_block: '#63d8cc',
    emerald_block: '#45c66d', lapis_block: '#2f4d9a', redstone_block: '#b32424',
    coal_block: '#1b1b1b', copper_block: '#c06a45', netherite_block: '#443f45',
    amethyst_block: '#9270c0', bone_block: '#d8d2be', dried_kelp_block: '#3b4a35',
    hay_block: '#c9a23e', melon: '#6f9e3a', pumpkin: '#c97a2a', carved_pumpkin: '#c97a2a',
    jack_o_lantern: '#d98a35', bookshelf: '#9a7444', crafting_table: '#7a5535',
    furnace: '#6f6f6f', blast_furnace: '#5c5c5f', smoker: '#6b5b4b',
    chest: '#a8763e', barrel: '#8f6b43', tnt: '#b33a2f', sponge: '#c7c34a',
    moss_block: '#5d7f3a', vine: '#4f7a35', lily_pad: '#4f7a35',
    bamboo: '#c6a45e', scaffolding: '#c6a45e', ladder: '#8a6a45',
    honeycomb_block: '#e0a13a', beehive: '#c79a54', bee_nest: '#c79a54',
    sea_pickle: '#7fa05a', ochre_froglight: '#e3d9a0', verdant_froglight: '#a8c98a',
    pearlescent_froglight: '#e0c0d8', amethyst_cluster: '#9270c0',
    cobweb: '#d8d8d8', iron_bars: '#8f9295', chain: '#7d8185', lantern: '#b98a4a',
    torch: '#c9a05a', wall_torch: '#c9a05a', soul_torch: '#4fc4c4',
    soul_lantern: '#4fc4c4', campfire: '#8a5a32', soul_campfire: '#4a8a8a',
    redstone_lamp: '#7b4c2a', target: '#d8c8b8', note_block: '#7a5535',
    jukebox: '#6b4a32', lectern: '#a07a4a', composter: '#8a6a42',
    bee_nest_front: '#c79a54', daylight_detector: '#b8a888',
    redstone_wire: '#a83c3c', redstone_torch: '#c9a05a', repeater: '#9a8a7a',
    comparator: '#9a8a7a', observer: '#5a5a5e', piston: '#8a7a5a',
    sticky_piston: '#8a7a5a', dispenser: '#6f6f6f', dropper: '#6f6f6f',
    hopper: '#4f4f52', cauldron: '#5a5a5e', anvil: '#4a4a4e',
    enchanting_table: '#3b3a5a', ender_chest: '#2a3a42',
  };

  const WOOD = {
    oak: '#b08a55', spruce: '#7a5a3d', birch: '#d6c68f', jungle: '#a87a4e',
    acacia: '#ad5f36', dark_oak: '#4b3524', mangrove: '#7b4a39',
    cherry: '#dfb7ae', bamboo: '#c6a45e', crimson: '#6d3a4e', warped: '#3b6a6b',
  };

  const BARK = {
    oak: '#6d5137', spruce: '#4a3726', birch: '#d7d1c1', jungle: '#5b452a',
    acacia: '#6b4e35', dark_oak: '#3c2d1e', mangrove: '#5a3a2c',
    cherry: '#7a4a4a', crimson: '#5a2d3e', warped: '#3a5456',
  };

  const LEAF = {
    oak: '#4f7a35', spruce: '#3e5b3d', birch: '#6f8f4a', jungle: '#3f7a2e',
    acacia: '#5f7f3a', dark_oak: '#33582a', mangrove: '#4a7a3a',
    cherry: '#e6b3c4', azalea: '#5f7f45', flowering_azalea: '#8a6f8f',
  };

  const AIR = new Set(['air', 'cave_air', 'void_air', 'structure_void', 'light']);

  /* 旧版本投影里的方块 id，映射到 26.3 的新 id */
  const BLOCK_ALIAS = {
    chain: 'iron_chain',
    grass: 'short_grass',
    grass_path: 'dirt_path',
    red_coral: 'fire_coral',
    red_coral_block: 'fire_coral_block',
    red_coral_fan: 'fire_coral_fan',
    red_coral_wall_fan: 'fire_coral_wall_fan',
    dead_red_coral: 'dead_fire_coral',
    dead_red_coral_block: 'dead_fire_coral_block',
    dead_red_coral_fan: 'dead_fire_coral_fan',
    dead_red_coral_wall_fan: 'dead_fire_coral_wall_fan',
  };

  const hexToRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  const rgbToHex = (rgb) => '#' + rgb.map((v) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  const mix = (rgb, target, t) => [
    rgb[0] + (target[0] - rgb[0]) * t,
    rgb[1] + (target[1] - rgb[1]) * t,
    rgb[2] + (target[2] - rgb[2]) * t,
  ];

  const lighten = (hex, t) => rgbToHex(mix(hexToRgb(hex), [255, 255, 255], t));
  const darken = (hex, t) => rgbToHex(mix(hexToRgb(hex), [0, 0, 0], t));

  const hashName = (text) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  const hslToRgb = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const hp = (h % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let rgb;
    if (hp < 1) rgb = [c, x, 0];
    else if (hp < 2) rgb = [x, c, 0];
    else if (hp < 3) rgb = [0, c, x];
    else if (hp < 4) rgb = [0, x, c];
    else if (hp < 5) rgb = [x, 0, c];
    else rgb = [c, 0, x];
    const m = l - c / 2;
    return rgb.map((v) => (v + m) * 255);
  };

  const fallbackColor = (name) => {
    const h = hashName(name);
    const hue = h % 360;
    const sat = 0.24 + ((h >>> 9) % 18) / 100;
    const lit = 0.44 + ((h >>> 17) % 16) / 100;
    return rgbToHex(hslToRgb(hue, sat, lit));
  };

  const patternColor = (name) => {
    let m = name.match(/^(.+)_wool$/);
    if (m && DYES[m[1]]) return lighten(DYES[m[1]], 0.18);
    m = name.match(/^(.+)_concrete_powder$/);
    if (m && DYES[m[1]]) return lighten(DYES[m[1]], 0.3);
    m = name.match(/^(.+)_concrete$/);
    if (m && DYES[m[1]]) return DYES[m[1]];
    m = name.match(/^(.+)_terracotta$/);
    if (m && DYES[m[1]]) return rgbToHex(mix(hexToRgb(DYES[m[1]]), [150, 100, 70], 0.34));
    m = name.match(/^(.+)_stained_glass(_pane)?$/);
    if (m && DYES[m[1]]) return lighten(DYES[m[1]], 0.42);
    m = name.match(/^(.+)_carpet$/);
    if (m && DYES[m[1]]) return lighten(DYES[m[1]], 0.12);
    m = name.match(/^(.+)_bed$/);
    if (m && DYES[m[1]]) return DYES[m[1]];
    m = name.match(/^(.+)_shulker_box$/);
    if (m && DYES[m[1]]) return DYES[m[1]];
    m = name.match(/^(.+?)_(?:wall_)?banner$/);
    if (m && DYES[m[1]]) return DYES[m[1]];
    m = name.match(/^(.+?)_(?:wall_)?(?:hanging_)?sign$/);
    if (m && WOOD[m[1]]) return WOOD[m[1]];
    m = name.match(/^(.+)_candle$/);
    if (m && DYES[m[1]]) return lighten(DYES[m[1]], 0.24);

    m = name.match(/^(.+)_planks$/);
    if (m && WOOD[m[1]]) return WOOD[m[1]];
    m = name.match(/^stripped_(.+)_(log|wood|stem|hyphae)$/);
    if (m && WOOD[m[1]]) return lighten(WOOD[m[1]], 0.16);
    m = name.match(/^(.+)_(log|wood|stem|hyphae)$/);
    if (m && (BARK[m[1]] || WOOD[m[1]])) return BARK[m[1]] || WOOD[m[1]];
    m = name.match(/^(.+)_leaves$/);
    if (m && LEAF[m[1]]) return LEAF[m[1]];
    if (/_leaves$/.test(name)) return '#5f7f45';

    if (/_stained_glass(_pane)?$/.test(name)) return '#b9d7e0';
    if (/_glass(_pane)?$/.test(name)) return '#b9d7e0';
    if (/_terracotta$/.test(name)) return '#9c6b4f';
    if (/_concrete$/.test(name)) return '#8a8a8a';
    if (/_wool$/.test(name)) return '#d8d8d8';

    if (name.includes('deepslate')) return '#4a4a52';
    if (name.includes('blackstone')) return '#2b2224';
    if (name.includes('quartz')) return '#e8e3da';
    if (name.includes('sandstone')) return '#d9cd9c';
    if (name.includes('sand')) return '#dbd3a0';
    if (name.includes('gravel')) return '#8a8582';
    if (name.includes('cobble')) return '#7a7a7a';
    if (name.includes('brick')) return '#96604e';
    if (name.includes('stone')) return '#7f7f7f';
    if (name.includes('dirt') || name.includes('mud')) return '#79553a';
    if (name.includes('clay')) return '#a4a8b8';
    if (name.includes('snow')) return '#eef2f2';
    if (name.includes('leaves')) return '#5f7f45';
    if (name.includes('grass') || name.includes('moss')) return '#5d7f3a';
    if (name.includes('copper')) {
      if (name.includes('oxidized')) return '#4f8a76';
      if (name.includes('weathered')) return '#5f9a85';
      if (name.includes('exposed')) return '#8aa88a';
      return '#c06a45';
    }
    if (name.includes('amethyst')) return '#9270c0';
    if (name.includes('diamond')) return '#63d8cc';
    if (name.includes('emerald')) return '#45c66d';
    if (name.includes('lapis')) return '#2f4d9a';
    if (name.includes('redstone')) return '#b32424';
    if (name.includes('gold')) return '#f2d24f';
    if (name.includes('iron')) return '#d0d0d2';
    if (name.includes('coal')) return '#2a2a2a';
    if (name.includes('netherite')) return '#443f45';
    if (name.includes('nether')) return '#5a3030';
    if (name.includes('purpur')) return '#a97ba9';
    if (name.includes('end_stone')) return '#d9dcae';
    if (name.includes('obsidian')) return '#2a2234';
    if (name.includes('water')) return '#3f76a8';
    if (name.includes('lava')) return '#d66a25';
    if (name.includes('ice')) return '#9cc6e8';

    return '';
  };

  const isTranslucent = (name) =>
    name === 'water' || name === 'flowing_water' || name === 'bubble_column' || name === 'ice'
    || name === 'packed_ice' || name === 'blue_ice' || name === 'frosted_ice'
    || name === 'glass' || name === 'glass_pane' || name === 'tinted_glass'
    || name === 'honey_block' || name === 'slime_block'
    || /_glass$/.test(name) || /_glass_pane$/.test(name);

  const alphaOf = (name) => {
    if (name === 'glass' || name === 'glass_pane' || /_glass(_pane)?$/.test(name)) {
      return name === 'tinted_glass' ? 0.62 : 0.34;
    }
    if (name === 'honey_block') return 0.72;
    if (name === 'slime_block') return 0.62;
    if (name === 'water' || name === 'flowing_water' || name === 'bubble_column') return 0.55;
    return 0.5;
  };

  const isEmissive = (name) =>
    /(glowstone|sea_lantern|shroomlight|froglight|jack_o_lantern|lantern|_torch$|campfire|magma|lava|redstone_lamp)/.test(name);

  const NAME_CN = {
    stone: '石头', cobblestone: '圆石', mossy_cobblestone: '苔藓圆石', dirt: '泥土',
    grass_block: '草方块', sand: '沙子', gravel: '沙砾', clay: '黏土',
    oak_planks: '橡木木板', spruce_planks: '云杉木板', birch_planks: '白桦木板',
    jungle_planks: '丛林木板', acacia_planks: '金合欢木板', dark_oak_planks: '深色橡木木板',
    cherry_planks: '樱花木板', bamboo_planks: '竹板',
    oak_log: '橡木原木', spruce_log: '云杉原木', birch_log: '白桦原木',
    jungle_log: '丛林原木', acacia_log: '金合欢原木', dark_oak_log: '深色橡木原木',
    oak_leaves: '橡树树叶', spruce_leaves: '云杉树叶', birch_leaves: '白桦树叶',
    cherry_leaves: '樱花树叶', glass: '玻璃', water: '水', lava: '岩浆',
    stone_bricks: '石砖', bricks: '红砖', deepslate: '深板岩', deepslate_tiles: '深板岩瓦',
    deepslate_bricks: '深板岩砖', calcite: '方解石', tuff: '凝灰岩',
    sandstone: '砂岩', red_sandstone: '红砂岩',
    netherrack: '下界岩', nether_bricks: '下界砖', soul_sand: '灵魂沙',
    end_stone: '末地石', purpur_block: '紫珀块', obsidian: '黑曜石',
    bedrock: '基岩', snow_block: '雪块', ice: '冰', packed_ice: '浮冰', blue_ice: '蓝冰',
    iron_block: '铁块', gold_block: '金块', diamond_block: '钻石块',
    emerald_block: '绿宝石块', lapis_block: '青金石块', redstone_block: '红石块',
    coal_block: '煤炭块', copper_block: '铜块', netherite_block: '下界合金块',
    amethyst_block: '紫水晶块', quartz_block: '石英块', prismarine: '海晶石',
    sea_lantern: '海晶灯', glowstone: '荧石', shroomlight: '菌光体',
    honey_block: '蜂蜜块', slime_block: '黏液块', terracotta: '陶瓦',
    bookshelf: '书架', crafting_table: '工作台', chest: '箱子', barrel: '木桶',
    furnace: '熔炉', lantern: '灯笼', campfire: '营火', tnt: 'TNT',
    redstone_wire: '红石线', hopper: '漏斗', observer: '侦测器', piston: '活塞',
    moss_block: '苔藓块', vine: '藤蔓', bamboo: '竹子', scaffolding: '脚手架',
  };

  const labelOf = (name) => {
    if (NAME_CN[name]) return NAME_CN[name];
    const patterns = [
      ['_concrete_powder', '混凝土粉末'], ['_concrete', '混凝土'],
      ['_stained_glass_pane', '染色玻璃板'], ['_stained_glass', '染色玻璃'],
      ['_glass_pane', '玻璃板'], ['_terracotta', '陶瓦'], ['_wool', '羊毛'],
      ['_carpet', '地毯'], ['_planks', '木板'], ['_leaves', '树叶'],
      ['_log', '原木'], ['_wood', '木头'], ['_bricks', '砖'], ['_ore', '矿石'],
      ['_block', '块'],
    ];
    for (const [suffix, cn] of patterns) {
      if (name.endsWith(suffix)) {
        const head = name.slice(0, -suffix.length);
        const dyeCn = DYE_CN[head];
        return (dyeCn || head.replace(/_/g, ' ')) + cn;
      }
    }
    return name.replace(/_/g, ' ');
  };

  /* sRGB → 线性，保证 3D 输出和色板一致 */
  const LINEAR = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    const c = i / 255;
    LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  const makePaletteEntry = (rawName) => {
    const name = String(rawName || 'minecraft:air').replace(/^minecraft:/, '').toLowerCase();
    if (AIR.has(name)) return { kind: 0, id: name };
    let hex = EXACT[name];
    if (!hex) hex = patternColor(name) || fallbackColor(name);
    const rgb = hexToRgb(hex);
    const boost = isEmissive(name) ? 1.16 : 1;
    const linear = [
      Math.min(1, LINEAR[rgb[0]] * boost),
      Math.min(1, LINEAR[rgb[1]] * boost),
      Math.min(1, LINEAR[rgb[2]] * boost),
    ];
    const translucent = isTranslucent(name);
    return {
      kind: translucent ? 2 : 1,
      id: name,
      hex: rgbToHex(rgb),
      alpha: translucent ? alphaOf(name) : 1,
      linear,
      label: labelOf(name),
    };
  };

  /* ---------- 材质 ---------- */
  const TINT_GRASS = '#91bd59';
  const TINT_WATER = '#3f76e4';
  const TINT_LEAVES = {
    oak_leaves: '#77ab2f', spruce_leaves: '#619961', birch_leaves: '#80a755',
    jungle_leaves: '#59c93c', acacia_leaves: '#77ab2f', dark_oak_leaves: '#77ab2f',
    mangrove_leaves: '#8db127', cherry_leaves: '#fcc9e8', pale_oak_leaves: '#b7c6a3',
  };

  /* 模型里带 tintindex 的面用这里的颜色；缺省白色表示不改贴图原色 */
  const TINT_PLANTS = {
    grass_block: TINT_GRASS,
    short_grass: TINT_GRASS, grass: TINT_GRASS, fern: TINT_GRASS,
    tall_grass: TINT_GRASS, large_fern: TINT_GRASS, potted_fern: TINT_GRASS,
    bush: TINT_GRASS, leaf_litter: '#6d4a2b',
    vine: '#48b518', lily_pad: '#71c35c',
    big_dripleaf: '#6b8e3e', small_dripleaf: '#6b8e3e',
    water_cauldron: TINT_WATER,
    ...TINT_LEAVES,
  };

  const tintColorFor = (id) => TINT_PLANTS[id]
    || (/(_stem|attached_.*_stem)$/.test(id) ? '#c1d66a' : null);

  /* 原版一些贴图是灰度的，游戏里靠生物群系染色；这里用平原色近似 */
  const tintFacesFor = (id) => {
    if (id === 'grass_block') return [TINT_GRASS, null, null, null, null, null];
    if (id === 'short_grass' || id === 'grass' || id === 'fern'
        || id === 'tall_grass' || id === 'large_fern'
        || id === 'vine' || id === 'lily_pad') {
      return [TINT_GRASS, TINT_GRASS, TINT_GRASS, TINT_GRASS, TINT_GRASS, TINT_GRASS];
    }
    if (id === 'water' || id === 'flowing_water' || id === 'bubble_column') {
      return [TINT_WATER, TINT_WATER, TINT_WATER, TINT_WATER, TINT_WATER, TINT_WATER];
    }
    if (id === 'redstone_wire') {
      return ['#ff0000', '#ff0000', '#ff0000', '#ff0000', '#ff0000', '#ff0000'];
    }
    const leaf = TINT_LEAVES[id];
    if (leaf) return [leaf, leaf, leaf, leaf, leaf, leaf];
    return null;
  };

  const hexToLinear = (hex) => {
    const rgb = hexToRgb(hex);
    return [LINEAR[rgb[0]], LINEAR[rgb[1]], LINEAR[rgb[2]]];
  };

  /* ---------- 网格 ---------- */
  const FACES = [
    { idx: 0, shade: 1.0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
    { idx: 1, shade: 0.5, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
    { idx: 2, shade: 0.6, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
    { idx: 3, shade: 0.6, corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
    { idx: 4, shade: 0.8, corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
    { idx: 5, shade: 0.8, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
  ];

  const DIR_NORMAL = [
    [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
  ];

  /* 每个面的 UV 角点顺序要和 FACES 的 corners 对得上，v=0 是贴图顶部 */
  const FACE_UVS = [    [[0, 0], [0, 1], [1, 1], [1, 0]],
    [[0, 0], [1, 0], [1, 1], [0, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
  ];

  const writeFace = (writer, x, y, z, entry, face, ao) => {
    const corners = face.corners;
    const shade = face.shade;
    const fi = face.idx;
    const X = x + writer.ox;
    const Y = y + writer.oy;
    const Z = z + writer.oz;
    let r;
    let g;
    let b;
    if (writer.textured) {
      const tint = entry.faceTint && entry.faceTint[fi];
      if (tint) {
        r = tint[0] * shade; g = tint[1] * shade; b = tint[2] * shade;
      } else {
        r = shade; g = shade; b = shade;
      }
    } else {
      r = entry.linear[0] * shade;
      g = entry.linear[1] * shade;
      b = entry.linear[2] * shade;
    }
    const base = writer.v;
    let vp = base * 3;
    const p = writer.pos;
    if (writer.alpha) {
      const c = writer.col;
      let vc = writer.c * 4;
      const a = entry.alpha;
      for (let k = 0; k < 4; k += 1) {
        const cc = corners[k];
        const m = ao ? ao[k] : 1;
        p[vp] = X + cc[0]; p[vp + 1] = Y + cc[1]; p[vp + 2] = Z + cc[2];
        vp += 3;
        c[vc] = r * m; c[vc + 1] = g * m; c[vc + 2] = b * m; c[vc + 3] = a;
        vc += 4;
      }
      writer.c = vc / 4;
    } else {
      const c = writer.col;
      let vc = writer.c * 3;
      for (let k = 0; k < 4; k += 1) {
        const cc = corners[k];
        const m = ao ? ao[k] : 1;
        p[vp] = X + cc[0]; p[vp + 1] = Y + cc[1]; p[vp + 2] = Z + cc[2];
        vp += 3;
        c[vc] = r * m; c[vc + 1] = g * m; c[vc + 2] = b * m;
        vc += 3;
      }
      writer.c = vc / 3;
    }
    if (writer.uv && entry.uvRects) {
      const rect = entry.uvRects[fi];
      const uvs = FACE_UVS[fi];
      let vu = base * 2;
      const du = rect[2] - rect[0];
      const dv = rect[3] - rect[1];
      for (let k = 0; k < 4; k += 1) {
        writer.uv[vu] = rect[0] + uvs[k][0] * du;
        writer.uv[vu + 1] = rect[1] + uvs[k][1] * dv;
        vu += 2;
      }
    }
    const ind = writer.ind;
    let ii = writer.i;
    ind[ii] = base; ind[ii + 1] = base + 1; ind[ii + 2] = base + 2;
    ind[ii + 3] = base; ind[ii + 4] = base + 2; ind[ii + 5] = base + 3;
    writer.i = ii + 6;
    writer.v = base + 4;
  };

  /* 模型面：角和 UV 都是模型烘焙好的，运行时只负责摆到方块坐标上 */
  const writeQuad = (writer, face, entry, x, y, z, ao) => {
    const corners = face.corners;
    const shade = face.shade;
    const tint = face.tint;
    const r = tint ? tint[0] * shade : shade;
    const g = tint ? tint[1] * shade : shade;
    const b = tint ? tint[2] * shade : shade;
    const base = writer.v;
    let vp = base * 3;
    const p = writer.pos;
    if (writer.alpha) {
      const c = writer.col;
      let vc = base * 4;
      const a = entry.alpha;
      for (let k = 0; k < 4; k += 1) {
        const cc = corners[k];
        const m = ao ? ao[k] : 1;
        p[vp] = x + writer.ox + cc[0];
        p[vp + 1] = y + writer.oy + cc[1];
        p[vp + 2] = z + writer.oz + cc[2];
        vp += 3;
        c[vc] = r * m; c[vc + 1] = g * m; c[vc + 2] = b * m; c[vc + 3] = a;
        vc += 4;
      }
    } else {
      const c = writer.col;
      let vc = base * 3;
      for (let k = 0; k < 4; k += 1) {
        const cc = corners[k];
        const m = ao ? ao[k] : 1;
        p[vp] = x + writer.ox + cc[0];
        p[vp + 1] = y + writer.oy + cc[1];
        p[vp + 2] = z + writer.oz + cc[2];
        vp += 3;
        c[vc] = r * m; c[vc + 1] = g * m; c[vc + 2] = b * m;
        vc += 3;
      }
    }
    if (writer.uv) {
      const src = face.uvs;
      let vu = base * 2;
      for (let k = 0; k < 8; k += 1) {
        writer.uv[vu] = src[k];
        vu += 1;
      }
    }
    const ind = writer.ind;
    let ii = writer.i;
    ind[ii] = base; ind[ii + 1] = base + 1; ind[ii + 2] = base + 2;
    ind[ii + 3] = base; ind[ii + 4] = base + 2; ind[ii + 5] = base + 3;
    writer.i = ii + 6;
    writer.v = base + 4;
  };

  const parse = async (input, options) => {
    const opts = options || {};
    const report = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
    const maxFaces = Number(opts.maxFaces) > 0 ? Number(opts.maxFaces) : 1600000;

    const meta = opts.meta && opts.meta.blocks ? opts.meta : null;
    const textured = !!(meta && meta.cols > 0 && meta.rows > 0);
    const atlasCols = textured ? meta.cols : 0;
    const atlasRows = textured ? meta.rows : 0;
    const tileSize = textured ? (meta.tile || 16) : 16;
    const atlasW = atlasCols * tileSize;
    const atlasH = atlasRows * tileSize;
    const capacity = atlasCols * atlasRows;
    const metaBlocks = textured ? meta.blocks : null;
    const textureCount = textured ? (Number(meta.textureCount) || 0) : 0;
    const fallbackTiles = [];
    const fallbackMap = new Map();
    const fallbackLimit = Math.max(0, Math.min(128, capacity - textureCount));
    let fallbackNext = textureCount;

    const fallbackFor = (hex) => {
      if (fallbackMap.has(hex)) return fallbackMap.get(hex);
      let tile;
      if (fallbackLimit > 0 && fallbackNext < (textureCount + fallbackLimit) && fallbackNext < capacity) {
        tile = fallbackNext;
        fallbackNext += 1;
      } else if (fallbackLimit > 0 && capacity > 0) {
        tile = (textureCount + (hashName(hex) % fallbackLimit)) % capacity;
      } else {
        tile = 0;
      }
      fallbackMap.set(hex, tile);
      fallbackTiles.push({ index: tile, hex });
      return tile;
    };

    const tileRect = (tile) => {
      if (!textured || canvasSafe(tile)) return [0, 0, 1, 1];
      const col = tile % atlasCols;
      const row = Math.floor(tile / atlasCols);
      const pad = 0.5;
      return [
        (col * tileSize + pad) / atlasW,
        (row * tileSize + pad) / atlasH,
        (col * tileSize + tileSize - pad) / atlasW,
        (row * tileSize + tileSize - pad) / atlasH,
      ];
    };

    const canvasSafe = (tile) => !Number.isInteger(tile) || tile < 0 || tile >= capacity;

    const models = textured && Array.isArray(meta.models) ? meta.models : [];
    const DIR_SHADE = [1.0, 0.5, 0.6, 0.6, 0.8, 0.8];
    const DIR_VEC = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    const rotCache = new Map();

    const rot = (degX, degY) => {
      const key = degX + ',' + degY;
      let value = rotCache.get(key);
      if (!value) {
        /* 方块状态的 x 旋转方向与模型元素旋转相反，这里统一取负 */
        const rx = -degX * Math.PI / 180;
        const ry = degY * Math.PI / 180;
        value = { cx: Math.cos(rx), sx: Math.sin(rx), cy: Math.cos(ry), sy: Math.sin(ry) };
        rotCache.set(key, value);
      }
      return value;
    };

    const rotatePoint = (pt, degX, degY) => {
      const r = rot(degX, degY);
      let x = pt[0] - 8;
      let y = pt[1] - 8;
      let z = pt[2] - 8;
      if (degX) {
        const ny = y * r.cx - z * r.sx;
        const nz = y * r.sx + z * r.cx;
        y = ny; z = nz;
      }
      if (degY) {
        const nx = x * r.cy - z * r.sy;
        const nz = x * r.sy + z * r.cy;
        x = nx; z = nz;
      }
      return [x + 8, y + 8, z + 8];
    };

    const rotateDir = (dir, degX, degY) => {
      const r = rot(degX, degY);
      let [x, y, z] = DIR_VEC[dir];
      if (degX) {
        const ny = y * r.cx - z * r.sx;
        const nz = y * r.sx + z * r.cx;
        y = ny; z = nz;
      }
      if (degY) {
        const nx = x * r.cy - z * r.sy;
        const nz = x * r.sy + z * r.cy;
        x = nx; z = nz;
      }
      x = Math.round(x); y = Math.round(y); z = Math.round(z);
      for (let i = 0; i < 6; i += 1) {
        if (DIR_VEC[i][0] === x && DIR_VEC[i][1] === y && DIR_VEC[i][2] === z) return i;
      }
      return dir;
    };

    const faceCorners = (box, dir) => {
      const x1 = box[0]; const y1 = box[1]; const z1 = box[2];
      const x2 = box[3]; const y2 = box[4]; const z2 = box[5];
      if (dir === 0) return [[x1, y2, z1], [x1, y2, z2], [x2, y2, z2], [x2, y2, z1]];
      if (dir === 1) return [[x1, y1, z1], [x2, y1, z1], [x2, y1, z2], [x1, y1, z2]];
      if (dir === 2) return [[x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [x2, y1, z2]];
      if (dir === 3) return [[x1, y1, z2], [x1, y2, z2], [x1, y2, z1], [x1, y1, z1]];
      if (dir === 4) return [[x2, y1, z2], [x2, y2, z2], [x1, y2, z2], [x1, y1, z2]];
      return [[x1, y1, z1], [x1, y2, z1], [x2, y2, z1], [x2, y1, z1]];
    };

    const rotateElement = (pt, box) => {
      if (box.length < 11) return pt;
      const angle = box[6] * Math.PI / 180;
      const axis = box[7];
      const ox = box[8];
      const oy = box[9];
      const oz = box[10];
      let x = pt[0] - ox;
      let y = pt[1] - oy;
      let z = pt[2] - oz;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      if (axis === 0) {
        const ny = y * cos - z * sin;
        const nz = y * sin + z * cos;
        y = ny; z = nz;
      } else if (axis === 2) {
        const nx = x * cos - y * sin;
        const ny = x * sin + y * cos;
        x = nx; y = ny;
      } else {
        const nx = x * cos - z * sin;
        const nz = x * sin + z * cos;
        x = nx; z = nz;
      }
      return [x + ox, y + oy, z + oz];
    };

    const mapFaceUv = (face, tile) => {
      const rect = tileRect(tile);
      const du = rect[2] - rect[0];
      const dv = rect[3] - rect[1];
      const out = new Float32Array(8);
      for (let k = 0; k < 4; k += 1) {
        out[k * 2] = rect[0] + (face[1 + k * 2] / 16) * du;
        out[k * 2 + 1] = rect[1] + (face[2 + k * 2] / 16) * dv;
      }
      return out;
    };

    const uvForUnit = (tile, uvs) => {
      const rect = tileRect(tile);
      const du = rect[2] - rect[0];
      const dv = rect[3] - rect[1];
      const out = new Float32Array(8);
      for (let k = 0; k < 4; k += 1) {
        out[k * 2] = rect[0] + uvs[k][0] * du;
        out[k * 2 + 1] = rect[1] + uvs[k][1] * dv;
      }
      return out;
    };

    const onBoundary = (corners, dir) => {
      for (let k = 0; k < 4; k += 1) {
        const c = corners[k];
        if (dir === 0 && c[1] < 0.999) return false;
        if (dir === 1 && c[1] > 0.001) return false;
        if (dir === 2 && c[0] < 0.999) return false;
        if (dir === 3 && c[0] > 0.001) return false;
        if (dir === 4 && c[2] < 0.999) return false;
        if (dir === 5 && c[2] > 0.001) return false;
      }
      return true;
    };

    const isFullBox = (box) =>
      box.length <= 6
      && Math.abs(box[0]) < 0.01 && Math.abs(box[1]) < 0.01 && Math.abs(box[2]) < 0.01
      && Math.abs(box[3] - 16) < 0.01 && Math.abs(box[4] - 16) < 0.01 && Math.abs(box[5] - 16) < 0.01;

    const matchesVariant = (conds, props) => {
      for (let i = 0; i < conds.length; i += 1) {
        const pair = conds[i];
        const value = String(props && props[pair[0]]);
        const allowed = String(pair[1]).split('|');
        if (!allowed.some((item) => item === value)) return false;
      }
      return true;
    };

    const matchWhen = (when, props) => {
      if (!when) return true;
      if (Array.isArray(when)) return when.some((item) => matchWhen(item, props));
      if (when.OR) return when.OR.some((item) => matchWhen(item, props));
      if (when.AND) return when.AND.every((item) => matchWhen(item, props));
      const source = props || {};
      const keys = Object.keys(when);
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        const want = when[key];
        const value = source[key] == null ? '' : String(source[key]);
        if (Array.isArray(want)) {
          if (!want.some((item) => String(item) === value)) return false;
        } else {
          const allowed = String(want).split('|');
          if (!allowed.some((item) => item === value)) return false;
        }
      }
      return true;
    };

    const resolvePlacements = (info, props) => {
      const out = [];
      if (!info) return out;
      if (Array.isArray(info.parts) && info.parts.length) {
        for (const part of info.parts) {
          if (matchWhen(part[0], props)) {
            out.push({ model: part[1], x: part[2] || 0, y: part[3] || 0 });
          }
        }
        if (!out.length) {
          const first = info.parts[0];
          out.push({ model: first[1], x: first[2] || 0, y: first[3] || 0 });
        }
      } else if (Array.isArray(info.variants) && info.variants.length) {
        let chosen = null;
        for (const variant of info.variants) {
          if (matchesVariant(variant[0], props)) {
            chosen = variant;
            break;
          }
        }
        if (!chosen) chosen = info.variants[0];
        out.push({ model: chosen[1], x: chosen[2] || 0, y: chosen[3] || 0 });
      } else if (typeof info.model === 'number') {
        out.push({ model: info.model, x: 0, y: 0 });
      }
      return out;
    };

    const addFallbackCube = (list, entry, degX, degY) => {
      const tile = fallbackFor(entry.hex);
      for (let fi = 0; fi < 6; fi += 1) {
        const wd = rotateDir(fi, degX, degY);
        const corners = faceCorners([0, 0, 0, 16, 16, 16], fi).map((pt) => {
          const q = rotatePoint(pt, degX, degY);
          return [q[0] / 16, q[1] / 16, q[2] / 16];
        });
        list.push({
          corners,
          uvs: uvForUnit(tile, FACE_UVS[fi]),
          shade: DIR_SHADE[wd],
          tint: null,
          dir: wd,
          boundary: true,
        });
      }
    };

    const waterFacesFor = (tile, height, tint) => {
      const box = [0, 0, 0, 16, height * 16, 16];
      const list = [];
      for (let fi = 0; fi < 6; fi += 1) {
        const corners = faceCorners(box, fi).map((pt) => [pt[0] / 16, pt[1] / 16, pt[2] / 16]);
        list.push({
          corners,
          uvs: uvForUnit(tile, FACE_UVS[fi]),
          shade: DIR_SHADE[fi],
          tint,
          dir: fi,
          boundary: onBoundary(corners, fi),
          height,
        });
      }
      return list;
    };

    const prepareTextured = (entry) => {
      const resolvedId = BLOCK_ALIAS[entry.id] || entry.id;
      const info = metaBlocks[resolvedId];
      entry.name = (info && info.name) || '未知方块';
      if (entry.id === 'item_frame' || entry.id === 'glow_item_frame' || entry.id === 'barrier') {
        entry.hidden = true;
        entry.full = false;
        entry.faces = [];
        entry.faceCount = 0;
        entry.iconTile = info && !canvasSafe(info.icon) ? info.icon : fallbackFor(entry.hex);
        entry.iconTint = null;
        entry.double = false;
        entry.occludes = false;
        return;
      }
      const tints = tintFacesFor(resolvedId);
      entry.faceTint = tints ? tints.map((hex) => (hex ? hexToLinear(hex) : null)) : null;
      const tintHex = tintColorFor(resolvedId);
      entry.tintHex = tintHex;
      entry.tintLinear = tintHex ? hexToLinear(tintHex) : [1, 1, 1];
      entry.iconTint = tintHex || (tints && tints[0] ? tints[0] : null);
      entry.iconTile = info && !canvasSafe(info.icon) ? info.icon : fallbackFor(entry.hex);
      entry.double = !!(info && info.double);
      entry.occludes = entry.kind === 1 && !(info && info.noOcclude);

      const fluidId = entry.id;
      if (fluidId === 'water' || fluidId === 'flowing_water'
          || fluidId === 'lava' || fluidId === 'flowing_lava'
          || fluidId === 'bubble_column') {
        const props = entry.props || {};
        const level = Math.max(0, Math.min(15, Math.trunc(Number(props.level) || 0)));
        let height = 0.888;
        if (fluidId === 'bubble_column') height = 1;
        else if (level > 0 && level < 8) height = (8 - level) / 9;
        else if (level >= 8) height = 1;
        const tile = entry.iconTile;
        const box = [0, 0, 0, 16, height * 16, 16];
        const list = [];
        for (let fi = 0; fi < 6; fi += 1) {
          const corners = faceCorners(box, fi).map((pt) => [pt[0] / 16, pt[1] / 16, pt[2] / 16]);
          list.push({
            corners,
            uvs: uvForUnit(tile, FACE_UVS[fi]),
            shade: DIR_SHADE[fi],
            tint: entry.faceTint ? entry.faceTint[fi] : null,
            dir: fi,
            boundary: onBoundary(corners, fi),
          });
        }
        entry.fluid = true;
        entry.fluidFamily = (fluidId === 'lava' || fluidId === 'flowing_lava') ? 'lava' : 'water';
        entry.height = height;
        entry.full = false;
        entry.faces = list;
        entry.faceCount = list.length;
        return;
      }

      if (entry.id === 'redstone_wire') {
        const power = Math.max(0, Math.min(15, Math.trunc(Number(entry.props && entry.props.power) || 0)));
        const k = power / 15;
        const col = [
          Math.round(96 + 150 * k),
          Math.round(10 + 36 * k),
          Math.round(10 + 36 * k),
        ];
        const line = [LINEAR[col[0]], LINEAR[col[1]], LINEAR[col[2]]];
        entry.faceTint = [line, line, line, line, line, line];
        entry.tintLinear = line;
        entry.iconTint = rgbToHex(col);
        entry.iconTile = fallbackFor(entry.hex);
      }

      const waterlogged = !!(entry.props && String(entry.props.waterlogged).toLowerCase() === 'true');
      const appendWater = () => {
        if (!waterlogged || entry.waterFaces) return;
        const waterInfo = metaBlocks.water;
        const tile = waterInfo && !canvasSafe(waterInfo.icon) ? waterInfo.icon : fallbackFor('#3f76a6');
        const height = 0.888;
        entry.waterFaces = waterFacesFor(tile, height, hexToLinear(TINT_WATER));
        entry.waterHeight = height;
      };

      const placements = resolvePlacements(info, entry.props);
      if (placements.some((place) => place.model === -2)) {
        entry.hidden = true;
        entry.full = false;
        entry.faces = [];
        entry.faceCount = 0;
        return;
      }

      if (placements.length === 1) {
        const place = placements[0];
        const model = place.model >= 0 && models[place.model] ? models[place.model] : null;
        if (model && Array.isArray(model.b) && model.b.length) {
          let fullIndex = -1;
          let fullCount = 0;
          let hasOther = false;
          for (let bi = 0; bi < model.b.length; bi += 1) {
            if (isFullBox(model.b[bi])) {
              fullCount += 1;
              if (fullIndex < 0) fullIndex = bi;
            } else {
              hasOther = true;
            }
          }
          if (fullCount === 1 && !hasOther) {
            const box = model.b[fullIndex];
            const faceSet = model.f[fullIndex] || [];
            const byDir = new Array(6).fill(null);
            let complete = true;
            for (let fi = 0; fi < 6; fi += 1) {
              const face = faceSet[fi];
              if (!face) {
                complete = false;
                continue;
              }
              const wd = rotateDir(fi, place.x, place.y);
              const tile = canvasSafe(face[0]) ? fallbackFor(entry.hex) : face[0];
              const corners = faceCorners(box, fi).map((pt) => {
                const e = rotateElement(pt, box);
                const q = rotatePoint(e, place.x, place.y);
                return [q[0] / 16, q[1] / 16, q[2] / 16];
              });
              if (!byDir[wd]) {
                byDir[wd] = {
                  corners,
                  uvs: mapFaceUv(face, tile),
                  shade: DIR_SHADE[wd],
                  tint: face[9] === 1
                    ? entry.tintLinear
                    : (face[9] === undefined && entry.faceTint ? entry.faceTint[fi] : null),
                  dir: wd,
                  boundary: true,
                };
              }
            }
            if (complete && byDir.every(Boolean)) {
              entry.full = true;
              entry.fullFaces = byDir;
              entry.faceCount = 6;
              appendWater();
              return;
            }
          }
        }
      }

      const list = [];
      for (const place of placements) {
        const model = place.model >= 0 && models[place.model] ? models[place.model] : null;
        if (!model || !Array.isArray(model.b) || !model.b.length) {
          addFallbackCube(list, entry, place.x, place.y);
          continue;
        }
        for (let bi = 0; bi < model.b.length; bi += 1) {
          const box = model.b[bi];
          const faceSet = model.f[bi] || [];
          for (let fi = 0; fi < 6; fi += 1) {
            const face = faceSet[fi];
            if (!face) continue;
            const wd = rotateDir(fi, place.x, place.y);
            const tile = canvasSafe(face[0]) ? fallbackFor(entry.hex) : face[0];
            const corners = faceCorners(box, fi).map((pt) => {
              const e = rotateElement(pt, box);
              const q = rotatePoint(e, place.x, place.y);
              return [q[0] / 16, q[1] / 16, q[2] / 16];
            });
            const tinted = face[9] === 1;
            const boundary = onBoundary(corners, wd);
            if (tinted && model.b.length > 1) {
              const n = DIR_NORMAL[wd];
              for (const pt of corners) {
                pt[0] += n[0] * 0.0015;
                pt[1] += n[1] * 0.0015;
                pt[2] += n[2] * 0.0015;
              }
            }
            list.push({
              corners,
              uvs: mapFaceUv(face, tile),
              shade: DIR_SHADE[wd],
              tint: tinted
                ? entry.tintLinear
                : (face[9] === undefined && entry.faceTint ? entry.faceTint[fi] : null),
              dir: wd,
              boundary,
            });
          }
        }
      }
      if (!list.length) addFallbackCube(list, entry, 0, 0);
      entry.full = false;
      entry.faces = list;
      entry.faceCount = list.length;
      appendWater();
    };

    const bytes = await inflate(input);
    report('parse', 0);
    const nbt = parseNBT(bytes);
    const regionNode = nbt && nbt.Regions;
    if (!regionNode || typeof regionNode !== 'object') {
      throw fail('bad-format', '这不是一个有效的 .litematic 投影文件。');
    }

    const regions = [];
    const framesOut = [];

    /* 容器内容物：箱子、潜影盒、漏斗、熔炉等方块实体里的 Items */
    const containerMap = new Map();
    const containers = [];
    let containerWithItems = 0;
    let containerItemTotal = 0;
    const CONTAINER_TILES = new Set([
      'chest', 'trapped_chest', 'barrel', 'hopper', 'dispenser', 'dropper',
      'furnace', 'blast_furnace', 'smoker', 'brewing_stand',
      'campfire', 'soul_campfire', 'chiseled_bookshelf', 'crafter',
      'jukebox', 'lectern', 'shulker_box',
    ]);

    const readContainerStack = (stack, depth, slotOverride) => {
      if (!stack || typeof stack !== 'object' || depth > 4) return null;
      const rawId = stack.id != null ? stack.id : stack.Id;
      const id = typeof rawId === 'string' ? rawId.replace(/^minecraft:/, '') : '';
      const rawCount = stack.Count != null ? stack.Count : (stack.count != null ? stack.count : 1);
      const count = Math.max(0, Math.trunc(Number(rawCount) || 0));
      if (!id || id === 'air' || count <= 0) return null;
      const rawSlot = slotOverride != null ? slotOverride
        : (stack.Slot != null ? stack.Slot : (stack.slot != null ? stack.slot : -1));
      const slot = Number.isFinite(Number(rawSlot)) ? Math.trunc(Number(rawSlot)) : -1;

      const nested = [];
      const tag = stack.tag || stack.Tag;
      const blockEntity = tag && tag.BlockEntityTag;
      if (blockEntity && Array.isArray(blockEntity.Items)) {
        readContainerStacks(blockEntity.Items, depth + 1, nested);
      }
      const components = stack.components;
      if (components && typeof components === 'object') {
        for (const key of ['minecraft:container', 'minecraft:bundle_contents']) {
          const list = components[key];
          if (!Array.isArray(list)) continue;
          for (const cell of list) {
            if (!cell || typeof cell !== 'object') continue;
            const inner = cell.item || cell.Item || cell;
            const innerSlot = cell.item || cell.Item ? cell.slot : null;
            const parsed = readContainerStack(inner, depth + 1, innerSlot);
            if (parsed) nested.push(parsed);
          }
        }
      }
      return { id, count, slot, nested };
    };

    const readContainerStacks = (list, depth, out) => {
      if (!Array.isArray(list) || depth > 4) return out;
      for (const stack of list) {
        const parsed = readContainerStack(stack, depth, null);
        if (parsed) out.push(parsed);
      }
      return out;
    };

    const addContainerTotals = (entries) => {
      for (const entry of entries) {
        containerMap.set(entry.id, (containerMap.get(entry.id) || 0) + entry.count);
        containerItemTotal += entry.count;
        addContainerTotals(entry.nested);
      }
    };
    let totalVolume = 0;
    let blocks = 0;
    const keys = Object.keys(regionNode);

    for (let ki = 0; ki < keys.length; ki += 1) {
      const key = keys[ki];
      const raw = regionNode[key];
      if (!raw || typeof raw !== 'object') continue;
      const pos = raw.Position || {};
      const size = raw.Size || {};
      const sx = Math.trunc(Number(size.x) || 0);
      const sy = Math.trunc(Number(size.y) || 0);
      const sz = Math.trunc(Number(size.z) || 0);
      const w = Math.abs(sx);
      const h = Math.abs(sy);
      const l = Math.abs(sz);
      if (!w || !h || !l) continue;
      const volume = w * h * l;
      if (!Number.isSafeInteger(volume) || volume <= 0) {
        throw fail('bad-format', '投影里有尺寸异常的区域。');
      }
      totalVolume += volume;
      if (totalVolume > MAX_VOLUME) {
        throw fail('too-large', '这个投影太大了，网页里最多预览约 1600 万个方块体积。');
      }
      const paletteRaw = raw.BlockStatePalette;
      const states = raw.BlockStates;
      if (!Array.isArray(paletteRaw) || !states || !states.__bzLongs) continue;

      let bits = 2;
      while (Math.pow(2, bits) < Math.max(2, paletteRaw.length)) bits += 1;
      const expected = Math.ceil(volume * bits / 64);
      if (states.__bzLongs.length / 2 < expected) {
        throw fail('bad-format', '投影里的方块数据不完整。');
      }

      const remap = paletteRaw.length <= 65535 ? new Uint16Array(paletteRaw.length) : new Uint32Array(paletteRaw.length);
      const entries = [];
      const counts = [];
      for (let i = 0; i < paletteRaw.length; i += 1) {
        const rawEntry = paletteRaw[i] || {};
        const entry = makePaletteEntry(rawEntry.Name);
        if (entry.kind === 0) {
          remap[i] = 0;
        } else {
          entry.props = rawEntry.Properties || null;
          if (textured) prepareTextured(entry);
          entries.push(entry);
          counts.push(0);
          remap[i] = entries.length;
        }
      }
      if (!entries.length) continue;

      const wide = entries.length > 65535;
      const idx = wide ? new Uint32Array(volume) : new Uint16Array(volume);
      const types = new Uint8Array(entries.length);
      for (let i = 0; i < entries.length; i += 1) types[i] = entries[i].kind;

      const words = states.__bzLongs;
      const mask = bits >= 32 ? 0xFFFFFFFF : ((1 << bits) - 1);
      const wordCount = words.length;
      const read = (index) => {
        const bit = index * bits;
        const wi = bit >>> 5;
        const off = bit & 31;
        let value = wi < wordCount ? (words[wi] >>> off) : 0;
        if (off + bits > 32 && wi + 1 < wordCount) value |= words[wi + 1] << (32 - off);
        return value & mask;
      };

      let regionBlocks = 0;
      for (let i = 0; i < volume; i += 1) {
        const rawIndex = read(i);
        if (rawIndex >= remap.length) {
          throw fail('bad-format', '投影里的方块索引超出了调色板范围。');
        }
        const code = remap[rawIndex];
        idx[i] = code;
        if (code) {
          counts[code - 1] += 1;
          regionBlocks += 1;
        }
        if ((i & 0xFFFF) === 0) report('decode', (ki + i / volume) / keys.length);
      }
      blocks += regionBlocks;

      const minX = Math.trunc(Number(pos.x) || 0) + Math.min(0, sx + 1);
      const minY = Math.trunc(Number(pos.y) || 0) + Math.min(0, sy + 1);
      const minZ = Math.trunc(Number(pos.z) || 0) + Math.min(0, sz + 1);

      if (Array.isArray(raw.TileEntities)) {
        for (const tile of raw.TileEntities) {
          if (!tile || typeof tile !== 'object') continue;
          const tileId = String(tile.id || tile.Id || '').replace(/^minecraft:/, '');
          const tx = tile.x != null ? Number(tile.x) : (Array.isArray(tile.Pos) ? Number(tile.Pos[0]) : 0);
          const ty = tile.y != null ? Number(tile.y) : (Array.isArray(tile.Pos) ? Number(tile.Pos[1]) : 0);
          const tz = tile.z != null ? Number(tile.z) : (Array.isArray(tile.Pos) ? Number(tile.Pos[2]) : 0);
          // 正常 litematic 里方块实体的坐标是区域内的 0..size-1；
          // 少数第三方工具会直接写图纸绝对坐标，这种情况直接用它。
          const localTile = tx >= 0 && tx < w && ty >= 0 && ty < h && tz >= 0 && tz < l;
          const baseX = localTile ? minX : 0;
          const baseY = localTile ? minY : 0;
          const baseZ = localTile ? minZ : 0;

          if (Array.isArray(tile.Items) || CONTAINER_TILES.has(tileId)) {
            const contents = [];
            if (Array.isArray(tile.Items)) readContainerStacks(tile.Items, 0, contents);
            if (contents.length) containerWithItems += 1;
            addContainerTotals(contents);
            containers.push({
              id: tileId || 'container',
              x: baseX + tx,
              y: baseY + ty,
              z: baseZ + tz,
              items: contents,
            });
          }

          if (!textured) continue;
          if (tileId !== 'item_frame' && tileId !== 'glow_item_frame') continue;
          const item = tile.Item || tile.item;
          framesOut.push({
            x: baseX + tx + 0.5,
            y: baseY + ty + 0.5,
            z: baseZ + tz + 0.5,
            facing: Number(tile.Facing != null ? tile.Facing : (tile.facing != null ? tile.facing : 2)) || 0,
            rotation: Number(tile.ItemRotation != null ? tile.ItemRotation
              : (tile.Rotation != null ? tile.Rotation : (tile.rotation != null ? tile.rotation : 0))) || 0,
            glow: tileId === 'glow_item_frame',
            blockFrame: true,
            item: item && typeof item.id === 'string' ? item.id.replace(/^minecraft:/, '') : '',
          });
        }
      }

      if (textured && Array.isArray(raw.Entities)) {
        for (const entity of raw.Entities) {
          if (!entity || typeof entity !== 'object') continue;
          const entityId = String(entity.id || '').replace(/^minecraft:/, '');
          if (entityId !== 'item_frame' && entityId !== 'glow_item_frame') continue;
          const coords = entity.Pos;
          if (!Array.isArray(coords) || coords.length < 3) continue;
          const item = entity.Item;
          framesOut.push({
            x: Math.trunc(Number(pos.x) || 0) + (Number(coords[0]) || 0),
            y: Math.trunc(Number(pos.y) || 0) + (Number(coords[1]) || 0),
            z: Math.trunc(Number(pos.z) || 0) + (Number(coords[2]) || 0),
            facing: Number(entity.Facing) || 0,
            rotation: Number(entity.Rotation) || 0,
            glow: entityId === 'glow_item_frame',
            blockFrame: false,
            item: item && typeof item.id === 'string'
              ? item.id.replace(/^minecraft:/, '')
              : '',
          });
        }
      }

      regions.push({
        name: key, w, h, l, idx, entries, types, counts,
        minX, minY, minZ,
        maxX: minX + w - 1, maxY: minY + h - 1, maxZ: minZ + l - 1,
      });
      report('decode', (ki + 1) / keys.length);
    }

    if (!regions.length) throw fail('empty', '这个投影里没有可显示的方块。');

    let minX = Infinity; let minY = Infinity; let minZ = Infinity;
    let maxX = -Infinity; let maxY = -Infinity; let maxZ = -Infinity;
    for (const r of regions) {
      if (r.minX < minX) minX = r.minX;
      if (r.minY < minY) minY = r.minY;
      if (r.minZ < minZ) minZ = r.minZ;
      if (r.maxX > maxX) maxX = r.maxX;
      if (r.maxY > maxY) maxY = r.maxY;
      if (r.maxZ > maxZ) maxZ = r.maxZ;
    }
    const sizeX = maxX - minX + 1;
    const sizeY = maxY - minY + 1;
    const sizeZ = maxZ - minZ + 1;
    const cx = minX + sizeX / 2;
    const cy = minY + sizeY / 2;
    const cz = minZ + sizeZ / 2;

    /* 先数可见面，避免为看不见的内部方块分配内存 */
    let opaqueFaces = 0;
    let transparentFaces = 0;
    let doubleFaces = 0;
    let capOpaqueFaces = 0;
    let capTransparentFaces = 0;
    for (let ri = 0; ri < regions.length; ri += 1) {
      const r = regions[ri];
      const { w, h, l, idx, types, entries } = r;
      const layer = w * l;
      const visible = (code, type, nb) => {
        if (nb === 0) return true;
        const nt = types[nb - 1];
        if (nt === 1) return false;
        return !(type === 2 && nb === code);
      };
      const fullVisible = (entry, code, nb) => {
        if (nb === 0) return true;
        if (nb === code) return false;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        return other.kind !== 1;
      };
      const partialVisible = (entry, code, face, at, x, y, z) => {
        let nb = 0;
        if (face.dir === 0) { if (y < h - 1) nb = idx[at + layer]; }
        else if (face.dir === 1) { if (y > 0) nb = idx[at - layer]; }
        else if (face.dir === 2) { if (x < w - 1) nb = idx[at + 1]; }
        else if (face.dir === 3) { if (x > 0) nb = idx[at - 1]; }
        else if (face.dir === 4) { if (z < l - 1) nb = idx[at + w]; }
        else if (z > 0) nb = idx[at - w];
        if (entry.fluid && nb !== 0) {
          const other = entries[nb - 1];
          const same = other.fluid && other.fluidFamily === entry.fluidFamily;
          const h2 = same ? other.height
            : (entry.fluidFamily === 'water' && other.waterHeight ? other.waterHeight : 0);
          if (h2 > 0) {
            if (face.dir === 1) return false;
            if (h2 + 1e-6 >= entry.height) return false;
          }
        }
        if (!face.boundary) return true;
        if (nb === 0) return true;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        if (other.kind === 1) return false;
        return !(entry.kind === 2 && nb === code);
      };
      const waterVisible = (face, at, x, y, z) => {
        let nb = 0;
        if (face.dir === 0) { if (y < h - 1) nb = idx[at + layer]; }
        else if (face.dir === 1) { if (y > 0) nb = idx[at - layer]; }
        else if (face.dir === 2) { if (x < w - 1) nb = idx[at + 1]; }
        else if (face.dir === 3) { if (x > 0) nb = idx[at - 1]; }
        else if (face.dir === 4) { if (z < l - 1) nb = idx[at + w]; }
        else if (z > 0) nb = idx[at - w];
        if (nb !== 0) {
          const other = entries[nb - 1];
          const same = other.fluid && other.fluidFamily === 'water';
          const h2 = same ? other.height : (other.waterHeight || 0);
          if (h2 > 0) {
            if (face.dir === 1) return false;
            if (h2 + 1e-6 >= face.height) return false;
          }
        }
        if (!face.boundary) return true;
        if (nb === 0) return true;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        return other.kind !== 1;
      };
      for (let y = 0; y < h; y += 1) {
        for (let z = 0; z < l; z += 1) {
          const row = (y * l + z) * w;
          for (let x = 0; x < w; x += 1) {
            const at = row + x;
            const code = idx[at];
            if (!code) continue;
            const type = types[code - 1];
            const entry = textured ? entries[code - 1] : null;
            let faces = 0;
            if (textured && entry.full) {
              const ff = entry.fullFaces;
              if (ff[0] && (y === h - 1 || fullVisible(entry, code, idx[at + layer]))) faces += 1;
              if (ff[1] && (y === 0 || fullVisible(entry, code, idx[at - layer]))) faces += 1;
              if (ff[2] && (x === w - 1 || fullVisible(entry, code, idx[at + 1]))) faces += 1;
              if (ff[3] && (x === 0 || fullVisible(entry, code, idx[at - 1]))) faces += 1;
              if (ff[4] && (z === l - 1 || fullVisible(entry, code, idx[at + w]))) faces += 1;
              if (ff[5] && (z === 0 || fullVisible(entry, code, idx[at - w]))) faces += 1;
              const topNb = y === h - 1 ? 0 : idx[at + layer];
              if (topNb !== 0 && !fullVisible(entry, code, topNb)) {
                if (type === 2) capTransparentFaces += 1;
                else capOpaqueFaces += 1;
              }
              const bottomNb = y === 0 ? 0 : idx[at - layer];
              if (bottomNb !== 0 && !fullVisible(entry, code, bottomNb)) {
                if (type === 2) capTransparentFaces += 1;
                else capOpaqueFaces += 1;
              }
            } else if (textured) {
              const list = entry.faces;
              for (let fi = 0; fi < list.length; fi += 1) {
                const face = list[fi];
                if (partialVisible(entry, code, face, at, x, y, z)) {
                  faces += 1;
                } else if (face.boundary && (face.dir === 0 || face.dir === 1)) {
                  if (type === 2) capTransparentFaces += 1;
                  else capOpaqueFaces += 1;
                }
              }
            } else {
              if (y === h - 1 || visible(code, type, idx[at + layer])) faces += 1;
              if (y === 0 || visible(code, type, idx[at - layer])) faces += 1;
              if (x === w - 1 || visible(code, type, idx[at + 1])) faces += 1;
              if (x === 0 || visible(code, type, idx[at - 1])) faces += 1;
              if (z === l - 1 || visible(code, type, idx[at + w])) faces += 1;
              if (z === 0 || visible(code, type, idx[at - w])) faces += 1;
            }
            if (type === 2) transparentFaces += faces;
            else if (entry && entry.double) doubleFaces += faces;
            else opaqueFaces += faces;
            if (textured && entry.waterFaces) {
              const wf = entry.waterFaces;
              for (let wi = 0; wi < wf.length; wi += 1) {
                if (waterVisible(wf[wi], at, x, y, z)) transparentFaces += 1;
              }
            }
          }
        }
      }
      if (opaqueFaces + transparentFaces + doubleFaces > maxFaces) {
        throw fail('too-many-faces', '这个投影的细节太多，可见面超过了 ' + maxFaces.toLocaleString('en-US') + ' 个。');
      }
      report('mesh', (ri + 1) / regions.length * 0.15);
    }

    const capsEnabled = textured && (capOpaqueFaces + capTransparentFaces) <= CAP_LIMIT;
    if (!capsEnabled) {
      capOpaqueFaces = 0;
      capTransparentFaces = 0;
    }

    const opaque = {
      positions: new Float32Array(opaqueFaces * 12),
      colors: new Float32Array(opaqueFaces * 12),
      indices: new Uint32Array(opaqueFaces * 6),
    };
    const transparent = {
      positions: new Float32Array(transparentFaces * 12),
      colors: new Float32Array(transparentFaces * 16),
      indices: new Uint32Array(transparentFaces * 6),
    };
    const doubleSided = {
      positions: new Float32Array(doubleFaces * 12),
      colors: new Float32Array(doubleFaces * 12),
      indices: new Uint32Array(doubleFaces * 6),
    };
    const caps = {
      positions: new Float32Array(capOpaqueFaces * 12),
      colors: new Float32Array(capOpaqueFaces * 12),
      indices: new Uint32Array(capOpaqueFaces * 6),
    };
    const capsTransparent = {
      positions: new Float32Array(capTransparentFaces * 12),
      colors: new Float32Array(capTransparentFaces * 16),
      indices: new Uint32Array(capTransparentFaces * 6),
    };
    if (textured) {
      opaque.uvs = new Float32Array(opaqueFaces * 8);
      transparent.uvs = new Float32Array(transparentFaces * 8);
      doubleSided.uvs = new Float32Array(doubleFaces * 8);
      caps.uvs = new Float32Array(capOpaqueFaces * 8);
      capsTransparent.uvs = new Float32Array(capTransparentFaces * 8);
    }
    const opaqueWriter = {
      pos: opaque.positions, col: opaque.colors, ind: opaque.indices,
      uv: textured ? opaque.uvs : null, textured,
      v: 0, i: 0, c: 0, ox: 0, oy: 0, oz: 0, alpha: false,
    };
    const transparentWriter = {
      pos: transparent.positions, col: transparent.colors, ind: transparent.indices,
      uv: textured ? transparent.uvs : null, textured,
      v: 0, i: 0, c: 0, ox: 0, oy: 0, oz: 0, alpha: true,
    };
    const doubleWriter = {
      pos: doubleSided.positions, col: doubleSided.colors, ind: doubleSided.indices,
      uv: textured ? doubleSided.uvs : null, textured,
      v: 0, i: 0, c: 0, ox: 0, oy: 0, oz: 0, alpha: false,
    };
    const capWriter = {
      pos: caps.positions, col: caps.colors, ind: caps.indices,
      uv: textured ? caps.uvs : null, textured,
      v: 0, i: 0, c: 0, ox: 0, oy: 0, oz: 0, alpha: false,
    };
    const capTransparentWriter = {
      pos: capsTransparent.positions, col: capsTransparent.colors, ind: capsTransparent.indices,
      uv: textured ? capsTransparent.uvs : null, textured,
      v: 0, i: 0, c: 0, ox: 0, oy: 0, oz: 0, alpha: true,
    };
    const waterEntry = { alpha: 0.55 };

    for (let ri = 0; ri < regions.length; ri += 1) {
      const r = regions[ri];
      const { w, h, l, idx, types, entries } = r;
      const layer = w * l;
      opaqueWriter.ox = transparentWriter.ox = doubleWriter.ox = capWriter.ox = capTransparentWriter.ox = r.minX - cx;
      opaqueWriter.oy = transparentWriter.oy = doubleWriter.oy = capWriter.oy = capTransparentWriter.oy = r.minY - cy;
      opaqueWriter.oz = transparentWriter.oz = doubleWriter.oz = capWriter.oz = capTransparentWriter.oz = r.minZ - cz;

      /* 环境光遮蔽：面角上相邻的不透明方块越多，顶点越暗，和原版平滑光照一个道理 */
      const AO_LEVELS = [0.5, 0.68, 0.84, 1];
      const aoScratch = [1, 1, 1, 1];
      const occludesAt = (ax, ay, az) => {
        if (ax < 0 || ay < 0 || az < 0 || ax >= w || ay >= h || az >= l) return 0;
        const c = idx[(ay * l + az) * w + ax];
        if (!c) return 0;
        const other = entries[c - 1];
        return other.kind === 1 && other.occludes !== false ? 1 : 0;
      };
      const faceAO = (dir, x, y, z) => {
        const corners = FACES[dir].corners;
        for (let k = 0; k < 4; k += 1) {
          const c = corners[k];
          let a;
          let b;
          let d;
          if (dir === 0 || dir === 1) {
            const dy = dir === 0 ? 1 : -1;
            const sx = c[0] ? 1 : -1;
            const sz = c[2] ? 1 : -1;
            a = occludesAt(x + sx, y + dy, z);
            b = occludesAt(x, y + dy, z + sz);
            d = occludesAt(x + sx, y + dy, z + sz);
          } else if (dir === 2 || dir === 3) {
            const dx = dir === 2 ? 1 : -1;
            const sy = c[1] ? 1 : -1;
            const sz = c[2] ? 1 : -1;
            a = occludesAt(x + dx, y + sy, z);
            b = occludesAt(x + dx, y, z + sz);
            d = occludesAt(x + dx, y + sy, z + sz);
          } else {
            const dz = dir === 4 ? 1 : -1;
            const sx = c[0] ? 1 : -1;
            const sy = c[1] ? 1 : -1;
            a = occludesAt(x + sx, y, z + dz);
            b = occludesAt(x, y + sy, z + dz);
            d = occludesAt(x + sx, y + sy, z + dz);
          }
          const level = (a && b) ? 0 : 3 - (a + b + d);
          aoScratch[k] = AO_LEVELS[level];
        }
        return aoScratch;
      };

      const visible = (code, type, nb) => {
        if (nb === 0) return true;
        const nt = types[nb - 1];
        if (nt === 1) return false;
        return !(type === 2 && nb === code);
      };
      const fullVisible = (entry, code, nb) => {
        if (nb === 0) return true;
        if (nb === code) return false;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        return other.kind !== 1;
      };
      const partialVisible = (entry, code, face, at, x, y, z) => {
        let nb = 0;
        if (face.dir === 0) { if (y < h - 1) nb = idx[at + layer]; }
        else if (face.dir === 1) { if (y > 0) nb = idx[at - layer]; }
        else if (face.dir === 2) { if (x < w - 1) nb = idx[at + 1]; }
        else if (face.dir === 3) { if (x > 0) nb = idx[at - 1]; }
        else if (face.dir === 4) { if (z < l - 1) nb = idx[at + w]; }
        else if (z > 0) nb = idx[at - w];
        if (entry.fluid && nb !== 0) {
          const other = entries[nb - 1];
          const same = other.fluid && other.fluidFamily === entry.fluidFamily;
          const h2 = same ? other.height
            : (entry.fluidFamily === 'water' && other.waterHeight ? other.waterHeight : 0);
          if (h2 > 0) {
            if (face.dir === 1) return false;
            if (h2 + 1e-6 >= entry.height) return false;
          }
        }
        if (!face.boundary) return true;
        if (nb === 0) return true;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        if (other.kind === 1) return false;
        return !(entry.kind === 2 && nb === code);
      };
      const waterVisible = (face, at, x, y, z) => {
        let nb = 0;
        if (face.dir === 0) { if (y < h - 1) nb = idx[at + layer]; }
        else if (face.dir === 1) { if (y > 0) nb = idx[at - layer]; }
        else if (face.dir === 2) { if (x < w - 1) nb = idx[at + 1]; }
        else if (face.dir === 3) { if (x > 0) nb = idx[at - 1]; }
        else if (face.dir === 4) { if (z < l - 1) nb = idx[at + w]; }
        else if (z > 0) nb = idx[at - w];
        if (nb !== 0) {
          const other = entries[nb - 1];
          const same = other.fluid && other.fluidFamily === 'water';
          const h2 = same ? other.height : (other.waterHeight || 0);
          if (h2 > 0) {
            if (face.dir === 1) return false;
            if (h2 + 1e-6 >= face.height) return false;
          }
        }
        if (!face.boundary) return true;
        if (nb === 0) return true;
        const other = entries[nb - 1];
        if (!other.full) return true;
        if (other.occludes === false) return true;
        return other.kind !== 1;
      };
      for (let y = 0; y < h; y += 1) {
        for (let z = 0; z < l; z += 1) {
          const row = (y * l + z) * w;
          for (let x = 0; x < w; x += 1) {
            const at = row + x;
            const code = idx[at];
            if (!code) continue;
            const type = types[code - 1];
            const entry = entries[code - 1];
            const target = type === 2
              ? transparentWriter
              : (textured && entry.double ? doubleWriter : opaqueWriter);
            if (textured && entry.full) {
              const ff = entry.fullFaces;
              if (ff[0] && (y === h - 1 || fullVisible(entry, code, idx[at + layer]))) writeQuad(target, ff[0], entry, x, y, z, faceAO(0, x, y, z));
              if (ff[1] && (y === 0 || fullVisible(entry, code, idx[at - layer]))) writeQuad(target, ff[1], entry, x, y, z, faceAO(1, x, y, z));
              if (ff[2] && (x === w - 1 || fullVisible(entry, code, idx[at + 1]))) writeQuad(target, ff[2], entry, x, y, z, faceAO(2, x, y, z));
              if (ff[3] && (x === 0 || fullVisible(entry, code, idx[at - 1]))) writeQuad(target, ff[3], entry, x, y, z, faceAO(3, x, y, z));
              if (ff[4] && (z === l - 1 || fullVisible(entry, code, idx[at + w]))) writeQuad(target, ff[4], entry, x, y, z, faceAO(4, x, y, z));
              if (ff[5] && (z === 0 || fullVisible(entry, code, idx[at - w]))) writeQuad(target, ff[5], entry, x, y, z, faceAO(5, x, y, z));
              if (capsEnabled) {
                const topNb = y === h - 1 ? 0 : idx[at + layer];
                if (topNb !== 0 && !fullVisible(entry, code, topNb)) {
                  writeQuad(type === 2 ? capTransparentWriter : capWriter, ff[0], entry, x, y, z);
                }
                const bottomNb = y === 0 ? 0 : idx[at - layer];
                if (bottomNb !== 0 && !fullVisible(entry, code, bottomNb)) {
                  writeQuad(type === 2 ? capTransparentWriter : capWriter, ff[1], entry, x, y, z);
                }
              }
            } else if (textured) {
              const list = entry.faces;
              for (let fi = 0; fi < list.length; fi += 1) {
                const face = list[fi];
                if (partialVisible(entry, code, face, at, x, y, z)) {
                  writeQuad(target, face, entry, x, y, z);
                } else if (capsEnabled && face.boundary && (face.dir === 0 || face.dir === 1)) {
                  writeQuad(type === 2 ? capTransparentWriter : capWriter, face, entry, x, y, z);
                }
              }
            } else {
              if (y === h - 1 || visible(code, type, idx[at + layer])) writeFace(target, x, y, z, entry, FACES[0], faceAO(0, x, y, z));
              if (y === 0 || visible(code, type, idx[at - layer])) writeFace(target, x, y, z, entry, FACES[1], faceAO(1, x, y, z));
              if (x === w - 1 || visible(code, type, idx[at + 1])) writeFace(target, x, y, z, entry, FACES[2], faceAO(2, x, y, z));
              if (x === 0 || visible(code, type, idx[at - 1])) writeFace(target, x, y, z, entry, FACES[3], faceAO(3, x, y, z));
              if (z === l - 1 || visible(code, type, idx[at + w])) writeFace(target, x, y, z, entry, FACES[4], faceAO(4, x, y, z));
              if (z === 0 || visible(code, type, idx[at - w])) writeFace(target, x, y, z, entry, FACES[5], faceAO(5, x, y, z));
            }
            if (textured && entry.waterFaces) {
              const wf = entry.waterFaces;
              for (let wi = 0; wi < wf.length; wi += 1) {
                if (waterVisible(wf[wi], at, x, y, z)) {
                  writeQuad(transparentWriter, wf[wi], waterEntry, x, y, z);
                }
              }
            }
          }
        }
      }
      report('mesh', 0.15 + (ri + 1) / regions.length * 0.85);
    }

    /* 完整材料统计：按方块名合并多个区域，不再只取前几名 */
    const topMap = new Map();
    for (const r of regions) {
      for (let i = 0; i < r.entries.length; i += 1) {
        const count = r.counts[i];
        if (!count) continue;
        const entry = r.entries[i];
        const rec = topMap.get(entry.id) || {
          id: entry.id,
          count: 0,
          hex: entry.hex,
          label: entry.label,
          name: entry.name,
          icon: entry.iconTile,
          tint: entry.iconTint,
        };
        rec.count += count;
        topMap.set(entry.id, rec);
      }
    }
    const materials = Array.from(topMap.values())
      .map((item) => ({
        id: item.id,
        name: item.name || item.label || '未知方块',
        count: item.count,
        icon: item.icon == null ? -1 : item.icon,
        tint: item.tint || null,
        hex: item.hex,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
    const topBlocks = materials.slice(0, 8);

    let framesGeo = null;
    if (textured && framesOut.length) {
      const positions = [];
      const colors = [];
      const uvs = [];
      const indices = [];
      let vertex = 0;
      const frameTiles = meta.frames || {};
      const itemTiles = meta.items || {};

      const pushRaw = (corners, uvPairs, color) => {
        for (let k = 0; k < 4; k += 1) {
          positions.push(corners[k][0], corners[k][1], corners[k][2]);
          uvs.push(uvPairs[k * 2], uvPairs[k * 2 + 1]);
          colors.push(color[0], color[1], color[2]);
        }
        indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
        vertex += 4;
      };

      const pushQuad = (center, right, upv, half, tile, offset) => {
        if (canvasSafe(tile)) return;
        const rect = tileRect(tile);
        const corners = [
          [center[0] - right[0] * half - upv[0] * half + offset[0],
            center[1] - right[1] * half - upv[1] * half + offset[1],
            center[2] - right[2] * half - upv[2] * half + offset[2]],
          [center[0] - right[0] * half + upv[0] * half + offset[0],
            center[1] - right[1] * half + upv[1] * half + offset[1],
            center[2] - right[2] * half + upv[2] * half + offset[2]],
          [center[0] + right[0] * half + upv[0] * half + offset[0],
            center[1] + right[1] * half + upv[1] * half + offset[1],
            center[2] + right[2] * half + upv[2] * half + offset[2]],
          [center[0] + right[0] * half - upv[0] * half + offset[0],
            center[1] + right[1] * half - upv[1] * half + offset[1],
            center[2] + right[2] * half - upv[2] * half + offset[2]],
        ];
        const unit = [[0, 1], [0, 0], [1, 0], [1, 1]];
        const uvs = [];
        for (let k = 0; k < 4; k += 1) {
          uvs.push(
            rect[0] + unit[k][0] * (rect[2] - rect[0]),
            rect[1] + unit[k][1] * (rect[3] - rect[1])
          );
        }
        pushRaw(corners, uvs, [1, 1, 1]);
      };

      const frameRotation = (facing) => {
        if (facing === 0) return [90, 0];
        if (facing === 1) return [270, 0];
        if (facing === 3) return [0, 180];
        if (facing === 4) return [0, 90];
        if (facing === 5) return [0, 270];
        return [0, 0];
      };

      const pushFrameModel = (frame, blockCenter) => {
        const id = frame.glow ? 'glow_item_frame' : 'item_frame';
        const info = metaBlocks[id];
        if (!info) return false;
        const placements = resolvePlacements(info, { map: 'false' });
        if (!placements.length) return false;
        const [fx, fy] = frameRotation(frame.facing);
        let drew = false;
        for (const place of placements) {
          const model = models[place.model];
          if (!model || !Array.isArray(model.b) || !model.b.length) continue;
          for (let bi = 0; bi < model.b.length; bi += 1) {
            const box = model.b[bi];
            const faceSet = model.f[bi] || [];
            for (let fi = 0; fi < 6; fi += 1) {
              const face = faceSet[fi];
              if (!face || canvasSafe(face[0])) continue;
              const corners = faceCorners(box, fi).map((pt) => {
                const e = rotateElement(pt, box);
                const q = rotatePoint(e, fx, fy);
                return [
                  blockCenter[0] + (q[0] - 8) / 16,
                  blockCenter[1] + (q[1] - 8) / 16,
                  blockCenter[2] + (q[2] - 8) / 16,
                ];
              });
              const shade = DIR_SHADE[fi];
              pushRaw(corners, mapFaceUv(face, face[0]), [shade, shade, shade]);
              drew = true;
            }
          }
        }
        return drew;
      };

      /* 展示框里的方块物品按 1/2 大小的立体模型渲染 */
      const pushBlockItem = (frame, center, normal, right, upv, itemId) => {
        const info = metaBlocks[itemId];
        if (!info) return false;
        const placements = resolvePlacements(info, {});
        if (!placements.length) return false;
        const tints = tintFacesFor(itemId);
        const angle = (frame.rotation % 8) * Math.PI / 4;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const ir = [
          right[0] * cos + upv[0] * sin,
          right[1] * cos + upv[1] * sin,
          right[2] * cos + upv[2] * sin,
        ];
        const iu = [
          -right[0] * sin + upv[0] * cos,
          -right[1] * sin + upv[1] * cos,
          -right[2] * sin + upv[2] * cos,
        ];
        const scale = 0.03125;
        const ox = center[0] + normal[0] * 0.25;
        const oy = center[1] + normal[1] * 0.25;
        const oz = center[2] + normal[2] * 0.25;
        let drew = false;
        for (const place of placements) {
          const model = models[place.model];
          if (!model || !Array.isArray(model.b) || !model.b.length) continue;
          for (let bi = 0; bi < model.b.length; bi += 1) {
            const box = model.b[bi];
            const faceSet = model.f[bi] || [];
            for (let fi = 0; fi < 6; fi += 1) {
              const face = faceSet[fi];
              if (!face || canvasSafe(face[0])) continue;
              const corners = faceCorners(box, fi).map((pt) => {
                const e = rotateElement(pt, box);
                const q = rotatePoint(e, place.x || 0, place.y || 0);
                const lx = (q[0] - 8) * scale;
                const ly = (q[1] - 8) * scale;
                const lz = (q[2] - 8) * scale;
                return [
                  ox + ir[0] * lx + iu[0] * ly - normal[0] * lz,
                  oy + ir[1] * lx + iu[1] * ly - normal[1] * lz,
                  oz + ir[2] * lx + iu[2] * ly - normal[2] * lz,
                ];
              });
              const tint = tints && tints[fi] ? hexToLinear(tints[fi]) : [1, 1, 1];
              const shade = DIR_SHADE[fi];
              pushRaw(
                corners,
                mapFaceUv(face, face[0]),
                [tint[0] * shade, tint[1] * shade, tint[2] * shade]
              );
              drew = true;
            }
          }
        }
        return drew;
      };

      for (const frame of framesOut) {
        let normal;
        let right;
        let upv;
        const facing = frame.facing;
        if (facing === 0) { normal = [0, -1, 0]; right = [1, 0, 0]; upv = [0, 0, 1]; }
        else if (facing === 1) { normal = [0, 1, 0]; right = [1, 0, 0]; upv = [0, 0, -1]; }
        else if (facing === 2) { normal = [0, 0, -1]; right = [1, 0, 0]; upv = [0, 1, 0]; }
        else if (facing === 3) { normal = [0, 0, 1]; right = [-1, 0, 0]; upv = [0, 1, 0]; }
        else if (facing === 4) { normal = [-1, 0, 0]; right = [0, 0, 1]; upv = [0, 1, 0]; }
        else { normal = [1, 0, 0]; right = [0, 0, -1]; upv = [0, 1, 0]; }

        const inset = frame.blockFrame ? 0.46875 : 0;
        const blockCenter = [frame.x - cx, frame.y - cy, frame.z - cz];
        const center = [
          blockCenter[0] - normal[0] * inset,
          blockCenter[1] - normal[1] * inset,
          blockCenter[2] - normal[2] * inset,
        ];
        if (!pushFrameModel(frame, blockCenter)) {
          const frameKey = frame.glow ? 'glow_item_frame' : 'item_frame';
          let frameTile = itemTiles[frameKey];
          if (canvasSafe(frameTile)) {
            frameTile = frame.glow ? frameTiles.glow_item_frame : frameTiles.item_frame;
          }
          if (canvasSafe(frameTile)) frameTile = fallbackFor('#8a6a45');
          pushQuad(
            center, right, upv, 0.375, frameTile,
            [normal[0] * 0.012, normal[1] * 0.012, normal[2] * 0.012]
          );
        }

        if (frame.item) {
          const flatOnly = /(_door|_trapdoor|_fence_gate|_bed|_banner|_sign|item_frame|glow_item_frame)$/.test(frame.item);
          const flat = !flatOnly && !isTranslucent(frame.item)
            && pushBlockItem(frame, center, normal, right, upv, frame.item);
          if (!flat) {
            let itemTile = itemTiles[frame.item];
            if (canvasSafe(itemTile)) {
              const info = metaBlocks[frame.item];
              itemTile = info && !canvasSafe(info.icon) ? info.icon : -1;
            }
            if (!canvasSafe(itemTile)) {
              const angle = (frame.rotation % 8) * Math.PI / 4;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              const ir = [
                right[0] * cos + upv[0] * sin,
                right[1] * cos + upv[1] * sin,
                right[2] * cos + upv[2] * sin,
              ];
              const iu = [
                -right[0] * sin + upv[0] * cos,
                -right[1] * sin + upv[1] * cos,
                -right[2] * sin + upv[2] * cos,
              ];
              pushQuad(
                center, ir, iu, 0.27, itemTile,
                [normal[0] * 0.016, normal[1] * 0.016, normal[2] * 0.016]
              );
            }
          }
        }
      }

      if (positions.length) {
        framesGeo = {
          positions: new Float32Array(positions),
          colors: new Float32Array(colors),
          uvs: new Float32Array(uvs),
          indices: new Uint32Array(indices),
        };
      }
    }

    const nbtMeta = nbt.Metadata || {};
    return {
      meta: {
        name: typeof nbtMeta.Name === 'string' ? nbtMeta.Name : '',
        author: typeof nbtMeta.Author === 'string' ? nbtMeta.Author : '',
        version: Number(nbt.Version) || 0,
        dataVersion: Number(nbt.MinecraftDataVersion) || 0,
      },
      size: [sizeX, sizeY, sizeZ],
      blocks,
      faces: opaqueFaces + transparentFaces + doubleFaces,
      opaqueFaces,
      transparentFaces,
      doubleFaces,
      regionCount: regions.length,
      paletteCount: materials.length,
      textured,
      fallbackTiles,
      materials,
      topBlocks,
      containers: containers.map((c) => ({
        id: c.id,
        coord: [c.x - minX, c.y - minY, c.z - minZ],
        pos: [c.x + 0.5 - cx, c.y + 0.5 - cy, c.z + 0.5 - cz],
        items: c.items,
      })).sort((a, b) => a.coord[1] - b.coord[1]
        || a.coord[2] - b.coord[2]
        || a.coord[0] - b.coord[0]),
      containerItems: Array.from(containerMap, ([id, count]) => ({ id, count }))
        .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
      containerCount: containerWithItems,
      containerItemTotal,
      opaque,
      transparent,
      doubleSided,
      caps,
      capsTransparent,
      capsEnabled,
      frames: framesGeo,
    };
  };

  root.LZProjectionCore = { parse, maxVolume: MAX_VOLUME };
})(typeof self !== 'undefined' ? self : globalThis);
