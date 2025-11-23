# Babel과 트랜스파일링

## 개요

Babel은 최신 JavaScript/JSX 코드를 구버전 브라우저에서도 실행 가능한 코드로 변환하는 트랜스파일러다. Mini Next.js에서는 JSX를 JavaScript로 변환하고, 서버/클라이언트 환경에 맞게 모듈 시스템을 조정하는 데 사용한다.

---

## JSX → JavaScript 변환

### JSX 문법

```jsx
// JSX 코드
function Hello({ name }) {
  return (
    <div className="greeting">
      <h1>Hello, {name}!</h1>
      <button onClick={() => alert('Hi')}>
        Click me
      </button>
    </div>
  );
}
```

### Babel 변환 결과

```javascript
// 변환된 JavaScript
function Hello({ name }) {
  return createElement(
    'div',
    { className: 'greeting' },
    createElement('h1', null, 'Hello, ', name, '!'),
    createElement(
      'button',
      { onClick: () => alert('Hi') },
      'Click me'
    )
  );
}
```

### 변환 과정

```
1. Parsing: JSX → AST (Abstract Syntax Tree)
2. Transformation: AST 노드 변환
3. Generation: AST → JavaScript 코드
```

---

## Babel 설정

### Mini Next.js의 설정

```javascript
// babel.config.cjs
module.exports = {
  presets: [
    [
      "@babel/preset-env",
      {
        targets: { esmodules: false },
        modules: false  // ESM 유지
      }
    ]
  ],
  plugins: [
    [
      "@babel/plugin-transform-react-jsx",
      {
        pragma: "createElement",     // React.createElement 대신
        pragmaFrag: "Fragment"       // React.Fragment 대신
      }
    ]
  ]
};
```

### Preset vs Plugin

**Preset**: 여러 Plugin의 묶음
```javascript
"@babel/preset-env"
= @babel/plugin-transform-arrow-functions
+ @babel/plugin-transform-classes
+ @babel/plugin-transform-destructuring
+ ... (수십 개)
```

**Plugin**: 개별 변환 규칙
```javascript
"@babel/plugin-transform-react-jsx"
= JSX 문법만 변환
```

---

## CommonJS vs ESM

### ESM (ES Modules)

```javascript
// 표준 모듈 시스템
import React from 'react';
import { useState } from 'react';

export default function Component() {}
export { helper };
```

**특징**:
- 브라우저 native 지원
- 정적 분석 가능 (Tree shaking)
- 비동기 로딩

### CommonJS

```javascript
// Node.js 전통 방식
const React = require('react');
const { useState } = require('react');

module.exports = Component;
module.exports.helper = helper;
```

**특징**:
- Node.js 기본 시스템
- 동적 로딩 가능
- 동기적 실행

---

## 서버/클라이언트 빌드 분기

### 서버 환경 (CommonJS)

```javascript
// load.js
const { code: transpiled } = await babel.transformAsync(code, {
  presets: [['@babel/preset-react', { runtime: 'automatic' }]],
  plugins: [[
    '@babel/plugin-transform-modules-commonjs',
    { allowTopLevelThis: true }
  ]]
});

// 변환 결과
"use strict";
const { createElement } = require('./createElement');

function Component() {
  return createElement("div", null, "Hello");
}

module.exports = { default: Component };
```

**왜 CommonJS?**
- Node.js에서 `eval()`로 즉시 실행
- `module.exports`로 컴포넌트 추출

### 클라이언트 환경 (ESM)

```javascript
// server.js
const result = await transformAsync(code, {
  presets: [[
    '@babel/preset-env',
    {
      targets: { esmodules: true },
      modules: false  // ESM 유지
    }
  ]],
  plugins: [[
    '@babel/plugin-transform-react-jsx',
    { pragma: 'createElement' }
  ]]
});

// 변환 결과
import { createElement } from '/core/jsx/createElement.js';

function Component() {
  return createElement("div", null, "Hello");
}

export default Component;
```

