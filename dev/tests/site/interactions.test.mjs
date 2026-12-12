import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('交互：后台替换 FAQ 列表后仍能展开', () => {
  const app = read('assets/app.js');
  assert.ok(app.includes("event.target.closest('.faq-q')"), 'FAQ 应使用事件委托');
  assert.ok(app.includes("item.classList.toggle('open', !open)"), 'FAQ 应切换 open');
  assert.ok(!app.includes('dataset.faqBound'), '不应再逐节点绑定 FAQ');
});

test('交互：数据层没跑起来时遮罩仍会揭开', () => {
  const app = read('assets/app.js');
  const data = read('assets/site-data.js');
  assert.ok(data.includes('window.__bzDataStarted = true'), '数据层应暴露启动信号');
  assert.ok(app.includes('window.__bzDataStarted'), '保险丝应检查数据层启动信号');
  assert.ok(app.includes("script[src*=\"site-data.js\"]"), '保险丝应识别数据页');
  assert.ok(data.includes('.finally(() => {'), '数据层出错也要收尾揭幕');
});

test('交互：进场动画卡住时强制显示内容', () => {
  const app = read('assets/app.js');
  const copy = read('assets/site-copy.js');
  for (const src of [app, copy]) {
    assert.ok(src.includes("style.animation = 'none'"), '兜底应关掉卡住的动画');
    assert.ok(src.includes("style.opacity = '1'"), '兜底应把内容设为可见');
  }
});
