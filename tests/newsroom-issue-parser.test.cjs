"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseIssueBody, parseMarkdownBlocks } = require("../tools/newsroom-issue-parser.cjs");

const tick = "\x60";
const issueBody = [
  "### 記事タイトル",
  "",
  "VO-SE vocal — 歌声制作の新しい可能性を目指して",
  "",
  "### 掲載日",
  "",
  "2026-11-06",
  "",
  "### カテゴリ",
  "",
  "Product",
  "",
  "### 概要",
  "",
  tick + tick + tick + "markdown",
  "新しい歌声制作環境を目指して",
  tick + tick + tick,
  "",
  "### 対象プロダクト",
  "",
  "VO-SE vocal",
  "",
  "### タグ",
  "",
  "VO-SE vocal, Vocal Synthesis, AI, Axral",
  "",
  "### 本文",
  "",
  tick + tick + tick + "markdown",
  "導入文です。",
  "",
  "## 既存の音源資産を大切に",
  "",
  "UTAU音源との互換性を重視します。",
  "",
  "- CV",
  "- VCV",
  "",
  "> 互換性は継続検証中です。",
  tick + tick + tick,
  "",
  "### 公開設定",
  "",
  "公開（レビュー後に反映）"
].join("\n");

test("removes outer markdown fences and parses heading/list/quote blocks", () => {
  const article = parseIssueBody(issueBody, 6);
  assert.equal(article.id, "news-2026-11-06-6");
  assert.equal(article.summary, "新しい歌声制作環境を目指して");
  assert.equal(article.published, true);
  assert.deepEqual(article.body.map(block => block.type), [
    "paragraph", "heading", "paragraph", "list", "quote"
  ]);
  assert.equal(article.body[1].text, "既存の音源資産を大切に");
  assert.deepEqual(article.body[3].items, ["CV", "VCV"]);
  assert.equal(article.body[4].text, "互換性は継続検証中です。");
  assert.equal(JSON.stringify(article).includes(tick + tick + tick), false);
});

test("recognizes headings and lists without blank lines", () => {
  const blocks = parseMarkdownBlocks("導入文です。\n## 見出し\n説明です。\n- A\n- B");
  assert.deepEqual(blocks.map(block => block.type), ["paragraph", "heading", "paragraph", "list"]);
});

test("treats unanswered optional fields as empty arrays", () => {
  const body = issueBody.replace("VO-SE vocal\n\n### タグ", "_No response_\n\n### タグ")
    .replace("VO-SE vocal, Vocal Synthesis, AI, Axral", "_No response_");
  const article = parseIssueBody(body, 8);
  assert.deepEqual(article.products, []);
  assert.deepEqual(article.tags, []);
});

test("rejects impossible dates", () => {
  const body = issueBody.replace("2026-11-06", "2026-02-30");
  assert.throws(() => parseIssueBody(body, 9), /実在する日付/);
});

test("rejects unknown publication values instead of silently treating them as drafts", () => {
  const body = issueBody.replace("公開（レビュー後に反映）", "公開");
  assert.throws(() => parseIssueBody(body, 10), /公開設定/);
});

test("rejects unclosed nested code fences", () => {
  assert.throws(() => parseMarkdownBlocks("説明\n" + tick + tick + tick + "js\nconst x = 1;"), /閉じられていません/);
});
