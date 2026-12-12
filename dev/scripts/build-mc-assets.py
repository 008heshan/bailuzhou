# ============================================================
# 机器投影 · 原版方块材质与模型图集
# 从缓存的 Minecraft 资源目录里收集方块贴图，
# 解析 blockstates / models 得到方块模型（含台阶、楼梯、栅栏等），
# 再用官方 zh_cn 语言文件生成中文材料名。
#
# 用法：
#   python dev/scripts/build-mc-assets.py [缓存目录]
# 缓存目录默认是 %TEMP%/mc-assets-1.21.4，可用 dev/scripts/fetch-mc-assets.mjs 下载。
# ============================================================
import json
import math
import os
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

VERSION = sys.argv[2] if len(sys.argv) > 2 else '26.3'
COLS = 64
TILE = 16
RESERVED = 128

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / ('mc-assets-' + VERSION)
OUT = ROOT / 'assets' / 'mc'

ASSETS = CACHE / 'assets' / 'minecraft'
BLOCK_DIR = ASSETS / 'textures' / 'block'
STATE_DIR = ASSETS / 'blockstates'
MODEL_DIR = ASSETS / 'models' / 'block'
LANG_FILE = ASSETS / 'lang' / 'zh_cn.json'

if not BLOCK_DIR.is_dir():
    raise SystemExit('找不到方块材质缓存：' + str(BLOCK_DIR))

textures = sorted(p.stem for p in BLOCK_DIR.glob('*.png'))
texture_set = set(textures)
texture_index = {name: i for i, name in enumerate(textures)}

ENTITY_CHEST_DIR = ASSETS / 'textures' / 'entity' / 'chest'
CHEST_TYPES = {
    'chest': 'normal', 'trapped_chest': 'trapped', 'ender_chest': 'ender',
    'copper_chest': 'copper', 'exposed_copper_chest': 'copper_exposed',
    'weathered_copper_chest': 'copper_weathered', 'oxidized_copper_chest': 'copper_oxidized',
    'waxed_copper_chest': 'copper', 'waxed_exposed_copper_chest': 'copper_exposed',
    'waxed_weathered_copper_chest': 'copper_weathered', 'waxed_oxidized_copper_chest': 'copper_oxidized',
}
CHEST_SPECS = {}
for _type in sorted(set(CHEST_TYPES.values())):
    _file = _type + '.png'
    CHEST_SPECS.update({
        f'__chest_{_type}_lid_top': (_file, (28, 0, 42, 14)),
        f'__chest_{_type}_lid_bottom': (_file, (14, 0, 28, 14)),
        f'__chest_{_type}_lid_side_e': (_file, (28, 14, 42, 19)),
        f'__chest_{_type}_lid_side_w': (_file, (0, 14, 14, 19)),
        f'__chest_{_type}_lid_back': (_file, (14, 14, 28, 19)),
        f'__chest_{_type}_lid_front': (_file, (42, 14, 56, 19)),
        f'__chest_{_type}_body_top': (_file, (28, 19, 42, 33)),
        f'__chest_{_type}_body_bottom': (_file, (14, 19, 28, 33)),
        f'__chest_{_type}_body_side_e': (_file, (28, 33, 42, 43)),
        f'__chest_{_type}_body_side_w': (_file, (0, 33, 14, 43)),
        f'__chest_{_type}_body_back': (_file, (14, 33, 28, 43)),
        f'__chest_{_type}_body_front': (_file, (42, 33, 56, 43)),
        f'__chest_{_type}_icon': (_file, 'icon'),
    })
for _name in CHEST_SPECS:
    texture_index[_name] = len(textures)
    textures.append(_name)
    texture_set.add(_name)

ENTITY_SHULKER_DIR = ASSETS / 'textures' / 'entity' / 'shulker'
SHULKER_KINDS = ['shulker'] + [
    'shulker_' + _color for _color in (
        'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray',
        'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black',
    )
]
SHULKER_SPECS = {}
for _kind in SHULKER_KINDS:
    _file = _kind + '.png'
    SHULKER_SPECS.update({
        f'__{_kind}_top': (_file, (32, 28, 48, 44)),
        f'__{_kind}_bottom': (_file, (16, 0, 32, 16)),
        f'__{_kind}_lid_n': (_file, (16, 16, 32, 28)),
        f'__{_kind}_lid_e': (_file, (32, 16, 48, 28)),
        f'__{_kind}_lid_s': (_file, (48, 16, 64, 28)),
        f'__{_kind}_lid_w': (_file, (0, 16, 16, 28)),
        f'__{_kind}_base_n': (_file, (16, 48, 32, 52)),
        f'__{_kind}_base_e': (_file, (32, 48, 48, 52)),
        f'__{_kind}_base_s': (_file, (48, 48, 64, 52)),
        f'__{_kind}_base_w': (_file, (0, 48, 16, 52)),
    })
