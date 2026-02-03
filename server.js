const express = require('express');
const puppeteer = require('puppeteer-core');
const { randomUUID } = require('crypto');

const app = express();
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const IMAGE_STORE = new Map();

function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  const token = auth && auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!API_KEY || token !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

const DEFAULT_VIEWPORT = { width: 1200, height: 630 };

app.post('/image', requireAuth, async (req, res) => {
  const { html, css, viewport_width, viewport_height } = req.body || {};
  const rawHtml = typeof html === 'string' ? html.trim() : '';
  if (!rawHtml) {
    return res.status(400).json({ error: 'Missing or invalid "html" in body' });
  }

  const width = viewport_width ? parseInt(viewport_width, 10) : DEFAULT_VIEWPORT.width;
  const height = viewport_height ? parseInt(viewport_height, 10) : DEFAULT_VIEWPORT.height;
  if (Number.isNaN(width) || width < 1 || Number.isNaN(height) || height < 1) {
    return res.status(400).json({ error: 'viewport_width and viewport_height must be positive numbers' });
  }

  const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8">${
    css ? `<style>${css}</style>` : ''
  }</head><body>${rawHtml}</body></html>`;

  let browser;
  try {
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || null;
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    await page.setViewport({
      width: Math.min(width, 4096),
      height: Math.min(height, 4096),
      deviceScaleFactor: 1,
    });
    await page.setContent(fullHtml, { waitUntil: 'networkidle0', timeout: 10000 });
    const buffer = await page.screenshot({ type: 'png' });
    await browser.close();

    const id = randomUUID();
    IMAGE_STORE.set(id, buffer);
    const url = `${BASE_URL}/images/${id}.png`;
    return res.json({ url });
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    console.error(err);
    return res.status(500).json({ error: 'Failed to generate image' });
  }
});

app.get('/images/:id', (req, res) => {
  const id = req.params.id.replace(/\.png$/i, '');
  const buffer = IMAGE_STORE.get(id);
  if (!buffer) return res.status(404).send('Not found');
  res.writeHead(200, {
    'Content-Type': 'image/png',
    'Content-Length': buffer.length,
  });
  res.end(buffer);
});

app.listen(PORT, () => {
  console.log(`htmltoimage listening on port ${PORT}`);
});