**왜 ESM?**
- 브라우저 native `import` 지원
- 동적 `import()`로 lazy loading
- 모듈 캐싱

---

## Preset과 Plugin 시스템

### @babel/preset-env

**타겟 환경에 맞게 자동 변환**

```javascript
{
  presets: [[
    "@babel/preset-env",
    {
      targets: {
        chrome: "90",    // Chrome 90 이상
        firefox: "88",   // Firefox 88 이상
        safari: "14"     // Safari 14 이상
      }
    }
  ]]
}
```

**변환 예시**:

```javascript
// 원본
const arr = [1, 2, 3];
const [a, b, c] = arr;

// Chrome 90 (최신): 변환 안함
const arr = [1, 2, 3];
const [a, b, c] = arr;

// IE 11 (구버전): 변환함
"use strict";
var arr = [1, 2, 3];
var a = arr[0], b = arr[1], c = arr[2];
```

### @babel/plugin-transform-react-jsx

**JSX → createElement 변환**

```javascript
{
  plugins: [[
    "@babel/plugin-transform-react-jsx",
    {
      pragma: "createElement",  // 함수 이름
      pragmaFrag: "Fragment"   // Fragment 이름
    }
  ]]
}
```

**변환 규칙**:

```jsx
// 원본
<div>Hello</div>
→ createElement("div", null, "Hello")

// props
<div className="box">Hello</div>
→ createElement("div", { className: "box" }, "Hello")

// children
<div>
  <span>A</span>
  <span>B</span>
</div>
→ createElement("div", null,
    createElement("span", null, "A"),
    createElement("span", null, "B"))

// Fragment
<>
  <div>A</div>
  <div>B</div>
</>
→ createElement(Fragment, null,
    createElement("div", null, "A"),
    createElement("div", null, "B"))
```

---

## Mini Next.js의 Transform 전략

### 1. 서버 컴포넌트 변환

```javascript
// core/router/load.js
export async function loadComponent(file) {
  const code = await fs.readFile(file, 'utf-8');
  
  // "use client" 체크
  if (code.startsWith('"use client"')) {
    return { type: 'client', path: file };
  }
  
  // 서버에서 실행 가능하도록 CommonJS 변환
  const { code: transpiled } = await babel.transformAsync(code, {
    filename: path.basename(file),
    presets: [['@babel/preset-react', { runtime: 'automatic' }]],
    plugins: [[
      '@babel/plugin-transform-modules-commonjs',
      { allowTopLevelThis: true }
    ]]
  });
  
  // eval로 즉시 실행
  const exports = {};
  const module = { exports };
  const wrapped = `(function(exports, module){${transpiled}})(exports, module);`;
  
  eval(wrapped);
  
  return module.exports;
}
```

### 2. 클라이언트 컴포넌트 변환

```javascript
// server/server.js
app.get('/app/*/page.js', async (req, res) => {
  const code = fs.readFileSync(filePath, 'utf-8');
  
  // 브라우저에서 실행 가능하도록 ESM 유지
  const result = await transformAsync(code, {
    presets: [[
      '@babel/preset-env',
      {
        targets: { esmodules: true },  // 최신 브라우저
        modules: false                  // ESM 유지
      }
    ]],
    plugins: [[
      '@babel/plugin-transform-react-jsx',
      {
        pragma: 'createElement',
        pragmaFrag: 'Fragment'
      }
    ]],
    filename: filePath,
    sourceMaps: 'inline',  // 디버깅용
    sourceType: 'module'   // ESM
  });
  
  res.type('application/javascript').send(result.code);
});
```

### 3. 캐싱 전략

