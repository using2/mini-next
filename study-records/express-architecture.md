# Express 서버 아키텍처

## 개요

Express는 Node.js를 위한 미니멀한 웹 프레임워크다. Mini Next.js에서는 SSR 서버, 정적 파일 서빙, API 엔드포인트를 구현하는 데 사용한다.

---

## 기본 구조

### Mini Next.js 서버

```javascript
import express from 'express';

const app = express();

// 1. 정적 파일 서빙
app.use(express.static('public'));
app.use('/core', express.static('core'));

// 2. 동적 파일 변환
app.get('/app/*/page.js', async (req, res) => {
  // Babel transform + 응답
});

// 3. SSR 라우팅
app.get('*', async (req, res) => {
  const matched = matchRoute(routeTree, req.path);
  const html = await renderRoute(matched.node, matched.params);
  res.send(html);
});

app.listen(3000);
```

---

## 미들웨어 패턴

### 미들웨어란?

**요청-응답 사이클의 중간에서 실행되는 함수**

```javascript
function middleware(req, res, next) {
  // 요청 처리
  console.log(`${req.method} ${req.url}`);
  
  // 다음 미들웨어로
  next();
}

app.use(middleware);
```

### 실행 순서

```javascript
app.use(middleware1);  // 1번 실행
app.use(middleware2);  // 2번 실행
app.get('/blog', handler);  // 3번 실행
```

**요청 흐름**:
```
GET /blog
  → middleware1
    → middleware2
      → handler
        → 응답
```

### Mini Next.js의 미들웨어 체인

```javascript
// 1. 정적 파일 (public/)
app.use(express.static('public'));

// 2. Core 모듈 (core/)
app.use('/core', express.static('core'));

// 3. Client 파일
app.get('/client/:file', handler);

// 4. App 컴포넌트 변환
app.get('/app/*/page.js', transformHandler);

// 5. SSR 라우팅 (catch-all)
app.get('*', ssrHandler);
```

---

## 정적 파일 서빙

### express.static 미들웨어

```javascript
app.use(express.static('public'));
```

**동작**:
```
GET /styles.css
  → public/styles.css 찾기
  → 있으면 파일 전송
  → 없으면 다음 미들웨어
```

### 경로 프리픽스

```javascript
app.use('/static', express.static('public'));
```

**매핑**:
```
GET /static/image.png → public/image.png
GET /static/css/main.css → public/css/main.css
```

### 여러 디렉토리 서빙

```javascript
app.use(express.static('public'));
app.use('/core', express.static('core'));
app.use('/client', express.static('client'));
```

**요청 처리**:
```
GET /core/jsx/createElement.js
  → core/jsx/createElement.js ✅

GET /client/hydrate.js
  → client/hydrate.js ✅

GET /favicon.ico
  → public/favicon.ico ✅
```

---

## 캐싱 전략

### 1. Transform 캐싱

```javascript
const transformCache = new Map();

function getFileHash(filePath) {
  const stats = fs.statSync(filePath);
  return `${stats.mtime.getTime()}-${stats.size}`;
}

app.get('/app/*/page.js', async (req, res) => {
  const filePath = getFilePath(req.path);
  const fileHash = getFileHash(filePath);
  const cacheKey = `${req.path}:${fileHash}`;
  
  if (!transformCache.has(cacheKey)) {
    console.log(`[Transform] ${req.path}`);
    const code = fs.readFileSync(filePath, 'utf-8');
    const result = await transformAsync(code, {...});
    transformCache.set(cacheKey, result.code);
  }
  
  res.type('application/javascript')
     .send(transformCache.get(cacheKey));
});
```

**효과**:
```
첫 요청:     4ms (transform)
두 번째 요청: 1ms (cache hit)
개선율:      75% 감소
```

### 2. 브라우저 캐싱

```javascript
app.use(express.static('public', {
  maxAge: '1d',  // 1일 캐시
  etag: true     // ETag 헤더 활성화
}));
```

**응답 헤더**:
```
Cache-Control: public, max-age=86400
ETag: "abc123"
```

**두 번째 요청**:
```
요청 헤더: If-None-Match: "abc123"
응답: 304 Not Modified (body 없음)
```

### 3. 라우트 트리 캐싱

```javascript
let routeTree = scanAppDir(APP_DIR);

// 개발 모드: 5초마다 재스캔
setInterval(() => {
  routeTree = scanAppDir(APP_DIR);
}, 5000);

// 프로덕션: 한 번만 스캔
if (process.env.NODE_ENV === 'production') {
  const routeTree = scanAppDir(APP_DIR);
  // 이후 재스캔 없음
}
```

---

## 라우트 핸들러

### 기본 핸들러

```javascript
app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello' });
});
```

