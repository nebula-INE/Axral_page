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
  assert.match(resourcesPage, /VO-SE_PRO_Win\.exe/);
  assert.match(resourcesPage, /VO-SE_PRO_Mac\.zip/);
  assert.match(resourcesPage, /VO-SE_PRO_Linux_assemble\.sh/);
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

const mobileNavigationPaths = [
  "newsroom.html",
  "products/vo-se-vocal/resources.html",
  "products/axral-inkvector/index.html",
  "products/axral-mini-ai/index.html",
  "products/vo-se-cut-studio/index.html",
  "products/world-editor/index.html",
];

test("secondary pages expose a working mobile navigation menu", () => {
  for (const relativePage of mobileNavigationPaths) {
    const pagePath = path.join(root, relativePage);
    const html = fs.readFileSync(pagePath, "utf8");
    const panelStart = html.indexOf('<nav class="mobile-menu-panel"');
    const panelEnd = html.indexOf("</nav>", panelStart);
    assert.ok(panelStart >= 0 && panelEnd > panelStart, relativePage + " should include a mobile navigation panel");
    assert.ok(html.includes('<details class="mobile-menu">'), relativePage + " should use a native disclosure menu");
    assert.ok(html.includes("@media(max-width:"), relativePage + " should scope the menu to mobile layouts");

    const panel = html.slice(panelStart, panelEnd);
    const hrefs = [...panel.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    assert.ok(hrefs.some((href) => href.includes("#products")), relativePage + " should link to products");
    assert.ok(hrefs.some((href) => href.includes("newsroom.html")), relativePage + " should link to Newsroom");

    for (const href of hrefs) {
      if (/^(?:https?:|mailto:|tel:|javascript:)/i.test(href)) continue;
      const [relativeFile, anchor] = href.split("#");
      const targetPath = relativeFile
        ? path.resolve(path.dirname(pagePath), relativeFile)
        : pagePath;
      assert.equal(fs.existsSync(targetPath), true, relativePage + " has missing mobile link: " + href);
      if (anchor) {
        const target = fs.readFileSync(targetPath, "utf8");
        assert.equal(target.includes('id="' + anchor + '"'), true, relativePage + " has missing mobile anchor: " + href);
      }
    }
  }
});

test("main navigation does not expose a separate developer entry", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const navigationStart = html.indexOf('<nav class="nav-links"');
  const navigationEnd = html.indexOf("</nav>", navigationStart);
  assert.ok(navigationStart >= 0 && navigationEnd > navigationStart, "main navigation should exist");
  assert.doesNotMatch(html.slice(navigationStart, navigationEnd), /開発者|>Developer</i);
});


test("homepage content stays visible when JavaScript is unavailable", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.equal(html.includes(".reveal{opacity:1;transform:none;"), true);
  assert.equal(html.includes(".js-reveal-ready .reveal:not(.visible){opacity:0;"), true);
  assert.equal(html.includes("document.body.classList.add('js-reveal-ready')"), true);
});