```javascript
const transformCache = new Map();

function getFileHash(filePath) {
  const stats = fs.statSync(filePath);
  return `${stats.mtime.getTime()}-${stats.size}`;
}

app.get('/app/*/page.js', async (req, res) => {
  const fileHash = getFileHash(filePath);
  const cacheKey = `app:${relative}:${fileHash}`;
  
  if (!transformCache.has(cacheKey)) {
    console.log(`[Transform] ${relative}`);
    const result = await transformAsync(code, {...});
    transformCache.set(cacheKey, result.code);
  }
  
  res.send(transformCache.get(cacheKey));
});
```

**측정 결과**:
```
첫 요청:     4ms (transform)
두 번째 요청: 1ms (cache hit) ✅
개선율:      75% 감소
```

---

## Source Maps

### 디버깅을 위한 매핑

```javascript
{
  sourceMaps: 'inline'  // 변환된 코드에 포함
}
```

**생성 결과**:
```javascript
// 변환된 코드
function Component() {
  return createElement("div", null, "Hello");
}

//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJzb3...
```

**브라우저에서**:
```
에러 발생 시:
  ✅ 원본 JSX 파일의 라인 번호 표시
  ❌ 변환된 JS 파일의 라인 번호 (X)
```

---

## AST (Abstract Syntax Tree)

### JSX → AST 변환

```jsx
// JSX
<div className="box">Hello</div>
```

```json
// AST
{
  "type": "JSXElement",
  "openingElement": {
    "name": { "name": "div" },
    "attributes": [{
      "name": { "name": "className" },
      "value": { "value": "box" }
    }]
  },
  "children": [{
    "type": "JSXText",
    "value": "Hello"
  }]
}
```

### AST → JavaScript 변환

```json
// AST
{
  "type": "CallExpression",
  "callee": { "name": "createElement" },
  "arguments": [
    { "value": "div" },
    {
      "type": "ObjectExpression",
      "properties": [{
        "key": { "name": "className" },
        "value": { "value": "box" }
      }]
    },
    { "value": "Hello" }
  ]
}
```

```javascript
// JavaScript
createElement("div", { className: "box" }, "Hello")
```

---

## 실전 최적화

### 1. 프로덕션 빌드

```javascript
// 프로덕션 설정
{
  presets: [[
    "@babel/preset-env",
    {
      targets: "> 0.5%, not dead",  // 사용률 0.5% 이상
      modules: false,
      useBuiltIns: "usage",          // Polyfill 자동 주입
      corejs: 3
    }
  ]],
  minified: true,                    // 코드 압축
  comments: false                    // 주석 제거
}
```

### 2. Tree Shaking

```javascript
// ESM만 가능
import { useState } from 'react';  // ✅
const { useState } = require('react');  // ❌

// Babel 설정
{
  presets: [[
    "@babel/preset-env",
    { modules: false }  // ESM 유지
  ]]
}
```

### 3. Code Splitting

```javascript
// 동적 import
const Component = React.lazy(() => import('./Component'));

// Babel 자동 변환
import('./Component').then(mod => {
  // ...
});
```

---

## 핵심 요약

### Babel의 역할

1. **JSX → JavaScript**: `<div>` → `createElement("div")`
2. **ES6+ → ES5**: 최신 문법 → 구버전 호환
3. **모듈 변환**: ESM ↔ CommonJS

### Mini Next.js의 Babel 사용

| 환경 | 모듈 시스템 | 실행 방법 | 목적 |
|------|------------|---------|------|
| **서버** | CommonJS | `eval()` | 즉시 실행 |
| **클라이언트** | ESM | `import` | 브라우저 실행 |

### Transform 파이프라인

```
1. 파일 읽기
2. "use client" 체크
3. Babel 변환
   - 서버: CommonJS + eval
   - 클라이언트: ESM + cache
4. 실행/전송
```

### 성능 최적화

- **캐싱**: 파일 해시 기반
- **Lazy 변환**: 요청 시에만
- **Source Maps**: 개발 모드만

Babel은 결국 **"코드를 다른 형태의 코드로 바꾸는 도구"**. 
Mini Next.js에서는 이를 활용해 서버와 클라이언트의 실행 환경을 연결한다!