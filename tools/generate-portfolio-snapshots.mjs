#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const DOCS_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTFOLIO_REPO = path.join(path.dirname(DOCS_REPO), 'portfolio');
const BUILD_DIR = path.join(DOCS_REPO, 'build');
const OUTPUT_DIR = path.join(PORTFOLIO_REPO, 'src', 'JSON');
const BASE_URL = 'https://docs.bastienbonora.fr';
const ALLOWED_HOSTS = new Set(['docs.bastienbonora.fr', 'docs.hexanibble.fr']);

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body),
  };
}

function isDocPage(url) {
  return url.pathname.startsWith('/docs/')
    && !url.pathname.startsWith('/docs/category/')
    && !url.pathname.startsWith('/docs/tags');
}

async function main() {
  const portfolioScripts = path.join(PORTFOLIO_REPO, 'src', 'javascript');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: `${BASE_URL}/`,
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const failures = [];
  const requestedDocs = new Set();

  function fileForUrl(rawUrl) {
    const url = new URL(rawUrl, `${BASE_URL}/`);
    if (!ALLOWED_HOSTS.has(url.hostname)) {
      throw new Error(`Hôte inattendu : ${url.hostname}`);
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    else if (!path.posix.extname(pathname)) pathname += '/index.html';

    const filePath = path.resolve(BUILD_DIR, `.${pathname}`);
    if (!filePath.startsWith(`${BUILD_DIR}${path.sep}`)) {
      throw new Error(`Chemin hors du build : ${pathname}`);
    }
    return { url, filePath };
  }

  window.AbortController = AbortController;
  window.fetch = async (rawUrl) => {
    let resolved;
    try {
      resolved = fileForUrl(rawUrl);
    } catch (error) {
      failures.push(`${rawUrl} (${error.message})`);
      return response(404, '');
    }

    const { url, filePath } = resolved;
    if (isDocPage(url)) requestedDocs.add(url.href);
    try {
      return response(200, await readFile(filePath, 'utf8'));
    } catch {
      failures.push(url.href);
      return response(404, '');
    }
  };

  try {
    for (const name of ['html.js', 'blogFeed.js', 'docsFeed.js']) {
      const script = await readFile(path.join(portfolioScripts, name), 'utf8');
      window.eval(`${script}\n//# sourceURL=${name}`);
    }

    const rss = await readFile(path.join(BUILD_DIR, 'blog', 'rss.xml'), 'utf8');
    const articles = window.PORTFOLIO_BLOG_FEED.parseFeed(rss);
    if (articles.length === 0) throw new Error('Le flux RSS du build est vide.');

    await window.PORTFOLIO_DOCS_FEED.load();
    const pages = window.PORTFOLIO_DOCS_FEED.items;
    const tree = window.PORTFOLIO_DOCS_FEED.tree;

    if (failures.length > 0) {
      throw new Error(`Fichiers du build illisibles :\n${failures.join('\n')}`);
    }
    if (requestedDocs.size === 0 || pages.length !== requestedDocs.size) {
      throw new Error(`Documentation incomplète : ${pages.length} pages lues pour ${requestedDocs.size} URL dans le sitemap.`);
    }
    if (tree.length === 0) {
      throw new Error('La navigation de la documentation est vide.');
    }

    const generatedAt = new Date().toISOString().slice(0, 10);
    const docsSnapshot = {
      source: `${BASE_URL}/`,
      generatedAt,
      tree,
      pages,
    };
    const articlesSnapshot = {
      source: `${BASE_URL}/blog/rss.xml`,
      generatedAt,
      items: articles,
    };

    await writeFile(path.join(OUTPUT_DIR, 'docs.json'), `${JSON.stringify(docsSnapshot)}\n`);
    await writeFile(path.join(OUTPUT_DIR, 'articles.json'), `${JSON.stringify(articlesSnapshot)}\n`);
    console.log(`Portfolio synchronisé : ${pages.length} pages de documentation et ${articles.length} articles.`);
  } finally {
    window.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
