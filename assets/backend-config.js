/* ============================================================
   站点后端连接信息
   这两个值来自 Supabase 项目的 Settings → API。
   anon key 是公开密钥，可以放在前端，安全边界由数据库的 RLS 规则把守。
   如果留空，站点会自动退回纯静态模式（后台也会提示未配置）。
   ============================================================ */
window.BAILUZHOU_BACKEND = {
  url: "https://uunkxpdefnwvdhtfngvt.supabase.co",
  anonKey: "sb_publishable_BfqcDYrqOLAQ3zj6GQQxvA_g9bt-KT5",
};
