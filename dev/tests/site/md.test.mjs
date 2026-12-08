import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = {};
await import('../../../assets/md.js');
const md = globalThis.window.BZmd;

test('md：危险链接协议被降级为纯文本', () => {
  const html = md.html('[点我](javascript:alert(1))');
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('<a '));
  assert.ok(html.includes('点我'));
});

test('md：危险图片协议不输出 img', () => {
  const html = md.html('![图](data:image/svg+xml;base64,PHN2Zz4=)');
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('src="data:'));
  assert.ok(!html.includes('data:image'));
});

test('md：正常链接保留并补 noreferrer', () => {
  const html = md.html('[白鹭洲](https://bailuzhou.top/)');
  assert.ok(html.includes('href="https://bailuzhou.top/"'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
});

test('md：原始 HTML 被转义', () => {
  const html = md.html('<script>alert(1)</script>');
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