### 비동기 핸들러

```javascript
app.get('/api/users', async (req, res) => {
  const users = await db.users.findAll();
  res.json(users);
});
```

### 에러 처리

```javascript
app.get('/api/data', async (req, res) => {
  try {
    const data = await fetchData();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
```

### Glob 패턴 매칭

```javascript
// /app/로 시작하고 /page.js로 끝나는 모든 경로
app.get('/app/*/page.js', handler);

// 예시:
// /app/page.js ✅
// /app/blog/page.js ✅
// /app/blog/[id]/page.js ✅
```

---

## SSR 파이프라인

### 요청 → 응답 흐름

```javascript
app.get('*', async (req, res) => {
  try {
    // 1. 라우트 매칭
    const matched = matchRoute(routeTree, req.path);
    if (!matched) {
      return res.status(404).send('Not Found');
    }
    
    // 2. SSR 렌더링
    const html = await renderRoute(matched.node, matched.params);
    
    // 3. HTML 응답
    res.send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});
```

### 성능 측정

```javascript
app.get('*', async (req, res) => {
  const start = Date.now();
  
  try {
    const html = await renderRoute(matched.node, matched.params);
    res.send(html);
    
    const duration = Date.now() - start;
    console.log(`[SSR] ${req.path} - ${duration}ms`);
  } catch (err) {
    // ...
  }
});
```

**출력**:
```
[SSR] / - 42ms
[SSR] /blog - 18ms
[SSR] /counter - 5ms
```

---

## 미들웨어 활용

### 로깅

```javascript
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});
```

### CORS

```javascript
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST');
  next();
});
```

### 요청 시간 측정

```javascript
app.use((req, res, next) => {
  req.startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;
    console.log(`${req.method} ${req.url} - ${duration}ms`);
  });
  
  next();
});
```

---

## 에러 핸들링

### 404 처리

```javascript
// 모든 라우트 뒤에 배치
app.use((req, res) => {
  res.status(404).send('Page Not Found');
});
```

### 500 처리

```javascript
// 에러 미들웨어 (4개 인자)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});
```

### 비동기 에러

```javascript
// 방법 1: try-catch
app.get('/api/data', async (req, res) => {
  try {
    const data = await fetchData();
    res.json(data);
  } catch (err) {
    next(err);  // 에러 미들웨어로 전달
  }
});

// 방법 2: Wrapper 함수
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

app.get('/api/data', asyncHandler(async (req, res) => {
  const data = await fetchData();
  res.json(data);
}));
```

---

## 파일 서빙 최적화

### Content-Type 자동 설정

```javascript
// Express가 자동으로 설정
app.get('/data.json', (req, res) => {
  res.sendFile('data.json');
  // Content-Type: application/json
});

app.get('/styles.css', (req, res) => {
  res.sendFile('styles.css');
  // Content-Type: text/css
});
```

### 수동 설정

```javascript
app.get('/app/*/page.js', async (req, res) => {
  const code = transformCode();
  res.type('application/javascript').send(code);
});
```

---

## Hot Reload 구현

### nodemon 설정

```json
// package.json
{
  "scripts": {
    "dev": "nodemon server/server.js --watch server --watch core --watch app --ext js,jsx,json"
  }
}
```

### 파일 변경 감지

```javascript
// 개발 모드에서만
if (process.env.NODE_ENV !== 'production') {
  setInterval(() => {
    routeTree = scanAppDir(APP_DIR);
    console.log('[Hot Reload] Routes updated');
  }, 5000);
}
```

---

## 핵심 요약

### Express의 역할

1. **HTTP 서버**: 요청 받고 응답 보내기
2. **미들웨어 체인**: 요청 처리 파이프라인
3. **라우팅**: URL → 핸들러 매핑
4. **정적 파일**: public/ 디렉토리 서빙

### Mini Next.js 서버 구조

```
요청
  ↓
정적 파일 체크 (public/, core/)
  ↓
클라이언트 컴포넌트 변환 (/app/*/page.js)
  ↓
SSR 라우팅 (*)
  ↓
응답
```

### 성능 최적화

| 전략 | 효과 |
|------|------|
| Transform 캐싱 | 75% 시간 단축 |
| 브라우저 캐싱 | 네트워크 요청 감소 |
| 라우트 트리 캐싱 | 파일 시스템 접근 감소 |

### 실제 Next.js와의 차이

| 기능 | 실제 Next.js | Mini Next.js |
|------|-------------|--------------|
| **서버** | 커스텀 서버 | Express |
| **HMR** | Webpack HMR | nodemon |
| **API Routes** | 파일 기반 | 없음 |
| **Middleware** | Edge | Express |

하지만 **기본 HTTP 서버 역할**은 동일하다!