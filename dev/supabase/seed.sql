-- ============================================================
-- 白鹭洲 · 把现有内容灌进数据库
-- 在 Supabase SQL Editor 里，schema.sql 执行完之后再粘这一段。
-- 可以重复执行：已经存在的 slug 不会重复插入。
-- ============================================================

begin;

-- 成员
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 A', 'A', '设计组', '20XX', '负责主城与河岸的方案。对比例和屋顶高度有执念。', 0);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 B', 'B', '施工组', '20XX', '手最稳的那个。图纸给他，基本不用再问第二遍。', 10);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 C', 'C', '运营组', '20XX', '对外沟通、招新、活动。群里的消息大多是他发的。', 20);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 D', 'D', '施工组', '20XX', '专攻细节：楼梯、栏杆、窗框。一个转角能调一晚上。', 30);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 E', 'E', '设计组', '20XX', '景观出身。地形、植被、水系基本都是他起的头。', 40);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 F', 'F', '运营组', '20XX', '管活动和宣传。灯会那套布景是他一个人搭的。', 50);
insert into public.members (name, initial, group_name, since, note, sort) values ('成员 G', 'G', '见习', '20XX', '刚进来的新人。还在跟着工程熟悉流程。', 60);
insert into public.members (name, initial, group_name, since, note, sort) values ('还差你', '+', '长期开放', null, '不看简历看作品。什么都没做过也可以先聊聊想法。', 70);

-- 成果
insert into public.works (title, category, glyph, description, year, sort) values ('主城河岸 · 一期', 'build', '洲', '改动最大的一块：重做了地形、驳岸和一条穿过老城的步道。', '20XX', 0);
insert into public.works (title, category, glyph, description, year, sort) values ('湿地栈道', 'land', '汀', '沿着浅水铺的一条木栈道，拐了七次弯，为了不砍掉一棵树。', '20XX', 10);
insert into public.works (title, category, glyph, description, year, sort) values ('港区仓库群', 'build', '渡', '一组联排仓库，屋顶高度故意做得参差，从水上看才有层次。', '20XX', 20);
insert into public.works (title, category, glyph, description, year, sort) values ('中秋灯会场景', 'event', '灯', '一次性布景，七天拆掉。灯笼是真的用方块一盏一盏做出来的。', '20XX', 30);
insert into public.works (title, category, glyph, description, year, sort) values ('山脊观景台', 'land', '岭', '整座山的等高线重画了一遍，只为了让那个转角正好看到日落。', '20XX', 40);
insert into public.works (title, category, glyph, description, year, sort) values ('车站与轨道', 'build', '驿', '连外部的交通节点。站房改过三版，最后选了最矮的那一版。', '20XX', 50);

-- 活动
insert into public.events (title, event_date, description, sort) values ('冬日灯会 · 筹备中', '2026.12.20', '在河岸搭一条灯廊，从码头一直挂到主城广场。布景已经开始做，缺人手。', 0);
insert into public.events (title, event_date, description, sort) values ('河岸清理与补种', '2026.11.15', '把河岸一带的杂树清掉，补种了两排柳。顺手修了塌掉的一段驳岸。', 10);
insert into public.events (title, event_date, description, sort) values ('中秋灯会', '2026.10.01', '七天的一次性布景。灯笼是手工一盏一盏做的，拆的时候有点舍不得。', 20);
insert into public.events (title, event_date, description, sort) values ('主城开放日', '2026.09.12', '对外开放一天，带人逛主城和河岸，讲讲每一块是怎么定下来的。', 30);
insert into public.events (title, event_date, description, sort) values ('招新宣讲', '2026.08.03', '第一次公开讲我们在做什么、要什么样的人。来了二十多个，最后留下三个。', 40);