for _name in SHULKER_SPECS:
    texture_index[_name] = len(textures)
    textures.append(_name)
    texture_set.add(_name)

BUBBLE_TILE = '__bubble_column'
texture_index[BUBBLE_TILE] = len(textures)
textures.append(BUBBLE_TILE)
texture_set.add(BUBBLE_TILE)

ITEM_DIR = ASSETS / 'textures' / 'item'
ITEM_TILES = {}
if ITEM_DIR.is_dir():
    for _path in sorted(ITEM_DIR.glob('*.png')):
        _key = '__item_' + _path.stem
        ITEM_TILES[_key] = _path
        texture_index[_key] = len(textures)
        textures.append(_key)
        texture_set.add(_key)

with LANG_FILE.open('r', encoding='utf-8') as f:
    LANG = json.load(f)

model_cache = {}
compiled_models = []
compiled_index = {}
generic_models = {}


def clean_name(value):
    if not isinstance(value, str):
        return ''
    return value.replace('minecraft:', '').strip()


def load_json(path):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None


def resolve_model(name, stack=()):
    """递归解析模型，合并父级 textures，取最具体的 elements。"""
    key = clean_name(name)
    if not key.startswith('block/'):
        return {}, None
    if key in model_cache:
        return model_cache[key]
    if key in stack:
        return {}, None
    data = load_json(MODEL_DIR / (key[len('block/'):] + '.json'))
    if not data:
        model_cache[key] = ({}, None)
        return model_cache[key]

    texts = {}
    elements = None
    parent = data.get('parent')
    if parent:
        pt, pe = resolve_model(parent, stack + (key,))
        texts.update(pt)
        elements = pe
    texts.update(data.get('textures') or {})
    if isinstance(data.get('elements'), list):
        elements = data['elements']

    model_cache[key] = (texts, elements)
    return model_cache[key]


def resolve_texture(value, texts, depth=0):
    """#side -> block/xxx -> xxx，最后落到 textures/block 里的文件名。"""
    if depth > 12:
        return ''
    if isinstance(value, dict):
        value = value.get('sprite', '')
    if not isinstance(value, str):
        return ''
    value = value.strip()
    if value.startswith('#'):
        return resolve_texture(texts.get(value[1:], ''), texts, depth + 1)
    if value in texts:
        return resolve_texture(texts.get(value), texts, depth + 1)
    value = clean_name(value)
    if value.startswith('block/'):
        value = value[len('block/'):]
    return value


FACE_ORDER = ['up', 'down', 'east', 'west', 'south', 'north']


def face_corners(fr, to, direction):
    x1, y1, z1 = fr
    x2, y2, z2 = to
    if direction == 'up':
        return [(x1, y2, z1), (x1, y2, z2), (x2, y2, z2), (x2, y2, z1)]
    if direction == 'down':
        return [(x1, y1, z1), (x2, y1, z1), (x2, y1, z2), (x1, y1, z2)]
    if direction == 'east':
        return [(x2, y1, z1), (x2, y2, z1), (x2, y2, z2), (x2, y1, z2)]
    if direction == 'west':
        return [(x1, y1, z2), (x1, y2, z2), (x1, y2, z1), (x1, y1, z1)]
    if direction == 'south':
        return [(x2, y1, z2), (x2, y2, z2), (x1, y2, z2), (x1, y1, z2)]
    return [(x1, y1, z1), (x1, y2, z1), (x2, y2, z1), (x2, y1, z1)]


def base_uvs(direction, u1, v1, u2, v2):
    if direction == 'up':
        return [(u1, v1), (u1, v2), (u2, v2), (u2, v1)]
    if direction == 'down':
        return [(u1, v1), (u2, v1), (u2, v2), (u1, v2)]
    return [(u1, v2), (u1, v1), (u2, v1), (u2, v2)]


