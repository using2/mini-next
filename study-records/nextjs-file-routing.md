# 파일 기반 라우팅 시스템

## 개요

파일 시스템 자체가 라우팅 규칙이 되는 설계 패턴. Next.js의 핵심 철학인 **Convention over Configuration**을 구현한다.

---

## 기본 원리

### 전통적인 라우팅 (React Router)

```javascript
// 명시적 라우팅 설정 필요
import { BrowserRouter, Routes, Route } from 'react-router-dom';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/blog/:id" element={<BlogPost />} />
      </Routes>
    </BrowserRouter>
  );
}
```

**단점**:
- 라우트가 많아지면 설정 파일 비대
- 파일 위치와 URL 불일치 가능
- 실수로 라우트 누락 가능

### 파일 기반 라우팅 (Next.js)

```
app/
├── page.js           → /
├── about/
│   └── page.js       → /about
└── blog/
    └── [id]/
        └── page.js   → /blog/:id
```

**장점**:
- 파일 생성 = 라우트 생성
- URL과 파일 구조 일치
- 라우팅 설정 파일 불필요

---

## URL 매핑 규칙

### 1. 정적 라우트

```
app/page.js                 → /
app/about/page.js           → /about
app/blog/page.js            → /blog
app/blog/authors/page.js    → /blog/authors
```

**규칙**: 폴더 경로 = URL 경로

### 2. 인덱스 라우트

```
app/page.js          → /          (루트)
app/blog/page.js     → /blog      (블로그 메인)
```

`page.js`가 해당 경로의 인덱스 역할.

### 3. 중첩 라우트

```
app/
└── dashboard/
    ├── page.js              → /dashboard
    ├── settings/
    │   └── page.js          → /dashboard/settings
    └── analytics/
        └── page.js          → /dashboard/analytics
```

폴더 구조가 URL 계층과 동일.

---

## 동적 라우트

### 단일 동적 세그먼트

```
app/blog/[id]/page.js        → /blog/123
                             → /blog/abc
                             → /blog/hello-world
```

**파라미터 접근**:
```javascript
// app/blog/[id]/page.js
export default function BlogPost({ params }) {
  return <h1>Post ID: {params.id}</h1>;
  // /blog/123 → params.id === "123"
}
```

### 다중 동적 세그먼트

```
app/blog/[category]/[slug]/page.js

→ /blog/tech/nextjs-guide
→ /blog/design/figma-tips
```

**파라미터**:
```javascript
export default function Post({ params }) {
  console.log(params.category); // "tech"
  console.log(params.slug);     // "nextjs-guide"
}
```

### Catch-all 세그먼트

```
app/docs/[...slug]/page.js

→ /docs/a
→ /docs/a/b
→ /docs/a/b/c
```

**파라미터**:
```javascript
// /docs/a/b/c
params.slug === ["a", "b", "c"]
```

### Optional Catch-all

```
app/shop/[[...slug]]/page.js

→ /shop             (slug 없음)
→ /shop/clothes
→ /shop/clothes/shirts
```

---

## 라우트 그룹

### 기본 사용법

```
app/
├── (marketing)/
│   ├── about/
│   │   └── page.js          → /about
│   └── contact/
│       └── page.js          → /contact
└── (shop)/
    ├── products/
    │   └── page.js          → /products
    └── cart/
        └── page.js          → /cart
```

**괄호는 URL에 포함되지 않음!**

### 레이아웃 분리 목적

```
app/
├── (marketing)/
│   ├── layout.js        ← 마케팅 레이아웃
│   ├── about/page.js
│   └── pricing/page.js
└── (app)/
    ├── layout.js        ← 앱 레이아웃
    ├── dashboard/page.js
    └── settings/page.js
```

같은 루트 레벨이지만 다른 레이아웃 적용 가능.

---

## 병렬 라우트

```
app/
└── dashboard/
    ├── @team/
    │   └── page.js
    ├── @analytics/
    │   └── page.js
    └── layout.js
```

**layout.js**:
```javascript
export default function Layout({ team, analytics }) {
  return (
    <div>
      <div>{team}</div>
      <div>{analytics}</div>
    </div>
  );
}
```

동일 URL에서 여러 컴포넌트 동시 렌더링.

---

## 인터셉팅 라우트

```
app/
├── feed/
│   └── page.js
├── photo/
│   └── [id]/
│       └── page.js
└── @modal/
    └── (.)photo/
        └── [id]/
            └── page.js
```

**동작**:
- `/photo/123` 직접 접근 → 전체 페이지
- `/feed`에서 링크 클릭 → 모달로 표시

---

## Mini Next.js 구현

### 1. 디렉토리 스캔

```javascript
// scan.js
export function scanAppDir(appDir) {
  function walk(dir, base = '', parent = null) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    let route = { parent };
    
    // layout 찾기
    if (fs.existsSync(path.join(dir, 'layout.jsx'))) {
      route.layout = path.join(dir, 'layout.jsx');
    }
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        // 재귀적으로 하위 폴더 탐색
        route[entry.name] = walk(
          path.join(dir, entry.name),
          `${base}/${entry.name}`,
          route
        );
      } else if (entry.name === 'page.jsx') {
        // 페이지 파일 등록
        route.page = path.join(dir, 'page.jsx');
      }
    }
    
    return route;
  }
  
  return walk(appDir);
}
```

### 2. 라우트 트리 구조