-- 历史
insert into public.history_items (year, title, description, sort) values ('20XX', '第一批地基', '最开始只有一块平地和几个人。选址没有太多讲究：靠水、背风、离出生点不太远。第一批房子盖得很糙，但把路网定了下来 —— 后来的主城基本沿着这几条路长。', 0);
insert into public.history_items (year, title, description, sort) values ('20XX', '主城立起来', '主城是这个镇子第一次「集体作业」。规划、分区、材质统一，都在这时候定下来。也是从这一版开始，才有了「先出方案再动工」的规矩 —— 因为返工的代价实在太大。', 10);
insert into public.history_items (year, title, description, sort) values ('20XX', '河岸与港区', '主城装不下了，就往水边去。河岸修了驳岸和步道，港区做了一组联排仓库。这一段是整个镇子气质变化最大的时期：从「够住」变成了「好看」。', 20);
insert into public.history_items (year, title, description, sort) values ('20XX', '留白的地方', '现在镇子不再急着往外扩。剩下的地块大部分留着，等一个真正想盖的东西出现。我们不想为了填满而填满。', 30);

-- 社区帖子
insert into public.posts (title, body, author_name, author_group, category, pinned, status) values ('【社区征集】下一期建什么？由你定', '最近收到不少反馈：主城之外该有一处不一样的地方。我们整理了五个方向，投票最高的那个会排进下个季度。文末还可以补一句你自己想要的东西。', '成员 A', '设计组', 'explore', true, 'published');
insert into public.posts (title, body, author_name, author_group, category, pinned, status) values ('要不要开放外部存档导入？', '有人问能不能把自己以前盖的房子搬进来。技术上可行，但会牵扯地块分配和风格统一。想听听大家的意见，这周汇总一次。', '成员 C', '运营组', 'create', false, 'published');
insert into public.posts (title, body, author_name, author_group, category, pinned, status) values ('纪录 · 主城河岸一期完工', '历时三周，驳岸、栈道、三处平台全部收尾。这一段改了三版，最终版把整齐留给需要停留的地方。', '成员 B', '施工组', 'build', false, 'published');

