import * as babel from '@babel/core';
import fs from 'fs/promises';
import path from 'path';
import { createElement } from '../jsx/createElement.js';

globalThis.createElement = createElement;

export async function loadComponent(file) {
  const code = await fs.readFile(file, 'utf-8');

  if (code.startsWith('"use client"')) {
    return { type: 'client', path: file };
  }

  // 서버에서는 CommonJS 변환 필요
  const { code: transpiled } = await babel.transformAsync(code, {
    filename: path.basename(file),
    presets: [['@babel/preset-react', { runtime: 'automatic' }]],
    plugins: [
      ['@babel/plugin-transform-modules-commonjs', { allowTopLevelThis: true }]
    ]
  });

  const exports = {};
  const module = { exports };
  const wrapped = `(function(exports, module){${transpiled}})(exports, module);`;

  try {
    eval(wrapped);
  } catch (err) {
    console.error('Error while executing transpiled JSX:', file);
    console.error(transpiled);
    throw err;
  }

  return module.exports;
}
