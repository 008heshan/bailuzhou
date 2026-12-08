-- ============================================================
-- 白鹭洲 · 全站文案键值化
-- 在 schema.sql 之后执行。可重复执行：
--   · 已有的键不动你的修改（home / site 用合并，只补缺的字段）
--   · 新键只在不存在时插入
-- 前台按 key 取值，替换带 data-copy / data-copy-list 标记的元素；
-- 后台「站点文案」板块可视化编辑这些内容。
-- ============================================================

-- ---------- 站点基本信息（合并，不覆盖已改过的字段） ----------
insert into public.settings (key, value, note) values
  ('site', '{"name":"白鹭洲","tagline":"在方块之间，把想法盖成风景。","org":"服务器旗下的建筑与景观组织"}'::jsonb, '站点名与一句话介绍')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 首页（合并：保留你改过的 kicker/lead/body，补上新增的 entries/facts） ----------
insert into public.settings (key, value, note) values
  ('home', '{
    "kicker": "服务器旗下 · 建筑与景观组织",
    "scroll_label": "向下",
    "recruit_label": "长期开放招募",
    "lead": "在方块之间，<br>把想法盖成风景。",
    "body": "白鹭洲不是管理组，也不是服务器的官方部门。我们做建筑、景观与活动场景 —— 更像是被默认信任的一小撮人：服务器给一块地、一些权限，我们回给它能拿得出手的作品。",
    "entries": [
      {"n": "01", "title": "关于", "desc": "我们是谁、怎么分工、用什么规矩做事 —— 以及和服务器到底是什么关系。", "href": "/about/"},
      {"n": "02", "title": "成果", "desc": "做过的工程，按批排下来。主城、河岸、山脊、灯会，一页一页看。", "href": "/works/"},
      {"n": "03", "title": "加入", "desc": "四步进来，不看简历看作品。什么都不会也可以先聊聊想法。", "href": "/join/"}
    ],
    "facts": [
      {"k": "隶属", "v": "服务器旗下"},
      {"k": "分组", "v": "设计 · 施工 · 运营"},
      {"k": "成立", "v": "20XX"},
      {"k": "招募", "v": "长期开放"}
    ]
  }'::jsonb, '首页：首屏、开篇、三个入口、底部一览')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 页脚（全站共用） ----------
insert into public.settings (key, value, note) values
  ('footer', '{
    "note": "服务器旗下的建筑与景观组织。有事可以在群里找人，或者直接报名。",
    "copyright": "白鹭洲 · bailuzhou.top",
    "hosting": "由 Cloudflare Pages 托管"
  }'::jsonb, '页脚：介绍语、版权行、托管行')
on conflict (key) do nothing;