-- 文章
insert into public.articles (slug, title, kind, excerpt, body, author_name, author_group, read_minutes, published_on, status) values ('how-we-pick', '我们怎么挑人', 'method', '不看作品完成度，看他在作品上花了多少心思。这两件事经常不是一回事。', '每次招新都有人问：要达到什么水平才能进？我们其实没有一条线。

看作品的时候，我们不太看完成度。一个盖了一半的院子，如果每一处转角都想过，比一座规规矩矩的大宅更让人想聊两句。

## 我们看三件事

- 有没有自己的想法 —— 而不是照着教程复刻
- 有没有耐心 —— 细节有没有收干净
- 能不能说清楚 —— 讲得出为什么这么做

## 不太在乎的

在线时长、等级、装备、会不会用某个软件。这些都能补，前面那三样补起来很慢。

所以报名表里那句「你想做什么」，比作品截图更重要。写得出这句话的人，通常是真想做事的人。', '成员 C', '运营组', 3, '2026-10-22', 'published') on conflict (slug) do nothing;
insert into public.articles (slug, title, kind, excerpt, body, author_name, author_group, read_minutes, published_on, status) values ('notice-lantern', '冬日灯会开始布景，缺人手', 'notice', '河岸灯廊从码头挂到主城广场。周末两天集中施工，会搭架子的优先。', '冬日灯会的布景今天开始进场，地点在河岸码头到主城广场这一段。目标是沿河挂一条灯廊，中间放三个可以坐下来的节点。

## 需要什么

- 会搭架子的人：主线骨架还差一半，最好这两天能来
- 能做灯的人：灯笼是手工做的，一盏大概二十分钟
- 能跑腿的人：材料要有人从仓库搬过去

## 时间

这周六、周日两天集中做，晚上八点开始，做到没人为止。来不了全程也没关系，来两小时也是帮忙。

> 「灯会办完就拆，但做的时候别糊弄 —— 会有人专门来看的。」

想来的在群里说一声，或者直接到河岸码头找运营组。', '成员 C', '运营组', 2, '2026-11-28', 'published') on conflict (slug) do nothing;
insert into public.articles (slug, title, kind, excerpt, body, author_name, author_group, read_minutes, published_on, status) values ('notice-recruit', '长期开放招募', 'note', '不看简历看作品，没作品也可以先聊想法。报名入口在「加入」页。', '白鹭洲长期开放招募，没有固定的「招募季」：有名额就聊，没有名额就先记下来，下次优先。

## 流程

报名 → 交作品 → 聊一聊 → 见习转正。四步，没有笔试，也不看你在线多少小时。

## 不在意的

等级、装备、会不会用某个软件、有没有做过大工程。这些都能补。

## 在意的

你想做什么，以及你愿不愿意把它做完。报名表里那句话比作品截图更重要。

入口在 加入 页。', '运营组', '运营组', 1, '2026-11-20', 'published') on conflict (slug) do nothing;
insert into public.articles (slug, title, kind, excerpt, body, author_name, author_group, read_minutes, published_on, status) values ('riverbank-retro', '河岸改造复盘：三次推翻', 'retro', '同一段驳岸改了三版。第一版太整齐，第二版太野，第三版才算对上这片水。', '河岸这一段大概两百格长，是整个镇子里改得最多的地方。前后三版，每一版都以为自己是最终版。

## 第一版：太整齐

用石砖铺了一条笔直的驳岸，等距的栏杆，对称的台阶。做完远看很气派，走近了像一段防洪堤 —— 干净，但没有一处让人想停下来。

## 第二版：太野

推翻重来，改成自然岸线：乱石、芦苇、歪着长的树。这次有野趣了，但问题也明显 —— 没法走。人只能站在远处看，进不去的地方再美也只是一个背景板。

## 第三版：对上这片水

最后这版是把前两版各取一半：主体还是自然岸线，但在几个转弯处插了木栈道和平台，人可以走下去、坐下来。整齐只留在人需要停留的地方。

> 「好看的岸线是给人看的，好用的岸线是让人待得住的。」

这一版没有再改。不是因为完美，是因为每次路过都还想多站一会儿 —— 对我们来说，这就算过关了。', '成员 B', '施工组', 5, '2026-11-10', 'published') on conflict (slug) do nothing;
insert into public.articles (slug, title, kind, excerpt, body, author_name, author_group, read_minutes, published_on, status) values ('scheme-first', '为什么我们坚持「先方案再施工」', 'retro', '返工的代价不是时间，是所有人的耐心。这条规矩是被一次失败的工程逼出来的。', '这条规矩不是一开始就有的。刚建镇那阵子，谁想到什么就动手，边盖边改，效率看起来很高。

转折是主城的第一次扩建。当时为了让一片广场快点成形，方案只画了个大概就上了。结果盖到一半发现排水没地方走，地基高度也不对，前面做完的部分全部推翻。那一次返工花了整个工程三倍的时间。

更麻烦的不是时间。是有人连着两周在做无用功，做完被告知要拆掉 —— 那种消耗，比赶工更伤人。

## 现在的做法

动工之前，方案要过三样东西：地形、体量、材质。三样都定了才开工，任何一样没定就继续吵。

听起来很慢，但实际更快：前期多花两天，后期少返三次工。

> 「方案阶段吵得越凶，施工阶段越安静。」

## 例外

也有不做方案的时候：临时布景、一次性活动、纯粹试手感的实验。这些本来就要拆，返工成本接近于零。

所以这条规矩准确的版本是：凡是要留下来的东西，先把方案定死。', '成员 A', '设计组', 4, '2026-11-28', 'published') on conflict (slug) do nothing;

-- 帖子上的示例数字与发布时间（换真实数据时删掉这几行）
update public.posts set likes=10, comments=5, views=257, created_at=now()-interval '17 hours'
  where title like '【社区征集】%';
update public.posts set likes=23, comments=11, views=96, created_at=now()-interval '3 hours'
  where title = '要不要开放外部存档导入？';
update public.posts set likes=41, comments=8, views=381, created_at=now()-interval '1 day'
  where title = '纪录 · 主城河岸一期完工';

commit;

-- 灌完检查：
-- select (select count(*) from members) as 成员,
--        (select count(*) from works) as 成果,
--        (select count(*) from events) as 活动,
--        (select count(*) from articles) as 文章,
--        (select count(*) from posts) as 帖子;
