"use strict";

const CATEGORIES = new Set(["Company", "Product", "Update", "Event", "Media"]);
const PUBLISHED_VALUE = "公開（レビュー後に反映）";

function stripOuterMarkdownFence(value) {
  const text = String(value || "").replace(/\r\n?/g, "\n").trim();
  const match = text.match(/^\x60{3}(?:markdown|md)?[ \t]*\n([\s\S]*?)\n\x60{3}[ \t]*$/i);
  return (match ? match[1] : text).trim();
}

function readIssueField(body, label) {
  const lines = String(body || "").replace(/\r\n?/g, "\n").split("\n");
  const heading = "### " + label;
  const start = lines.findIndex(line => line.trim() === heading);
  if (start < 0) return "";

  const valueLines = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^###\s+/.test(lines[index].trim())) break;
    valueLines.push(lines[index]);
  }

  const value = stripOuterMarkdownFence(valueLines.join("\n"));
  if (/^(?:_No response_|No response)$/i.test(value)) return "";
  return value;
}

function parseMarkdownBlocks(markdown) {
  const source = stripOuterMarkdownFence(markdown);
  const lines = source.split("\n");
  const blocks = [];
  let mode = "paragraph";
  let paragraph = [];
  let listItems = [];
  let quoteLines = [];
  let inCodeFence = false;

  const flush = () => {
    if (mode === "paragraph" && paragraph.length) {
      const text = paragraph.join("\n").trim();
      if (text) blocks.push({ type: "paragraph", text });
    } else if (mode === "list" && listItems.length) {
      blocks.push({ type: "list", items: listItems.slice() });
    } else if (mode === "quote" && quoteLines.length) {
      const text = quoteLines.join("\n").trim();
      if (text) blocks.push({ type: "quote", text });
    }
    paragraph = [];
    listItems = [];
    quoteLines = [];
    mode = "paragraph";
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^\x60{3}/.test(line)) {
      flush();
      inCodeFence = !inCodeFence;
      continue;
    }

    if (inCodeFence) {
      if (mode !== "paragraph") flush();
      mode = "paragraph";
      paragraph.push(rawLine);
      continue;
    }

    if (!line || /^---+$/.test(line)) {
      flush();
      continue;
    }

    const heading = line.match(/^#{2,6}\s+(.+)$/);
    if (heading) {
      flush();
      blocks.push({ type: "heading", text: heading[1].trim() });
      continue;
    }

    const bullet = line.match(/^[-*+]\s+(.+)$/);
    if (bullet) {
      if (mode !== "list") flush();
      mode = "list";
      listItems.push(bullet[1].trim());
      continue;
    }

    if (/^>\s?/.test(line)) {
      if (mode !== "quote") flush();
      mode = "quote";
      quoteLines.push(line.replace(/^>\s?/, ""));
      continue;
    }

    if (mode !== "paragraph") flush();
    mode = "paragraph";
    paragraph.push(rawLine);
  }

  flush();
  if (inCodeFence) throw new Error("本文のコードフェンスが閉じられていません。");
  return blocks;
}

function parseIssueBody(body, issueNumber) {
  if (!Number.isInteger(issueNumber) || issueNumber < 1) {
    throw new Error("Issue番号が不正です。");
  }

  const title = readIssueField(body, "記事タイトル").replace(/\s+/g, " ").trim();
  const date = readIssueField(body, "掲載日");
  const category = readIssueField(body, "カテゴリ");
  const summary = readIssueField(body, "概要").replace(/\s+/g, " ").trim();
  const products = readIssueField(body, "対象プロダクト");
  const tags = readIssueField(body, "タグ");
  const markdown = readIssueField(body, "本文");
  const publish = readIssueField(body, "公開設定");

  if (!title || !summary || !markdown) {
    throw new Error("記事タイトル・概要・本文は必須です。");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("掲載日は YYYY-MM-DD 形式で入力してください。");
  }
  const parsedDate = new Date(date + "T00:00:00.000Z");
  if (Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error("掲載日が実在する日付ではありません。");
  }

  if (!CATEGORIES.has(category)) throw new Error("カテゴリが不正です。");
  if (publish !== PUBLISHED_VALUE && publish !== "下書き") {
    throw new Error("公開設定は「下書き」または「公開（レビュー後に反映）」を選択してください。");
  }

  const splitCsv = value => value.split(",").map(item => item.trim()).filter(Boolean);
  const blocks = parseMarkdownBlocks(markdown);
  if (!blocks.length) throw new Error("本文に表示できる内容がありません。");

  return {
    id: "news-" + date + "-" + issueNumber,
    date,
    category,
    title,
    summary,
    products: splitCsv(products),
    tags: splitCsv(tags),
    published: publish === PUBLISHED_VALUE,
    body: blocks
  };
}

module.exports = {
  parseIssueBody,
  parseMarkdownBlocks,
  readIssueField,
  stripOuterMarkdownFence
};
