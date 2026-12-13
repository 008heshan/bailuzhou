/* ============================================================
   白鹭洲 · 小动效库
   ------------------------------------------------------------
   解决的问题：同一个组件，有的地方有动效，有的地方没有。
   比如胶囊选中态——主站导航有滑动的底，求助站的筛选没有。

   用法（不用写 JS）：
     给容器加 data-motion="indicator"，
     里面的 button / a / role=tab 当作选项，
     选中态认 is-on / is-active / aria-selected=true。

   颜色由各站自己的 CSS 变量 --motion-pill 决定，库本身不带主题。
   ============================================================ */
(() => {
  'use strict';

  const ITEM = 'button, a, [role="tab"], [role="menuitem"]';
  const ON = '.is-on, .is-active, [aria-selected="true"], [aria-current="page"]';

  const itemsOf = (group) => Array.from(group.children).filter((el) => el.matches(ITEM));
  const activeOf = (group) => itemsOf(group).find((el) => el.matches(ON)) || null;

  const mount = (group) => {
    if (group.dataset.motionReady) return;
    group.dataset.motionReady = '1';

    const pill = document.createElement('span');
    pill.className = 'motion-pill';
    pill.setAttribute('aria-hidden', 'true');
    group.prepend(pill);
    group.classList.add('is-motion');

    const place = (el, animate) => {
      if (!el) {
        pill.style.opacity = '0';
        return;
      }
      const a = el.getBoundingClientRect();
      const b = group.getBoundingClientRect();
      // 页签所在面板被藏起来时，量到的是 0，别把底块甩到左上角
      if (!a.width && !a.height) {
        pill.style.opacity = '0';
        return;
      }
      if (!animate) pill.style.transition = 'none';
      pill.style.width = a.width + 'px';
      pill.style.height = a.height + 'px';
      pill.style.transform = 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)';
      pill.style.opacity = '1';
      if (!animate) requestAnimationFrame(() => { pill.style.transition = ''; });
    };

    const sync = (animate) => place(activeOf(group), animate);

    // 鼠标在组里移动时，底跟着走；离开就回到当前选中项
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine) {
      group.addEventListener('pointerover', (e) => {
        const el = e.target.closest(ITEM);
        if (el && group.contains(el)) place(el, true);
      });
      group.addEventListener('pointerleave', () => sync(true));
    }

    // 页面脚本用 class 切换选中态时，底要跟上
    const mo = new MutationObserver(() => sync(true));
    mo.observe(group, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-selected', 'aria-current'] });

    // 字体、图片加载完宽度会变
    window.addEventListener('resize', () => sync(false));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => sync(false));
    window.addEventListener('load', () => sync(false));

    // 组所在的页签/面板刚显示出来时重量一次（藏起来时量不到尺寸）
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) sync(false); });
      }).observe(group);
    }

    sync(false);
  };

  const boot = () => {
    document.querySelectorAll('[data-motion="indicator"]').forEach(mount);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.BZMotion = { mount, refresh: boot };
})();