-- ---------- 关于页 ----------
-- 善姐在后台改过的内容（标题/副题/首屏信息行）按截图抄进来了；
-- 用合并更新：只覆盖这里列出的字段，其他字段保留数据库里的现状。
insert into public.settings (key, value, note) values
  ('about', '{
    "kicker": "ABOUT",
    "title": "大家都是<br>惹袅的好宝宝",
    "lede": "洲聚一方水土，鹭鸣万里长空。",
    "meta": [
      {"k": "隶属", "v": "TSL旗下"},
      {"k": "分组", "v": "生电/建筑/养老"},
      {"k": "成立", "v": "2025"}
    ],
    "overview": {
      "label": "OVERVIEW · 一览",
      "title": "一块地，<br>和愿意把它盖好的人",
      "desc": "白鹭洲在服务器里负责建筑、景观与活动场景。组织不大，规矩不多，但交付的东西自己要看得过去。",
      "list": [
        {"k": "建筑方案", "v": "地形 · 体量 · 材质"},
        {"k": "地形与景观", "v": "等高线 · 植被 · 水系"},
        {"k": "活动场景", "v": "布景 · 灯光 · 动线"}
      ],
      "badges": ["开放招募", "长期项目"]
    },
    "doing":   { "label": "正在做", "title": "主城河岸",       "desc": "一期收尾，二期在画方案。",           "link": "看成果 →" },
    "groups":  { "label": "分组",   "title": "设计 · 施工 · 运营", "desc": "三个人数不等的组，一条产线。",       "link": "往下看分工" },
    "relation":{ "label": "关系",   "title": "协作，不是隶属",   "desc": "服务器给我们地块与权限，我们回给它作品。" },
    "rule":    { "label": "准则",   "title": "先方案，再施工",   "desc": "该吵的架在动工前吵完，方案定了就不折腾。" },
    "chapters": [
      {
        "no": "01", "title": "我们是谁", "note": "一段不需要简历就能讲清楚的自述。",
        "blocks": [
          {"t": "lead",  "html": "服务器给我们一块地、一些权限，我们回给它拿得出手的作品。"},
          {"t": "p",     "html": "白鹭洲不算年轻，也不算庞大。最初只是几个人在同一片荒地上瞎盖，后来慢慢有了分工、有了「这个方案先别动工」的规矩，也有了愿意留下来的新面孔。"},
          {"t": "p",     "html": "我们和服务器是<b>协作关系</b>：他们提供地块、权限和信任，我们负责把地方变得好看、好用。组织内部怎么分工、招谁进来、接不接一个项目，都由我们自己决定 —— 这一点常被玩家误会，所以写在最前面。"},
          {"t": "quote", "html": "「我们不追求盖得最多，只追求盖完之后，路过的人愿意停一下。」"}
        ]
      },
      {
        "no": "02", "title": "怎么分工", "note": "三个分组，一条产线。大多数人不止干一样。",
        "roles": [
          {"no": "01", "title": "设计组", "desc": "定方案、出草图、选材质。地形怎么起伏、建筑怎么落位，先把该吵的架吵完，再动手。"},
          {"no": "02", "title": "施工组", "desc": "把方案一格一格砌出来。擅长结构、擅长细节，也擅长在凌晨三点还在调一处楼梯转角。"},
          {"no": "03", "title": "运营组", "desc": "对外沟通、招新、活动和宣传。让做出来的东西被看见，也让新来的人不至于摸不着门。"}
        ]
      },
      {
        "no": "03", "title": "怎么做事", "note": "三条没什么新意、但一直守着的规矩。",
        "blocks": [
          {"t": "lead", "html": "先方案，再施工。方案定了就不折腾。"},
          {"t": "p",    "html": "一个工程开始前，地形、体量、材质、动线都要先定下来。动工之后再改，代价是所有人的时间 —— 所以宁可前期多吵几天。"},
          {"t": "p",    "html": "第二条是<b>交付优先，在线时长不重要</b>。工程有节点，能按约定交东西就行，不查考勤。第三条是<b>不接做不完的活</b>：同时开三个工程，最后三个都半拉子，不如一个一个做完。"},
          {"t": "p",    "html": "这三条写出来很朴素，但真的执行下去，一个组织的气质就出来了。"}
        ]
      },
      {
        "no": "04", "title": "基本情况", "note": "想快速了解的话，看这张表就够了。",
        "facts": [
          {"k": "名称", "v": "白鹭洲"},
          {"k": "隶属", "v": "服务器旗下"},
          {"k": "分组", "v": "设计 / 施工 / 运营"},
          {"k": "成立", "v": "20XX"},
          {"k": "招募", "v": "长期开放"},
          {"k": "联系", "v": "待填（QQ 群 / 表单）"}
        ]
      }
    ]
  }'::jsonb, '关于页：首屏、一览板块、四个章节')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 加入页 ----------
-- 副题和 FAQ 第一、四条按截图抄了你的新文案；FAQ 顺序按截图调成：关系 → 在线 → 建筑 → 招募。
insert into public.settings (key, value, note) values
  ('join', '{
    "kicker": "JOIN",
    "title": "怎么加入",
    "lede": "无论是想加入、合作，还是单纯打个招呼，白鹭洲的门一直开着。",
    "steps": [
      {"no": "01", "title": "报名",     "desc": "填一份很短的报名表：你是谁、会什么、想做什么。五分钟能填完，不用写小作文。"},
      {"no": "02", "title": "交作品",   "desc": "截图、存档、坐标都行，能看出水平就可以。暂时没有作品也没关系，写清楚你想做什么，一样会聊。"},
      {"no": "03", "title": "聊一聊",   "desc": "线上半小时，双向确认：你适不适合这里的节奏，这里适不适合你。比看简历准得多。"},
      {"no": "04", "title": "见习转正", "desc": "跟一个真实工程走完，由项目负责人确认。做完就算自己人，没有额外的仪式。"}
    ],
    "apply": {
      "label": "APPLY",
      "title": "现在报名",
      "desc": "点下面的按钮进群，群公告里有报名表。进群先别急着说话，把公告看完，能少问很多问题。",
      "btn": "进群 / 填表",
      "href": "#",
      "meta": ["群号 / 链接：待填", "报名表：待填", "一般 3 天内回复"]
    },
    "faq_title": "常见问题",
    "faq": [
      {"q": "白鹭洲和TSL是什么关系?", "a": "白鹭洲是TSL里的一个小镇!"},
      {"q": "需要经常在线吗?", "a": "要是有时间就最好的啦~"},
      {"q": "一定要会建筑才能加入吗？", "a": "不一定。会建筑当然好，但我们也需要会做图、会写文案、会剪视频、会组织活动的人。真的什么都还不会，只要有耐心学，见习期就是为这个准备的。"},
      {"q": "招募多久开一次？", "a": "长期开放，没有固定的「招募季」。有名额就聊，没有名额就先把你记下来，下次优先。"}
    ]
  }'::jsonb, '加入页：四步流程、报名卡、常见问题')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 社区页（左右栏文案 + 假数据卡片） ----------