def auto_uv(fr, to, direction):
    x1, y1, z1 = fr
    x2, y2, z2 = to
    if direction in ('up', 'down'):
        return x1, z1, x2, z2
    if direction in ('east', 'west'):
        return z1, TILE - y2, z2, TILE - y1
    return x1, TILE - y2, x2, TILE - y1


def rotate_uv(u, v, rotation):
    """与原版一致：rotation 为顺时针角度。"""
    rot = int(rotation or 0) % 360
    if rot == 90:
        return TILE - v, u
    if rot == 180:
        return TILE - u, TILE - v
    if rot == 270:
        return v, TILE - u
    return u, v


def compile_model(name):
    key = clean_name(name)
    if key in compiled_index:
        return compiled_index[key]
    texts, elements = resolve_model(key)
    boxes = []
    face_sets = []
    double_sided = False
    for element in elements or []:
        fr = element.get('from')
        to = element.get('to')
        if not (isinstance(fr, list) and isinstance(to, list) and len(fr) >= 3 and len(to) >= 3):
            continue
        rot = element.get('rotation')
        rotated = isinstance(rot, dict) and float(rot.get('angle', 0) or 0) != 0
        box = [
            float(fr[0]), float(fr[1]), float(fr[2]),
            float(to[0]), float(to[1]), float(to[2]),
        ]
        if rotated:
            # 旋转模型允许超出 0..16 的范围（珊瑚扇、十字花草等）
            axis = {'x': 0, 'y': 1, 'z': 2}.get(str(rot.get('axis', 'y')).lower(), 1)
            origin = rot.get('origin', [8, 8, 8])
            ox = float(origin[0]); oy = float(origin[1]); oz = float(origin[2])
            angle = float(rot.get('angle', 0) or 0)
            if rot.get('rescale'):
                scale = 1.0 / max(0.2, abs(math.cos(math.radians(angle))))
                if axis == 0:
                    box[1] = oy + (box[1] - oy) * scale
                    box[4] = oy + (box[4] - oy) * scale
                    box[2] = oz + (box[2] - oz) * scale
                    box[5] = oz + (box[5] - oz) * scale
                elif axis == 2:
                    box[0] = ox + (box[0] - ox) * scale
                    box[3] = ox + (box[3] - ox) * scale
                    box[1] = oy + (box[1] - oy) * scale
                    box[4] = oy + (box[4] - oy) * scale
                else:
                    box[0] = ox + (box[0] - ox) * scale
                    box[3] = ox + (box[3] - ox) * scale
                    box[2] = oz + (box[2] - oz) * scale
                    box[5] = oz + (box[5] - oz) * scale
            box.extend([angle, axis, ox, oy, oz])
        else:
            box = [
                max(-64.0, min(80.0, box[0])), max(-64.0, min(80.0, box[1])), max(-64.0, min(80.0, box[2])),
                max(-64.0, min(80.0, box[3])), max(-64.0, min(80.0, box[4])), max(-64.0, min(80.0, box[5])),
            ]
        if box[0] > box[3] or box[1] > box[4] or box[2] > box[5]:
            continue
        if (box[3] - box[0] < 0.001) or (box[4] - box[1] < 0.001) or (box[5] - box[2] < 0.001):
            double_sided = True
        faces = []
        for direction in FACE_ORDER:
            face = (element.get('faces') or {}).get(direction)
            if not isinstance(face, dict):
                faces.append(None)
                continue
            tile_name = resolve_texture(face.get('texture'), texts)
            tile = texture_index.get(tile_name, -1)
            uv = face.get('uv')
            if isinstance(uv, list) and len(uv) >= 4:
                u1, v1, u2, v2 = (float(uv[0]), float(uv[1]), float(uv[2]), float(uv[3]))
            else:
                u1, v1, u2, v2 = auto_uv(fr, to, direction)
            pairs = []
            for u, v in base_uvs(direction, u1, v1, u2, v2):
                ru, rv = rotate_uv(u, v, face.get('rotation', 0))
                pairs.extend([round(max(0.0, min(TILE, ru)), 4), round(max(0.0, min(TILE, rv)), 4)])
            tint_flag = 1 if face.get('tintindex') is not None else 0
            faces.append([tile] + pairs + [tint_flag])
        boxes.append(box)
        face_sets.append(faces)

    index = len(compiled_models)
    model = {'b': boxes, 'f': face_sets}
    if double_sided:
        model['d'] = True
    compiled_models.append(model)
    compiled_index[key] = index
    return index