```javascript
// 스캔 결과
{
  page: "app/page.jsx",
  layout: "app/layout.jsx",
  blog: {
    page: "app/blog/page.jsx",
    parent: { /* 루트 */ },
    "[id]": {
      page: "app/blog/[id]/page.jsx",
      parent: { /* blog */ }
    }
  }
}
```

### 3. URL 매칭 알고리즘

```javascript
// matcher.js
export function matchRoute(routeTree, url) {
  const parts = url.split('/').filter(Boolean);
  
  function recur(node, idx, params = {}) {
    // 모든 세그먼트를 소진했는가?
    if (idx === parts.length) {
      return node.page ? { node, params } : null;
    }
    
    const part = parts[idx];
    
    // 1. 정적 라우트 우선 매칭
    if (node[part]) {
      const result = recur(node[part], idx + 1, params);
      if (result) return result;
    }
    
    // 2. 동적 라우트 매칭
    const dynamicKey = Object.keys(node).find(
      k => k.startsWith('[') && k.endsWith(']')
    );
    
    if (dynamicKey) {
      const paramName = dynamicKey.slice(1, -1); // [id] → id
      return recur(
        node[dynamicKey],
        idx + 1,
        { ...params, [paramName]: part }
      );
    }
    
    return null;
  }
  
  return recur(routeTree, 0);
}
```

### 4. 매칭 예시

```javascript
// URL: /blog/123
const result = matchRoute(routeTree, '/blog/123');

// 결과:
{
  node: {
    page: "app/blog/[id]/page.jsx",
    parent: { ... }
  },
  params: {
    id: "123"
  }
}
```

---

## 특수 파일 컨벤션

### 페이지와 레이아웃

| 파일 | 목적 | 예시 |
|------|------|------|
| `layout.js` | 공유 UI (재사용됨) | Header, Sidebar |
| `page.js` | 고유 UI (교체됨) | 페이지 콘텐츠 |
| `loading.js` | Suspense fallback | 스피너 |
| `error.js` | Error boundary | 에러 화면 |
| `not-found.js` | 404 | Not Found 페이지 |

### 메타데이터 파일

| 파일 | 목적 |
|------|------|
| `opengraph-image.jpg` | OG 이미지 |
| `icon.png` | 파비콘 |
| `sitemap.xml` | 사이트맵 |
| `robots.txt` | 크롤러 규칙 |

---

## 라우팅 우선순위

```
app/
├── blog/page.js          → 1순위
├── blog/[id]/page.js     → 2순위
└── blog/[...slug]/page.js → 3순위
```

**매칭 순서**:
1. 정적 라우트
2. 동적 라우트
3. Catch-all 라우트

---

## 실제 사용 예시

### 블로그 구조

```
app/
├── layout.js                  ← 전역 레이아웃
├── page.js                    → / (홈)
├── blog/
│   ├── layout.js              ← 블로그 레이아웃
│   ├── page.js                → /blog (목록)
│   ├── [slug]/
│   │   └── page.js            → /blog/my-post
│   └── category/
│       └── [name]/
│           └── page.js        → /blog/category/tech
└── author/
    └── [id]/
        ├── page.js            → /author/123
        └── posts/
            └── page.js        → /author/123/posts
```

### E-commerce 구조

```
app/
├── (marketing)/
│   ├── layout.js              ← 마케팅 레이아웃
│   ├── page.js                → /
│   └── about/
│       └── page.js            → /about
├── (shop)/
│   ├── layout.js              ← 쇼핑 레이아웃
│   ├── products/
│   │   ├── page.js            → /products
│   │   └── [id]/
│   │       └── page.js        → /products/123
│   └── cart/
│       └── page.js            → /cart
└── (account)/
    ├── layout.js              ← 계정 레이아웃
    ├── login/
    │   └── page.js            → /login
    └── profile/
        └── page.js            → /profile
```

---

## 파일 기반 라우팅의 장점

### 1. 직관적인 구조
```
파일 위치를 보면 URL을 알 수 있다
URL을 보면 파일 위치를 알 수 있다
```

### 2. 자동 코드 분할
```
각 페이지가 독립적인 번들
필요할 때만 로드
```

### 3. 타입 안정성
```typescript
// TypeScript와 함께 사용
type Params = { id: string };

export default function Page({ params }: { params: Params }) {
  // params.id는 항상 string
}
```

### 4. 프리페칭
```javascript
<Link href="/blog/123">
  {/* Next.js가 자동으로 프리페치 */}
</Link>
```

---

## 주의사항

### 1. 파일명 제약
```
✅ page.js
✅ page.jsx
✅ page.tsx
❌ Page.js (대소문자 구분)
❌ home.js (반드시 page.js)
```

### 2. 예약어 충돌
```
app/
└── api/
    └── page.js    ❌ /api는 API Routes 예약어
```

### 3. 동적 세그먼트 네이밍
```
✅ [id]
✅ [slug]
✅ [postId]
❌ [id-slug] (하이픈 불가)
❌ [id.slug] (점 불가)
```

---

## 핵심 요약

**파일 기반 라우팅의 본질**:
```
디렉토리 구조 = 라우팅 규칙
파일 생성 = 라우트 생성
폴더 계층 = URL 계층
```

**구현 핵심**:
1. 파일 시스템 스캔 → JSON 트리
2. URL 파싱 → 트리 탐색
3. 동적 세그먼트 추출 → params 객체

**Mini Next.js에서 배운 것**:
- 라우팅은 결국 "트리 매칭 알고리즘"
- 정적 우선, 동적은 fallback
- 부모 참조로 레이아웃 상속

이 모든 것이 **"설정 파일 없이"** 작동한다는 점이 핵심이다!