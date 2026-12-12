"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const productPath = path.join(root, "products", "vo-se-vocal", "index.html");
const resourcesPath = path.join(root, "products", "vo-se-vocal", "resources.html");
const productPage = fs.readFileSync(productPath, "utf8");
const resourcesPage = fs.readFileSync(resourcesPath, "utf8");

test("product detail keeps GitHub destinations behind the internal resources page", () => {
  assert.equal(productPage.includes("github.com/"), false);
  assert.match(productPage, /href="resources\.html"/);
  assert.match(productPage, /href="resources\.html#downloads"/);
  assert.match(productPage, /href="resources\.html#development"/);
  assert.match(productPage, /href="resources\.html#support"/);
});

test("resource page exposes the release and support destinations", () => {
  for (const id of ["downloads", "development", "support"]) {
    assert.equal(resourcesPage.includes('id="' + id + '"'), true);
  }
  assert.match(resourcesPage, /VO-SE_vocal_Win\.exe/);
  assert.match(resourcesPage, /VO-SE_vocal_Mac_AppleSilicon\.dmg/);
  assert.match(resourcesPage, /VO-SE_vocal_Mac_Intel\.dmg/);
  assert.match(resourcesPage, /VO-SE_vocal_Linux_x86_64/);
  assert.match(resourcesPage, /vo-se-vocal_amd64\.deb/);
  assert.match(resourcesPage, /2026年8月18日/);
});

test("local links on the product page resolve to files or existing page anchors", () => {
  const hrefs = [...productPage.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  for (const href of hrefs) {
    if (/^(?:https?:|mailto:|tel:|javascript:)/i.test(href)) continue;
    const pieces = href.split("#");
    const relativeFile = pieces[0];
    const anchor = pieces[1];
    const targetPath = relativeFile
      ? path.resolve(path.dirname(productPath), relativeFile)
      : productPath;
    assert.equal(fs.existsSync(targetPath), true, "Missing local target for " + href);
    if (anchor) {
      const target = fs.readFileSync(targetPath, "utf8");
      assert.equal(target.includes('id="' + anchor + '"'), true, "Missing anchor for " + href);
    }
  }
});

test("product page no longer claims that no release assets are available", () => {
  assert.doesNotMatch(productPage, /Releasesに配布ファイルはありません|ダウンロード用ファイルは登録されていません/);
});
