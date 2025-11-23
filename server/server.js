import {transformAsync} from '@babel/core';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

import {matchRoute} from '../core/router/matcher.js';
import {scanAppDir} from '../core/router/scan.js';
import {renderRoute} from '../core/ssr/render.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_DIR = path.resolve(process.cwd(), 'app');
const CLIENT_DIR = path.resolve(process.cwd(), 'client');
const CORE_DIR = path.resolve(process.cwd(), 'core');

const app = express();

const transformCache = new Map();

function getFileHash(filePath) {
  const stats = fs.statSync(filePath);
  return `${stats.mtime.getTime()}-${stats.size}`;
}

app.use(express.static(path.resolve(process.cwd(), 'public')));
app.use('/core', express.static(CORE_DIR));

app.get('/client/:file', (req, res) => {
  const filePath = path.join(CLIENT_DIR, req.params.file);
  if (!fs.existsSync(filePath)) return res.status(404).send('Not Found');

  try {
    const fileHash = getFileHash(filePath);
    const cacheKey = `client:${req.params.file}:${fileHash}`;

    if (!transformCache.has(cacheKey)) {
      const code = fs.readFileSync(filePath, 'utf-8');
      transformCache.set(cacheKey, code);
    }

    res.type('application/javascript').send(transformCache.get(cacheKey));
  } catch (err) {
    console.error(err);
    res.status(500).send(err.toString());
  }
});

app.get('/app/*/page.js', async (req, res) => {
  const relative = req.path.replace(/^\/app\//, '').replace(/\.js$/, '.jsx');
  const filePath = path.join(APP_DIR, relative);
  if (!fs.existsSync(filePath)) return res.status(404).send('Not Found');

  try {
    const fileHash = getFileHash(filePath);
    const cacheKey = `app:${relative}:${fileHash}`;

    if (!transformCache.has(cacheKey)) {
      console.log(`[Transform] ${relative}`);  
      const code = fs.readFileSync(filePath, 'utf-8');
      const result = await transformAsync(code, {
        presets: [
          ['@babel/preset-env', {targets: {esmodules: true}, modules: false}]
        ],
        plugins: [[
          '@babel/plugin-transform-react-jsx',
          {pragma: 'createElement', pragmaFrag: 'Fragment'}
        ]],
        filename: filePath,
        sourceMaps: 'inline',
        sourceType: 'module',
      });
      transformCache.set(cacheKey, result.code);
    }

    res.type('application/javascript').send(transformCache.get(cacheKey));
  } catch (err) {
    console.error(err);
    res.status(500).send(err.toString());
  }
});

let routeTree = scanAppDir(APP_DIR);
let lastScan = Date.now();

setInterval(() => {
  routeTree = scanAppDir(APP_DIR);
  lastScan = Date.now();
  console.log(
      `[Route] Rescanned at ${new Date(lastScan).toLocaleTimeString()}`);
}, 5000);

app.get('*', async (req, res) => {
  try {
    const matched = matchRoute(routeTree, req.path);
    if (!matched) return res.status(404).send('Not Found');

    const html = await renderRoute(matched.node, matched.params);
    res.send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.listen(3000, () => {
  console.log('🚀 mini-next running: http://localhost:3000');
  console.log('📦 Transform cache enabled');
  console.log('🔄 Hot reload: watching app directory');
});