def generic_model(tile):
    key = int(tile)
    if key in generic_models:
        return generic_models[key]
    faces = []
    for direction in FACE_ORDER:
        pairs = []
        for u, v in base_uvs(direction, 0, 0, TILE, TILE):
            pairs.extend([u, v])
        faces.append([tile] + pairs + [0])
    index = len(compiled_models)
    compiled_models.append({'b': [[0, 0, 0, 16, 16, 16]], 'f': [faces]})
    generic_models[key] = index
    return index


def first_option(entry):
    options = entry if isinstance(entry, list) else [entry]
    for option in options:
        if isinstance(option, dict) and 'model' in option:
            return option
    return None


BASE_ALIASES = {
    'grass_block': 'grass_block_side',
    'grass_path': 'dirt_path_top',
    'dirt_path': 'dirt_path_top',
    'farmland': 'farmland',
    'water': 'water_still',
    'flowing_water': 'water_flow',
    'lava': 'lava_still',
    'flowing_lava': 'lava_flow',
    'fire': 'fire_0',
    'soul_fire': 'soul_fire_0',
    'redstone_wire': 'redstone_dust_dot',
    'glass_pane': 'glass',
    'tinted_glass': 'tinted_glass',
    'white_glass': 'glass',
    'piston_head': 'piston_top',
    'moving_piston': 'piston_side',
    'wall_torch': 'torch',
    'soul_wall_torch': 'soul_torch',
    'redstone_wall_torch': 'redstone_torch',
    'bubble_column': 'water_still',
    'spawner': 'spawner',
    'barrier': 'barrier',
    'light': 'light_0',
    'structure_block': 'structure_block',
    'jigsaw': 'jigsaw_side',
}

SUFFIX_ALIASES = [
    '_wall_hanging_sign', '_hanging_sign', '_wall_sign', '_wall_banner',
    '_fence_gate', '_pressure_plate', '_trapdoor', '_stairs', '_button',
    '_carpet', '_fence', '_slab', '_door', '_sign', '_banner', '_bed',
    '_shulker_box', '_glazed_terracotta', '_wall', '_candle', '_cake',
    '_wall_torch',
]


def base_texture(bid):
    if bid in texture_set:
        return bid
    if bid in BASE_ALIASES and BASE_ALIASES[bid] in texture_set:
        return BASE_ALIASES[bid]
    name = bid
    if name.startswith('waxed_'):
        name = name[len('waxed_'):]
        if name in texture_set:
            return name
    for suffix in SUFFIX_ALIASES:
        if not name.endswith(suffix):
            continue
        stem = name[:-len(suffix)]
        options = [stem, stem + 's', stem + '_planks', stem + '_block']
        wood = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak',
                'mangrove', 'cherry', 'bamboo', 'crimson', 'warped']
        if stem in wood:
            options.insert(0, stem + '_planks')
        if stem in ('white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink',
                    'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'):
            if suffix in ('_bed', '_banner', '_wall_banner', '_carpet'):
                options.insert(0, stem + '_wool')
        for option in options:
            if option in texture_set:
                return option
        break
    if bid.endswith('_ore'):
        for base in ('stone', 'deepslate', 'netherrack', 'blackstone'):
            candidate = bid.replace('_ore', '_ore_' + base)
            if candidate in texture_set:
                return candidate
    return ''


