#!/usr/bin/env node
// Validate Newsroom data before publishing. No dependencies; run with Node.js.
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const file = path.resolve(__dirname, "..", "newsroom-data.js");
const context = { window: {} };
try {
  vm.runInNewContext(fs.readFileSync(file, "utf8"), context, { filename: file });
} catch (error) {
  console.error("[FAIL] newsroom-data.js syntax: " + error.message);
  process.exit(1);
}

const articles = context.window.AXRAL_ARTICLES;
if (!Array.isArray(articles)) {
  console.error("[FAIL] window.AXRAL_ARTICLES must be an array");
  process.exit(1);
}

const errors = [];
const ids = new Set();
const categories = new Set(["Company", "Product", "Update", "Event", "Media"]);
const blockTypes = new Set(["paragraph", "heading", "list", "quote"]);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const hasFence = value => typeof value === "string" && /(^|\n)\s*\x60{3}/.test(value);
const validDate = value => {
  if (!datePattern.test(value || "")) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};
const check = (condition, message) => { if (!condition) errors.push(message); };
const isStringArray = value => Array.isArray(value) &&
  value.every(item => typeof item === "string" && item.trim().length > 0);

articles.forEach((article, index) => {
  const label = "articles[" + index + "]";
  check(article && typeof article === "object", label + ": must be an object");
  if (!article || typeof article !== "object") return;

  check(typeof article.id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.id),
    label + ".id: use lowercase letters/numbers/hyphens");
  if (article.id) {
    check(!ids.has(article.id), label + ".id: duplicate \"" + article.id + "\"");
    ids.add(article.id);
  }

  check(validDate(article.date), label + ".date: invalid real YYYY-MM-DD date");
  check(categories.has(article.category), label + ".category: unsupported value");
  check(typeof article.title === "string" && article.title.trim().length > 0, label + ".title: required");
  check(typeof article.summary === "string" && article.summary.trim().length > 0, label + ".summary: required");
  check(!hasFence(article.title), label + ".title: remove outer Markdown fences");
  check(!hasFence(article.summary), label + ".summary: remove Markdown code fences");
  check(isStringArray(article.products), label + ".products: must contain only non-empty strings");
  check(isStringArray(article.tags), label + ".tags: must contain only non-empty strings");
  check(typeof article.published === "boolean", label + ".published: must be true/false");
  check(Array.isArray(article.body) && article.body.length > 0, label + ".body: at least one block is required");

  (Array.isArray(article.body) ? article.body : []).forEach((block, blockIndex) => {
    const blockLabel = label + ".body[" + blockIndex + "]";
    check(block && blockTypes.has(block.type), blockLabel + ": unsupported block type");
    if (!block || !blockTypes.has(block.type)) return;

    if (block.type === "list") {
      check(Array.isArray(block.items) && block.items.length > 0 &&
        block.items.every(item => typeof item === "string" && item.trim().length > 0),
        blockLabel + ": list needs non-empty string items");
    } else {
      check(typeof block.text === "string" && block.text.trim().length > 0, blockLabel + ": text required");
      check(!hasFence(block.text), blockLabel + ": remove Markdown code fences");
    }
  });
});

if (errors.length) {
  console.error("Newsroom validation failed (" + errors.length + "):\n- " + errors.join("\n- "));
  process.exit(1);
}

const drafts = articles.filter(article => !article.published).length;
console.log("Newsroom OK: " + articles.length + " article(s), " + drafts +
  " draft(s), " + (articles.length - drafts) + " published.");
