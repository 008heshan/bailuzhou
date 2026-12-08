# 生成分享卡片图 assets/og.png（1200x630）
# 用法：python scripts/make-og.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

W, H = 1200, 630
BASE = (246, 247, 249)
INK = (17, 20, 24)
MUTED = (109, 118, 131)
FAINT = (152, 161, 173)
TEAL = (31, 111, 107)
INDIGO = (61, 76, 138)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'og.png')

img = Image.new('RGB', (W, H), BASE)

# 两团很淡的氛围光
glow = Image.new('RGB', (W, H), BASE)
gd = ImageDraw.Draw(glow)
gd.ellipse([-180, -260, 520, 300], fill=(228, 232, 244))
gd.ellipse([760, -300, 1420, 240], fill=(226, 238, 236))
glow = glow.filter(ImageFilter.GaussianBlur(120))
img = Image.blend(img, glow, 0.9)

d = ImageDraw.Draw(img)

serif = ImageFont.truetype(r'C:/Windows/Fonts/simsun.ttc', 148)
sans = ImageFont.truetype(r'C:/Windows/Fonts/msyh.ttc', 34)
sans_s = ImageFont.truetype(r'C:/Windows/Fonts/msyh.ttc', 24)
sans_xs = ImageFont.truetype(r'C:/Windows/Fonts/msyh.ttc', 21)

# 品牌标记：深色圆角方块 + 一道白弧
x, y, s = 96, 96, 68
d.rounded_rectangle([x, y, x + s, y + s], radius=18, fill=INK)
d.arc([x + 15, y + 17, x + s - 15, y + s - 5], start=200, end=340, fill=(255, 255, 255), width=6)

# 顶部一行小字
d.text((96, 200), "服务器旗下的建筑与景观组织", font=sans_s, fill=MUTED)

# 主标题
d.text((92, 240), "白鹭洲", font=serif, fill=INK)

# 一句话
d.text((96, 452), "在方块之间，把想法盖成风景。", font=sans, fill=(56, 64, 75))

# 底部
d.line([96, 528, 1104, 528], fill=(224, 227, 233), width=1)
d.text((96, 548), "bailuzhou.top", font=sans_s, fill=FAINT)

img.save(OUT, 'PNG', optimize=True)
print('written', OUT, os.path.getsize(OUT), 'bytes')