def chinese_name(bid):
    # 官方中文名就是 TNT，但材料列表要求全中文，这里用“炸药”
    if bid == 'tnt':
        return '炸药'
    if bid == 'item_frame':
        return '物品展示框'
    if bid == 'glow_item_frame':
        return '发光物品展示框'
    key = 'block.minecraft.' + bid
    value = LANG.get(key)
    if isinstance(value, str) and value.strip():
        return value.strip()
    parts = [
        ('_wall_hanging_sign', '墙上悬挂告示牌'), ('_hanging_sign', '悬挂告示牌'),
        ('_wall_sign', '墙上告示牌'), ('_wall_banner', '墙上旗帜'),
        ('_fence_gate', '栅栏门'), ('_pressure_plate', '压力板'),
        ('_stairs', '楼梯'), ('_trapdoor', '活板门'), ('_button', '按钮'),
        ('_carpet', '地毯'), ('_fence', '栅栏'), ('_slab', '台阶'),
        ('_door', '门'), ('_sign', '告示牌'), ('_banner', '旗帜'),
        ('_bed', '床'), ('_shulker_box', '潜影盒'),
        ('_glazed_terracotta', '带釉陶瓦'), ('_wall', '墙'),
    ]
    for suffix, cn in parts:
        if bid.endswith(suffix):
            stem = bid[:-len(suffix)]
            stem_cn = LANG.get('block.minecraft.' + stem)
            if isinstance(stem_cn, str) and stem_cn.strip():
                return stem_cn.strip() + cn
    return '未知方块'


chest_models = {}


def chest_model(kind):
    cache_key = kind
    if cache_key in chest_models:
        return chest_models[cache_key]
    tiles = {
        'lid_top': texture_index[f'__chest_{kind}_lid_top'],
        'lid_bottom': texture_index[f'__chest_{kind}_lid_bottom'],
        'lid_side_e': texture_index[f'__chest_{kind}_lid_side_e'],
        'lid_side_w': texture_index[f'__chest_{kind}_lid_side_w'],
        'lid_back': texture_index[f'__chest_{kind}_lid_back'],
        'lid_front': texture_index[f'__chest_{kind}_lid_front'],
        'body_top': texture_index[f'__chest_{kind}_body_top'],
        'body_bottom': texture_index[f'__chest_{kind}_body_bottom'],
        'body_side_e': texture_index[f'__chest_{kind}_body_side_e'],
        'body_side_w': texture_index[f'__chest_{kind}_body_side_w'],
        'body_back': texture_index[f'__chest_{kind}_body_back'],
        'body_front': texture_index[f'__chest_{kind}_body_front'],
    }
    boxes = []
    face_sets = []

    def add_box(fr, to, direction_tiles):
        x1, y1, z1 = fr
        x2, y2, z2 = to
        faces = []
        for direction in FACE_ORDER:
            tile = direction_tiles.get(direction)
            if tile is None:
                faces.append(None)
                continue
            pairs = []
            for uu, vv in base_uvs(direction, 0, 0, TILE, TILE):
                pairs.extend([uu, vv])
            faces.append([tile] + pairs)
        boxes.append([x1, y1, z1, x2, y2, z2])
        face_sets.append(faces)

    add_box([1, 9, 1], [15, 14, 15], {
        'up': tiles['lid_top'], 'down': tiles['lid_bottom'],
        'east': tiles['lid_side_w'], 'west': tiles['lid_side_e'],
        'south': tiles['lid_back'], 'north': tiles['lid_front'],
    })
    add_box([1, 0, 1], [15, 10, 15], {
        'up': tiles['body_top'], 'down': tiles['body_bottom'],
        'east': tiles['body_side_w'], 'west': tiles['body_side_e'],
        'south': tiles['body_back'], 'north': tiles['body_front'],
    })

    index = len(compiled_models)
    compiled_models.append({'b': boxes, 'f': face_sets})
    chest_models[cache_key] = index
    return index


chest_wide_models = {}


