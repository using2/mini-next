# Next.js 아키텍처 학습 정리

## 목차
1. [App Router vs Pages Router](#app-router-vs-pages-router)
2. [파일 기반 라우팅 시스템](#파일-기반-라우팅-시스템)
3. [Server/Client Components 경계](#serverclient-components-경계)
4. [Layout 시스템과 중첩](#layout-시스템과-중첩)
5. [Data Fetching 패턴](#data-fetching-패턴)

---

## App Router vs Pages Router

### Pages Router (Legacy)

```
pages/
  index.js          → /
  about.js          → /about
  blog/[id].js      → /blog/:id
  _app.js           ← 전역 래퍼
  _document.js      ← HTML 구조
```

**특징**:
- 페이지 단위로 `getServerSideProps`, `getStaticProps` 분리
- 모든 페이지가 기본적으로 Server Rendering
- Client Component 구분 없음

### App Router (Modern)

```
app/
  layout.jsx        ← 루트 레이아웃
  page.jsx          → /
  about/
    page.jsx        → /about
  blog/
    [id]/
      page.jsx      → /blog/:id
```

**특징**:
- 기본이 **Server Component**
- `"use client"` 명시적 선언으로 Client Component
- Layout 중첩 지원
- 파일 컨벤션: `layout.jsx`, `page.jsx`, `loading.jsx`, `error.jsx`

### 왜 App Router로 전환했는가?

| 측면 | Pages Router | App Router |
|------|-------------|-----------|
| **기본 렌더링** | 모든 페이지 SSR | Server Component 우선 |
| **코드 분할** | 페이지 단위 | 컴포넌트 단위 (Server/Client) |
| **레이아웃** | `_app.js` 하나 | 중첩 레이아웃 |
| **데이터 페칭** | 페이지에서만 | 모든 Server Component에서 |
| **성능** | JavaScript 번들 큼 | JavaScript 최소화 |

---

## 파일 기반 라우팅 시스템

### 핵심 개념: Convention over Configuration

개발자가 라우팅 설정 파일을 작성하지 않고, **디렉토리 구조 자체가 라우팅 규칙**이 된다.

### 파일 컨벤션

| 파일 | 역할 | 필수 여부 |
|------|------|-----------|
| `layout.jsx` | 하위 경로의 공통 UI | 선택 (루트는 필수) |
| `page.jsx` | 해당 경로의 페이지 | 필수 |
| `loading.jsx` | 로딩 상태 UI | 선택 |
| `error.jsx` | 에러 바운더리 | 선택 |
| `not-found.jsx` | 404 페이지 | 선택 |

### 동적 라우트

```
app/
  blog/
    [id]/           ← 동적 세그먼트
      page.jsx      → /blog/123, /blog/abc
    [slug]/
      [comment]/    ← 다중 동적 세그먼트
        page.jsx    → /blog/my-post/456
```

**파라미터 접근**:
```javascript
export default function Page({ params }) {
  // params.id === "123"
  // params.slug === "my-post"
  // params.comment === "456"
}
```

### 라우트 그룹

```
app/
  (marketing)/      ← URL에 포함되지 않음
    about/
      page.jsx      → /about (NOT /(marketing)/about)
  (shop)/
    products/
      page.jsx      → /products
```

**용도**: 레이아웃만 공유하고 URL은 분리하고 싶을 때

---

## Server/Client Components 경계

### Server Components (기본)

**특징**:
- 서버에서만 실행
- JavaScript가 클라이언트로 전송되지 않음
- 데이터베이스, 파일 시스템 직접 접근 가능
- `async` 컴포넌트 가능

**장점**:
```javascript
// 서버에서 직접 DB 쿼리
export default async function BlogPost({ params }) {
  const post = await db.posts.findById(params.id);
  return <article>{post.content}</article>;
}
```

- 번들 크기 감소: 이 컴포넌트의 코드는 브라우저로 가지 않음
- 보안: API 키, DB 연결 정보 노출 없음
- 초기 로딩 빠름: 서버에서 완성된 HTML 전송

### Client Components

**선언 방법**:
```javascript
"use client"; // 파일 최상단

import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

**필요한 경우**:
- 상태 관리 (`useState`, `useReducer`)
- 브라우저 API (`window`, `localStorage`)
- 이벤트 핸들러 (`onClick`, `onChange`)
- 커스텀 훅
- React Context

### 경계 설정 원칙

```
app/
  layout.jsx              ← Server Component (데이터 페칭)
  page.jsx                ← Server Component
    ├─ Header.jsx         ← Server Component
    ├─ Counter.jsx        ← Client Component ("use client")
    └─ Footer.jsx         ← Server Component
```

**규칙**:
1. **기본은 Server Component** (명시하지 않으면 서버)
2. **Client Component는 명시적 선언** (`"use client"`)
3. **Client → Server 임포트 불가** (역은 가능)

### Mini Next.js 구현에서의 단순화

```javascript
// load.js
export async function loadComponent(file) {
  const code = await fs.readFile(file, 'utf-8');
  
  if (code.startsWith('"use client"')) {
    return { type: 'client', path: file };
  }
  
  // 서버 컴포넌트는 즉시 실행
  // 클라이언트 컴포넌트는 placeholder 반환
}
```

**실제 Next.js는 더 복잡**:
- React Server Components Protocol (직렬화)
- Streaming SSR
- Suspense Boundaries

**우리 구현의 핵심**:
- Server: HTML 문자열 생성
- Client: `data-client` 속성으로 마킹 → Hydration

---

## Layout 시스템과 중첩

### Layout의 역할

**공통 UI 재사용**:
```javascript
// app/layout.jsx
export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <nav>Global Navigation</nav>
        {children}
        <footer>Global Footer</footer>
      </body>
    </html>
  );
}
```

모든 페이지가 이 레이아웃으로 감싸진다.

### 중첩 레이아웃

```
app/
  layout.jsx              ← 레벨 1: 전역 레이아웃
  page.jsx                → 홈 페이지
  dashboard/
    layout.jsx            ← 레벨 2: 대시보드 레이아웃
    page.jsx              → /dashboard
    settings/
      page.jsx            → /dashboard/settings
```

**렌더링 결과** (`/dashboard/settings` 접근 시):
```jsx
<RootLayout>
  <DashboardLayout>
    <SettingsPage />
  </DashboardLayout>
</RootLayout>
```

### 성능 최적화: Layout은 리렌더링하지 않는다

**Pages Router 문제**:
```javascript
// _app.js
function MyApp({ Component, pageProps }) {
  return (
    <Layout>
      <Component {...pageProps} />
    </Layout>
  );
}
```
페이지 전환 시 `<Layout>`도 리렌더링됨 (불필요)

**App Router 해결**:
```
/about → /contact 이동 시
- RootLayout: 그대로 유지 (재사용)
- Page: /about → /contact로만 교체
```

### Mini Next.js 구현

#### 1. 부모 참조 추가

```javascript
// scan.js
function walk(dir, base = "", parent = null) {
  let route = {
    parent: parent  // 상위 노드 참조
  };
  
  if (fs.existsSync(layoutPath)) {
    route.layout = layoutPath;
  }
  
  // 자식에게 현재 노드를 부모로 전달
  route[routeName] = walk(subDir, newBase, route);
}
```

#### 2. Layout 수집

```javascript
// render.js
function collectLayouts(node) {
  const layouts = [];
  let current = node;
  
  while (current) {
    if (current.layout) {
      layouts.unshift(current.layout); // 부모가 앞에
    }
    current = current.parent;
  }
  
  return layouts; // [루트 layout, 중간 layout, ...]
}
```

#### 3. 중첩 렌더링

```javascript
// Page HTML 생성
let html = renderToString(<Page />);

// Layout을 역순으로 감싸기
for (let i = Layouts.length - 1; i >= 0; i--) {
  html = renderToString(
    <Layout>{html}</Layout>
  );
}
```

**결과**:
```html
<!-- 루트 레이아웃 -->
<div class="root-layout">
  <!-- 대시보드 레이아웃 -->
  <div class="dashboard-layout">
    <!-- 실제 페이지 -->
    <div class="settings-page">...</div>
  </div>
</div>
```

---

## Data Fetching 패턴

### Server Component에서의 데이터 페칭

**직접 fetch (async 컴포넌트)**:
```javascript
export default async function BlogPost({ params }) {
  const res = await fetch(`https://api.example.com/posts/${params.id}`);
  const post = await res.json();
  
  return <article>{post.title}</article>;
}
```

**장점**:
- 컴포넌트 레벨에서 필요한 데이터만 fetch
- 병렬 데이터 페칭 자동 최적화
- Waterfall 방지

### Mini Next.js 구현

#### 페이지 API 설계

```javascript
// app/blog/[id]/page.jsx
export async function getData({ params }) {
  const post = await fetchPost(params.id);
  return { post };
}

export default function Page({ data }) {
  return <h1>{data.post.title}</h1>;
}
```

**왜 이렇게 분리?**
- `getData`: 서버에서만 실행 (SSR 시)
- `Page`: 서버/클라이언트 모두 실행 가능

#### SSR 파이프라인

```javascript
// render.js
export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  
  // 1. 데이터 페칭
  const data = Page.getData 
    ? await Page.getData({ params }) 
    : null;
  
  // 2. 컴포넌트 렌더링
  const element = createElement(Page.default, { data, params });
  
  // 3. HTML 생성
  return renderToString(element);
}
```

### 실제 Next.js의 고급 패턴

#### 캐싱

```javascript
// 자동 캐싱 (Production)
const res = await fetch('https://api.example.com/data');

// 캐싱 비활성화
const res = await fetch('...', { cache: 'no-store' });

// Revalidation
const res = await fetch('...', { next: { revalidate: 60 } });
```

#### Streaming

```javascript
// Suspense로 점진적 렌더링
export default function Page() {
  return (
    <div>
      <h1>Instant</h1>
      <Suspense fallback={<Loading />}>
        <SlowComponent />
      </Suspense>
    </div>
  );
}
```

### Client Component에서의 데이터 페칭

**SWR / React Query 사용**:
```javascript
"use client";

import useSWR from 'swr';

export default function Profile() {
  const { data } = useSWR('/api/user', fetcher);
  return <div>{data.name}</div>;
}
```

**우리 구현에서는**:
- Server Component만 `getData()` 지원
- Client Component는 브라우저에서 직접 fetch

---

## 핵심 요약

### Next.js의 설계 철학

1. **Convention over Configuration**
   - 파일 시스템 = 라우터
   - 명시적 설정 최소화

2. **Performance by Default**
   - Server Component 기본
   - 자동 코드 분할
   - 자동 최적화

3. **Progressive Enhancement**
   - JavaScript 없어도 기본 동작
   - Hydration으로 점진적 향상

### Mini Next.js 구현에서 배운 것

1. **파일 기반 라우팅은 메타데이터**
   - 디렉토리 구조를 JSON 트리로 변환
   - 런타임에 매칭 알고리즘으로 해석

2. **Server/Client 경계는 명시적 분기**
   - `"use client"` 문자열 하나로 결정
   - 서버는 HTML, 클라이언트는 JavaScript

3. **Layout은 트리 구조**
   - 부모 참조로 상위 Layout 수집
   - 역순 렌더링으로 중첩 구현

4. **데이터는 가능한 서버에서**
   - SSR 시 데이터 미리 준비
   - Client는 상호작용만 담당

### 실제 Next.js와의 차이

| 기능 | 실제 Next.js | Mini Next.js |
|------|-------------|--------------|
| **RSC Protocol** | 직렬화된 스트림 | HTML 문자열 |
| **Streaming** | 점진적 전송 | 완전한 HTML |
| **Code Splitting** | 자동 번들 분할 | 수동 import |
| **Caching** | 자동 캐싱 | Transform 캐싱만 |
| **Middleware** | Edge Runtime | 없음 |

하지만 **핵심 아이디어는 동일**하다!

---

## 참고 자료

- [Next.js App Router 공식 문서](https://nextjs.org/docs/app)
- [React Server Components RFC](https://github.com/reactjs/rfcs/blob/main/text/0188-server-components.md)
- [Vercel의 App Router 블로그](https://vercel.com/blog/nextjs-app-router)