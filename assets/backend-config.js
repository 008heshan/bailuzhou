/* ============================================================
   站点后端连接信息
   这两个值来自 Supabase 项目的 Settings → API。
   anon key 是公开密钥，可以放在前端，安全边界由数据库的 RLS 规则把守。
   如果留空，站点会自动退回纯静态模式（后台也会提示未配置）。
   ============================================================ */
window.BAILUZHOU_BACKEND = {
  url: "https://uunkxpdefnwvdhtfngvt.supabase.co",
  anonKey: "sb_publishable_BfqcDYrqOLAQ3zj6GQQxvA_g9bt-KT5",
  // Minecraft 服务器状态：只用来在页脚显示在线状态。
  // 在线名单接口开放时，只显示白鹭洲成员，不会列出其他玩家。
  server: { host: "mc.zenoxs.cn", label: "TSL" },
};

/* 文案先动手。
   这份配置在 <head> 里 async 加载，一到手就把 settings 请求发出去；
   site-data.js 跑起来时直接捡现成的结果，省掉「等 JS 下载完再发请求」那一跳。
   后端没配 / 老浏览器没有 fetch 就什么都不做，site-data.js 会自己再发。 */
(function () {
  var c = window.BAILUZHOU_BACKEND;
  if (!c.url || !c.anonKey || !window.fetch) return;
  if (location.pathname.indexOf('/admin') === 0) return; // 后台自己会拉，别重复
  if (location.pathname.indexOf('/help') === 0) return;  // 求助站用不到站点文案
  var cacheKey = 'bz:data:settings?select=key,value';
  var readCache = function () {
    try {
      var raw = localStorage.getItem(cacheKey);
      if (!raw) return null;
      var box = JSON.parse(raw);
      if (!box || typeof box.t !== 'number' || !('d' in box)) return null;
      return { data: box.d, fresh: Date.now() - box.t < 5 * 60 * 1000 };
    } catch (e) {
      return null;
    }
  };
  var writeCache = function (rows) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), d: rows }));
    } catch (e) {
      /* 存不下就只走网络 */
    }
  };

  var network = fetch(c.url.replace(/\/$/, '') + '/rest/v1/settings?select=key,value', {
    headers: { apikey: c.anonKey, Authorization: 'Bearer ' + c.anonKey },
    // 让个道：样式和脚本比这几 KB 文案更要紧，慢网下别抢它们的带宽
    priority: 'low',
  })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rows) {
      if (rows) writeCache(rows);
      return rows;
    })
    .catch(function () { return null; });

  var hit = readCache();
  window.__bzCopyReady = hit && hit.fresh
    ? Promise.resolve(hit.data)
    : network.then(function (rows) { return rows || (hit ? hit.data : null); });
})();