def chest_wide_model(kind):
    if kind in chest_wide_models:
        return chest_wide_models[kind]
    tiles = {
        'lid_top': texture_index[f'__chest_{kind}_lid_top'],
        'lid_bottom': texture_index[f'__chest_{kind}_lid_bottom'],
        'lid_side_e': texture_index[f'__chest_{kind}_lid_side_e'],
        'lid_side_w': texture_index[f'__chest_{kind}_lid_side_w'],
        'lid_back': texture_index[f'__chest_{kind}_lid_back'],
        'lid_front': texture_index[f'__chest_{kind}_lid_front'],
        'body_top': texture_index[f'__chest_{kind}_body_top'],
        'body_bottom': texture_index[f'__chest_{kind}_body_bottom'],
        'body_side_e': texture_index[f'__chest_{kind}_body_side_e'],
        'body_side_w': texture_index[f'__chest_{kind}_body_side_w'],
        'body_back': texture_index[f'__chest_{kind}_body_back'],
        'body_front': texture_index[f'__chest_{kind}_body_front'],
    }
    boxes = []
    face_sets = []

    def add_box(fr, to, direction_tiles):
        x1, y1, z1 = fr
        x2, y2, z2 = to
        faces = []
        for direction in FACE_ORDER:
            tile = direction_tiles.get(direction)
            if tile is None:
                faces.append(None)
                continue
            pairs = []
            for uu, vv in base_uvs(direction, 0, 0, TILE, TILE):
                pairs.extend([uu, vv])
            faces.append([tile] + pairs)
        boxes.append([x1, y1, z1, x2, y2, z2])
        face_sets.append(faces)

    add_box([1, 9, 1], [31, 14, 15], {
        'up': tiles['lid_top'], 'down': tiles['lid_bottom'],
        'east': tiles['lid_side_w'], 'west': tiles['lid_side_e'],
        'south': tiles['lid_back'], 'north': tiles['lid_front'],
    })
    add_box([1, 0, 1], [31, 10, 15], {
        'up': tiles['body_top'], 'down': tiles['body_bottom'],
        'east': tiles['body_side_w'], 'west': tiles['body_side_e'],
        'south': tiles['body_back'], 'north': tiles['body_front'],
    })

    index = len(compiled_models)
    compiled_models.append({'b': boxes, 'f': face_sets})
    chest_wide_models[kind] = index
    return index


CHEST_BLOCKS = {
    'chest': ('normal', '__chest_normal_icon'),
    'trapped_chest': ('trapped', '__chest_trapped_icon'),
    'ender_chest': ('ender', '__chest_ender_icon'),
    'copper_chest': ('copper', '__chest_copper_icon'),
    'exposed_copper_chest': ('copper_exposed', '__chest_copper_exposed_icon'),
    'weathered_copper_chest': ('copper_weathered', '__chest_copper_weathered_icon'),
    'oxidized_copper_chest': ('copper_oxidized', '__chest_copper_oxidized_icon'),
    'waxed_copper_chest': ('copper', '__chest_copper_icon'),
    'waxed_exposed_copper_chest': ('copper_exposed', '__chest_copper_exposed_icon'),
    'waxed_weathered_copper_chest': ('copper_weathered', '__chest_copper_weathered_icon'),
    'waxed_oxidized_copper_chest': ('copper_oxidized', '__chest_copper_oxidized_icon'),
}

shulker_models = {}


def shulker_model(kind):
    """潜影盒箱体：下半底座 + 上半盖子，贴图取自潜影贝实体纹理。"""
    if kind in shulker_models:
        return shulker_models[kind]
    key = '__' + kind
    base_tiles = {
        'down': texture_index[key + '_bottom'], 'up': texture_index[key + '_top'],
        'north': texture_index[key + '_base_n'], 'east': texture_index[key + '_base_e'],
        'south': texture_index[key + '_base_s'], 'west': texture_index[key + '_base_w'],
    }
    lid_tiles = {
        'down': texture_index[key + '_bottom'], 'up': texture_index[key + '_top'],
        'north': texture_index[key + '_lid_n'], 'east': texture_index[key + '_lid_e'],
        'south': texture_index[key + '_lid_s'], 'west': texture_index[key + '_lid_w'],
    }
    boxes = []
    face_sets = []

    def add_box(fr, to, direction_tiles):
        x1, y1, z1 = fr
        x2, y2, z2 = to
        faces = []
        for direction in FACE_ORDER:
            tile = direction_tiles.get(direction)
            if tile is None:
                faces.append(None)
                continue
            pairs = []
            for uu, vv in base_uvs(direction, 0, 0, TILE, TILE):
                pairs.extend([uu, vv])
            faces.append([tile] + pairs)
        boxes.append([x1, y1, z1, x2, y2, z2])
        face_sets.append(faces)

    add_box([0.5, 0, 0.5], [15.5, 8, 15.5], base_tiles)
    add_box([0, 4, 0], [16, 16, 16], lid_tiles)

    index = len(compiled_models)
    compiled_models.append({'b': boxes, 'f': face_sets})
    shulker_models[kind] = index
    return index