insert into public.settings (key, value, note) values
  ('community', '{
    "kicker": "COMMUNITY",
    "title": "社区",
    "lede": "征集、委托、纪录、工单，加上长一点的复盘和方法。谁在做、做到哪一步、还缺谁，都在这一页。",
    "mine_note": "登录后可以点赞、登记报名、查看自己的分享和工单进度。",
    "feed_hint": "登录后这里会出现你的动态。",
    "daily": {
      "label": "今日小事",
      "name": "把河岸栈道的栏杆补齐，还差 11 段。",
      "left": "35%",
      "right": "剩 2 天",
      "progress": 35
    },
    "recruiting": {
      "label": "正在征集",
      "items": [
        {"title": "【社区征集】下一期建什么？由你定", "meta": "剩余 14 天", "people": "38 人参与"},
        {"title": "冬日灯会 · 灯笼样式征集", "meta": "剩余 9 天", "people": "12 人参与"}
      ]
    },
    "hiring": {
      "label": "正在找人",
      "items": [
        {"group": "施工组", "note": "会搭架子，能来周末两天", "count": "缺 2 人"},
        {"group": "设计组", "note": "能做地形，有作品", "count": "缺 1 人"},
        {"group": "运营组", "note": "会剪视频优先", "count": "缺 1 人"}
      ],
      "link": "全部招新 →"
    },
    "ai": { "label": "社区里的 AI 伙伴", "name": "露屿", "desc": "回答问题、查历史沿革" },
    "hot": { "label": "今日热议", "text": "「灯会办完就拆，值得吗？」", "meta": "11 条评论 · 3 小时前" },
    "contrib": {
      "title": "想在这里写点东西？",
      "desc": "文章是共用的：工程复盘、方法、记录、乃至一次失败的尝试，都可以写。写好后交给运营组，或者直接在群里丢初稿。署名用你的游戏 ID，分组会自动带上。",
      "link": "加入我们 →"
    }
  }'::jsonb, '社区页：左右栏卡片文案（征集 / 找人 / 热议 / 今日小事）')
on conflict (key) do nothing;

-- ---------- 历史页 ----------
insert into public.settings (key, value, note) values
  ('history', '{
    "kicker": "TIMELINE",
    "title": "小镇的历史",
    "lede": "一笔一画，皆是用过的时光。"
  }'::jsonb, '历史页首屏')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 成果页 ----------
-- 副题按截图原样抄的「日日日夜夜」，工具条备注你清空了（留空字符串）
insert into public.settings (key, value, note) values
  ('works', '{
    "kicker": "WORKS",
    "title": "白鹭的成绩",
    "lede": "日日日夜夜，汗水心血。",
    "note": ""
  }'::jsonb, '成果页首屏与工具条备注')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 活动页 ----------
insert into public.settings (key, value, note) values
  ('events', '{
    "kicker": "EVENTS",
    "title": "活动",
    "lede": "活动 or 比赛"
  }'::jsonb, '活动页首屏')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 成员页 ----------
-- 用合并更新：你已经改过的 members 内容不会被覆盖，只补 titles / count_format 两个新组。
insert into public.settings (key, value, note) values
  ('members', '{
    "kicker": "MEMBERS",
    "title": "成员",
    "lede": "白鹭的可爱宝宝们",
    "titles": {
      "core": "管理层",
      "team": "成员",
      "thanks": "特别鸣谢"
    },
    "count_format": {
      "core": "{n} 人",
      "team": "{n} 人 · 还差你",
      "thanks": "{n} 位"
    },
    "notes": {
      "core":   "管理层不管进度，管的是出了问题谁去答话。多数说完就算数。",
      "team":   "按加入时间排，分组只是主要归属，实际经常串着干。",
      "thanks": "这些人不在名单里，但这块地上有几样东西是他们的。"
    }
  }'::jsonb, '成员页首屏、分组标题、人数写法与各分组说明')
on conflict (key) do update set value = public.settings.value || excluded.value;

-- ---------- 机器坐标页 / 成员页的群务选举段 ----------
-- 这两组是后来加的页面。缺了它们，后台「站点文案」里会显示「没法编辑」。
-- 用 do nothing：你要是已经在后台改过措辞，重跑这个文件不会覆盖。
insert into public.settings (key, value, note) values
  ('machines', '{
    "kicker": "MACHINES",
    "title": "机器坐标",
    "lede": "常用的机器都在这儿。坐标点一下就能复制，粘到游戏里直接传送。",
    "note": "机器是大家共用的，用完把箱子清一下，别把别人的东西揣走。"
  }'::jsonb, '机器坐标页：首屏与提示'),
  ('election', '{
    "title": "群务选举",
    "lede": "每个月重新选一次，谁在什么位置、负责什么，都写在这一段。",
    "rule": "每月 1 日重新选举，名单当天更新。",
    "empty": "每月 1 日换选，名单由管理员在后台「群务选举」里更新。"
  }'::jsonb, '成员页 · 群务选举段落')
on conflict (key) do nothing;

-- ---------- 做完检查 ----------
-- select key, jsonb_object_keys(value) from public.settings order by key;