SHULKER_BLOCKS = {
    'shulker_box': 'shulker',
    'white_shulker_box': 'shulker_white',
    'orange_shulker_box': 'shulker_orange',
    'magenta_shulker_box': 'shulker_magenta',
    'light_blue_shulker_box': 'shulker_light_blue',
    'yellow_shulker_box': 'shulker_yellow',
    'lime_shulker_box': 'shulker_lime',
    'pink_shulker_box': 'shulker_pink',
    'gray_shulker_box': 'shulker_gray',
    'light_gray_shulker_box': 'shulker_light_gray',
    'cyan_shulker_box': 'shulker_cyan',
    'purple_shulker_box': 'shulker_purple',
    'blue_shulker_box': 'shulker_blue',
    'brown_shulker_box': 'shulker_brown',
    'green_shulker_box': 'shulker_green',
    'red_shulker_box': 'shulker_red',
    'black_shulker_box': 'shulker_black',
}


def icon_tile(models):
    for model_index in models:
        model = compiled_models[model_index]
        for faces in model.get('f', []):
            for face in faces:
                if face and face[0] >= 0:
                    return face[0]
    return -1


def block_entry(bid, state):
    entry = {'name': chinese_name(bid)}
    if bid == 'bubble_column':
        tile = texture_index[BUBBLE_TILE]
        entry['model'] = generic_model(tile)
        entry['icon'] = tile
        return entry
    if bid in SHULKER_BLOCKS:
        kind = SHULKER_BLOCKS[bid]
        entry['model'] = shulker_model(kind)
        icon = texture_index.get('__item_' + bid)
        entry['icon'] = icon if icon is not None else texture_index['__' + kind + '_top']
        return entry
    if bid in CHEST_BLOCKS:
        kind, icon_name = CHEST_BLOCKS[bid]
        single = chest_model(kind)
        facings = [('north', 0), ('east', 90), ('south', 180), ('west', 270)]
        if bid == 'ender_chest' or 'copper' in kind:
            entry['model'] = single
            entry['icon'] = texture_index[icon_name]
            return entry
        else:
            wide = chest_wide_model(kind)
            entry['variants'] = []
            for facing, rotation in facings:
                entry['variants'].append([[['facing', facing], ['type', 'single']], single, 0, rotation])
                entry['variants'].append([[['facing', facing], ['type', 'right']], wide, 0, rotation])
                entry['variants'].append([[['facing', facing], ['type', 'left']], -2, 0, rotation])
        entry['icon'] = texture_index[icon_name]
        return entry
    used_models = []

    variants = state.get('variants')
    if isinstance(variants, dict) and variants:
        rows = []
        for key, value in variants.items():
            option = first_option(value)
            if not option:
                continue
            model_index = compile_model(option['model'])
            used_models.append(model_index)
            cond = []
            if key:
                for pair in key.split(','):
                    if '=' in pair:
                        k, v = pair.split('=', 1)
                        cond.append([k, v])
            rows.append([cond, model_index, int(option.get('x', 0) or 0), int(option.get('y', 0) or 0)])
        if rows:
            entry['variants'] = rows

    parts = state.get('multipart')
    if isinstance(parts, list) and parts:
        rows = []
        for part in parts:
            option = first_option(part.get('apply'))
            if not option:
                continue
            model_index = compile_model(option['model'])
            used_models.append(model_index)
            when = part.get('when')
            rows.append([when if when else None, model_index,
                         int(option.get('x', 0) or 0), int(option.get('y', 0) or 0)])
        if rows:
            entry['parts'] = rows

    if not used_models:
        tile = texture_index.get(base_texture(bid), -1)
        model_index = generic_model(tile)
        used_models.append(model_index)
        entry['model'] = model_index

    entry['icon'] = icon_tile(used_models)
    if entry['icon'] < 0:
        entry['icon'] = texture_index.get(base_texture(bid), -1)
    # 树叶、刷怪笼这类整方块带镂空材质，不能遮住相邻方块的面
    if bid.endswith('_leaves') or bid in ('spawner',):
        entry['noOcclude'] = True
    if any(compiled_models[mi].get('d') for mi in used_models):
        entry['double'] = True
    return entry


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = math.ceil((len(textures) + RESERVED) / COLS)
    atlas = Image.new('RGBA', (COLS * TILE, rows * TILE), (0, 0, 0, 0))
    for i, name in enumerate(textures):
        try:
            if name == BUBBLE_TILE:
                water = Image.open(BLOCK_DIR / 'water_still.png').convert('RGBA').crop((0, 0, TILE, TILE))
                img = water.copy()
                draw = ImageDraw.Draw(img)
                for bx, by, br in ((3, 4, 2), (11, 7, 1), (7, 12, 2), (13, 13, 1)):
                    draw.ellipse((bx - br, by - br, bx + br, by + br), outline=(210, 240, 255, 230), width=1)
            elif name in ITEM_TILES:
                source = Image.open(ITEM_TILES[name]).convert('RGBA')
                if source.width >= TILE and source.height >= TILE:
                    img = source.crop((0, 0, TILE, TILE))
                else:
                    img = source.resize((TILE, TILE), Image.NEAREST)
            elif name in CHEST_SPECS:
                file_name, crop = CHEST_SPECS[name]
                source = Image.open(ENTITY_CHEST_DIR / file_name).convert('RGBA')
                if crop == 'icon':
                    icon = Image.new('RGBA', (14, 15), (0, 0, 0, 0))
                    icon.paste(source.crop((42, 14, 56, 19)), (0, 0))
                    icon.paste(source.crop((42, 33, 56, 43)), (0, 5))
                    img = icon.resize((TILE, TILE), Image.NEAREST)
                else:
                    img = source.crop(crop).resize((TILE, TILE), Image.NEAREST)
            elif name in SHULKER_SPECS:
                file_name, crop = SHULKER_SPECS[name]
                source = Image.open(ENTITY_SHULKER_DIR / file_name).convert('RGBA')
                img = source.crop(crop).resize((TILE, TILE), Image.NEAREST)
            else:
                path = BLOCK_DIR / (name + '.png')
                img = Image.open(path).convert('RGBA')
                if img.width >= TILE and img.height >= TILE:
                    img = img.crop((0, 0, TILE, TILE))
                else:
                    img = img.resize((TILE, TILE), Image.NEAREST)
        except Exception:
            continue
        atlas.paste(img, ((i % COLS) * TILE, (i // COLS) * TILE), img)

    atlas.save(OUT / 'atlas.png', optimize=True)

    blocks = {}
    for state_path in sorted(STATE_DIR.glob('*.json')):
        bid = state_path.stem
        if bid.startswith('_'):
            continue
        state = load_json(state_path) or {}
        blocks[bid] = block_entry(bid, state)

    # 移动的活塞在游戏里由方块实体渲染，这里用活塞头模型近似
    head = blocks.get('piston_head')
    moving = blocks.get('moving_piston')
    if head and moving and head.get('variants'):
        variants = []
        for variant in head['variants']:
            cond = variant[0]
            if any(pair[0] == 'short' and pair[1] == 'true' for pair in cond):
                continue
            variants.append([
                [pair for pair in cond if pair[0] != 'short'],
                variant[1], variant[2], variant[3],
            ])
        moving['variants'] = variants
        moving['icon'] = head.get('icon', moving.get('icon', -1))

    item_map = {
        key[len('__item_'):]: index
        for key, index in texture_index.items() if key.startswith('__item_')
    }
    item_names = {}
    for item_id in item_map:
        name = LANG.get('item.minecraft.' + item_id)
        if not (isinstance(name, str) and name.strip()):
            name = LANG.get('block.minecraft.' + item_id)
        if not (isinstance(name, str) and name.strip()):
            info = blocks.get(item_id)
            name = info.get('name') if info else ''
        item_names[item_id] = name.strip() if isinstance(name, str) and name.strip() else item_id.replace('_', ' ')

    meta = {
        'version': VERSION,
        'tile': TILE,
        'cols': COLS,
        'rows': rows,
        'textureCount': len(textures),
        'textureNames': textures,
        'models': compiled_models,
        'items': item_map,
        'itemNames': item_names,
        'frames': {
            'item_frame': texture_index.get('item_frame', -1),
            'glow_item_frame': texture_index.get('glow_item_frame', -1),
        },
        'blocks': blocks,
    }
    with (OUT / 'meta.json').open('w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))

    print('textures', len(textures), 'blocks', len(blocks), 'models', len(compiled_models))
    print('atlas', atlas.size, '->', (OUT / 'atlas.png').stat().st_size, 'bytes')
    print('meta ->', (OUT / 'meta.json').stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
