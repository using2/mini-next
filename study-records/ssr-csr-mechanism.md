# SSR/CSR 동작 원리

## 목차
1. [SSR이 필요한 이유](#ssr이-필요한-이유)
2. [Hydration 과정](#hydration-과정)
3. [SSR → CSR 전환 메커니즘](#ssr--csr-전환-메커니즘)
4. [성능 트레이드오프](#성능-트레이드오프)

---

## SSR이 필요한 이유

### CSR(Client-Side Rendering)의 한계

#### 전통적인 React SPA 흐름

```
1. 브라우저 → 서버: GET /
2. 서버 → 브라우저: index.html (거의 비어있음)
   <!DOCTYPE html>
   <html>
     <body>
       <div id="root"></div>
       <script src="bundle.js"></script>
     </body>
   </html>
   
3. 브라우저: bundle.js 다운로드 (3-5 MB)
4. 브라우저: JavaScript 파싱 + 실행
5. 브라우저: React 렌더링 시작
6. 브라우저: API 호출
7. 브라우저: 데이터 받고 화면 그리기
```

**사용자가 보는 것**:
```
0-2초: 빈 화면 ⚪
2-3초: 로딩 스피너 ⌛
3-5초: 실제 콘텐츠 ✅
```

#### 문제점

**1. 초기 로딩 지연 (FCP 느림)**
```javascript
// 사용자는 5초 동안 기다려야 함
function App() {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(setData);
  }, []);
  
  if (!data) return <Loading />;  // 처음 2초
  return <Content data={data} />;  // 이후 표시
}
```

**2. SEO 불가능**
```html
<!-- 검색 엔진 크롤러가 보는 것 -->
<!DOCTYPE html>
<html>
  <body>
    <div id="root"></div>  <!-- 비어있음! -->
  </body>
</html>
```

검색 엔진은 JavaScript를 실행하지 않거나 제한적으로 실행.

**3. 저사양 기기 문제**
- JavaScript 파싱/실행 부담
- 메모리 사용량 증가
- 배터리 소모

### SSR(Server-Side Rendering)의 해결

```
1. 브라우저 → 서버: GET /blog/123
2. 서버: 데이터 페칭 (DB, API)
3. 서버: React 렌더링 (renderToString)
4. 서버 → 브라우저: 완성된 HTML
   <!DOCTYPE html>
   <html>
     <body>
       <article>
         <h1>실제 제목</h1>
         <p>실제 내용...</p>
       </article>
       <script src="hydrate.js"></script>
     </body>
   </html>
   
5. 브라우저: HTML 즉시 표시 ✅ (0.5초)
6. 브라우저: JavaScript 다운로드 (백그라운드)
7. 브라우저: Hydration (이벤트 연결)
```

**사용자가 보는 것**:
```
0-0.5초: 완전한 콘텐츠 ✅
0.5-2초: JavaScript 로드 중 (보이지만 클릭 안됨)
2초 이후: 완전히 인터랙티브 ✅
```

#### 장점

**1. 즉시 콘텐츠 표시**
- HTML이 완성되어 도착
- JavaScript 없어도 읽을 수 있음
- FCP (First Contentful Paint) 빠름

**2. SEO 최적화**
```html
<!-- 검색 엔진이 보는 것 -->
<article>
  <h1>Next.js 완벽 가이드</h1>
  <p>Next.js는 React 기반의...</p>
  <img src="/cover.jpg" alt="커버 이미지" />
</article>
```

완전한 콘텐츠를 크롤링 가능.

**3. 성능 개선**
- Time to First Byte (TTFB): 비슷
- First Contentful Paint (FCP): **70% 개선**
- Largest Contentful Paint (LCP): **50% 개선**
- Time to Interactive (TTI): 단계적 개선

---

## Hydration 과정

### Hydration이란?

> **서버에서 생성된 정적 HTML에 JavaScript 기능을 연결하는 과정**

**비유**:
- SSR HTML = 마네킹 (보기만 가능)
- Hydration = 생명 불어넣기 (상호작용 가능)

### 단계별 프로세스

#### 1단계: 서버 렌더링

```javascript
// 서버
import { renderToString } from 'react-dom/server';

function Counter({ initialCount }) {
  // 서버에서는 useState가 의미 없음
  return <button>Count: {initialCount}</button>;
}

const html = renderToString(<Counter initialCount={0} />);
// 결과: "<button>Count: 0</button>"
```

**생성된 HTML**:
```html
<div id="root">
  <button>Count: 0</button>
</div>
```

이 HTML은:
- ✅ 구조와 내용
- ❌ 이벤트 핸들러
- ❌ 상태 관리

#### 2단계: 클라이언트 Hydration

```javascript
// 클라이언트
import { hydrateRoot } from 'react-dom/client';

function Counter({ initialCount }) {
  const [count, setCount] = useState(initialCount);
  
  return (
    <button onClick={() => setCount(count + 1)}>
      Count: {count}
    </button>
  );
}

hydrateRoot(
  document.getElementById('root'),
  <Counter initialCount={0} />
);
```

**React가 하는 일**:
1. 서버 HTML과 클라이언트 가상 DOM 비교
2. 구조가 같으면 기존 DOM 재사용 (새로 생성 X)
3. 이벤트 리스너만 연결
4. `useState`로 상태 관리 시작

**결과**:
```html
<div id="root">
  <button>  <!-- 기존 DOM 노드 유지 -->
    Count: 0
  </button>
  <!-- 이제 클릭하면 상태 변경! -->
</div>
```

#### 3단계: Interactive

```javascript
// 사용자 클릭
button.click();

// React의 이벤트 핸들러 실행
setCount(1);

// 리렌더링
<button>Count: 1</button>
```

### Hydration 미스매치

**서버와 클라이언트 HTML이 다르면?**

```javascript
// 서버
function Component() {
  return <div>Server</div>;
}

// 클라이언트
function Component() {
  return <div>Client</div>;
}
```

**경고**:
```
Warning: Text content did not match. 
Server: "Server" Client: "Client"
```

**해결책**:
```javascript
function Component() {
  const [isClient, setIsClient] = useState(false);
  
  useEffect(() => {
    setIsClient(true);
  }, []);
  
  if (!isClient) {
    return <div>Server</div>;  // SSR과 첫 렌더링
  }
  
  return <div>Client</div>;  // Hydration 후
}
```

---

## Mini Next.js의 Hydration 구현

### 서버: Placeholder 생성

```javascript
// render.js
export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  
  if (Page.type === 'client') {
    // Client Component는 placeholder만
    const clientPath = node.page
      .split('mini-next')[1]
      .replace(/\.jsx$/, '.js');
    
    element = createElement('div', {
      'data-client': clientPath
    });
  } else {
    // Server Component는 즉시 렌더링
    element = createElement(Page.default, { data, params });
  }
  
  return renderToString(element);
}
```

**생성된 HTML**:
```html
<html>
  <body>
    <div id="__mini_next_root">
      <div data-client="/app/counter/page.js"></div>
    </div>
    <script type="module" src="/client/hydrate.js"></script>
  </body>
</html>
```

### 클라이언트: Hydration 실행

```javascript
// hydrate.js
window.hydrateRoot = async function() {
  // 1. 모든 Client Component placeholder 찾기
  const islands = document.querySelectorAll('[data-client]');
  
  islands.forEach(async (div) => {
    // 2. 컴포넌트 경로 가져오기
    const url = div.getAttribute('data-client');
    
    // 3. 동적 import로 모듈 로드
    const mod = await import(url);
    const Component = mod.default;
    
    // 4. React 렌더링 (기존 DOM 활용)
    render(Component, div, true);
  });
};

// 페이지 로드 시 자동 실행
(async () => await window.hydrateRoot())();
```

### Render 함수 (Hydration 모드)

```javascript
// client-hooks.js
export function render(component, container, isHydrate = false) {
  fiberMap.set(container, {
    component,
    vNode: null,
    state: [],
    isHydrate  // Hydration 플래그
  });
  
  scheduleUpdate(container);
}

function scheduleUpdate(container) {
  const fiber = fiberMap.get(container);
  
  if (fiber.isHydrate && !fiber.vNode) {
    // 첫 Hydration: 기존 DOM 완전히 클리어
    Array.from(container.childNodes).forEach(child => {
      child.remove();
    });
    fiber.isHydrate = false;
  }
  
  // 새로운 vDOM 생성
  const newVNode = fiber.component();
  
  // Diff & Patch
  fiber.vNode = diff(fiber.vNode, newVNode, container);
}
```

---

## SSR → CSR 전환 메커니즘

### 초기 페이지 로드 (SSR)

```
1. 사용자: https://example.com/blog/123 접속
2. 서버: SSR 실행
   - 데이터 페칭
   - React 렌더링
   - HTML 생성
3. 브라우저: 완성된 HTML 표시
4. 브라우저: Hydration 실행
5. 완전히 인터랙티브
```

### 이후 페이지 전환 (CSR)

```
1. 사용자: <Link href="/blog/456"> 클릭
2. JavaScript: 기본 동작 방지 (preventDefault)
3. JavaScript: history.pushState로 URL 변경
4. JavaScript: fetch('/blog/456') → HTML 조각
5. JavaScript: #root 내용만 교체
6. 빠른 페이지 전환 ✨
```

**코드 예시**:
```javascript
// navigation.js (미구현)
document.addEventListener('click', async (e) => {
  if (e.target.tagName === 'A') {
    e.preventDefault();
    
    const href = e.target.getAttribute('href');
    
    // CSR 페이지 전환
    const html = await fetch(href).then(r => r.text());
    
    // DOM 업데이트
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const newContent = doc.querySelector('#__mini_next_root');
    
    document.querySelector('#__mini_next_root')
      .replaceWith(newContent);
    
    // URL 변경
    history.pushState(null, '', href);
    
    // Hydration
    await window.hydrateRoot();
  }
});
```

---

## 성능 트레이드오프

### CSR vs SSR 비교

| 지표 | CSR | SSR |
|------|-----|-----|
| **TTFB** | 빠름 (50ms) | 느림 (200ms) |
| **FCP** | 느림 (3s) | 빠름 (0.5s) |
| **TTI** | 느림 (5s) | 중간 (2s) |
| **서버 부하** | 낮음 | 높음 |
| **SEO** | 어려움 | 쉬움 |

### 측정 결과 (Mini Next.js)

```
Server Component (/blog/123):
  HTML 생성: 17-42ms
  초기 표시: 즉시 (HTML 도착)
  인터랙티브: 해당 없음 (정적)

Client Component (/counter):
  HTML 생성: 5ms (placeholder만)
  초기 표시: 즉시 (빈 div)
  JS 다운로드: 2-4ms
  Hydration: 5-10ms
  인터랙티브: ~20ms
```

### 최적의 전략: 하이브리드

```javascript
// 서버에서 초기 데이터 페칭
export default async function Page() {
  const initialData = await fetchData();
  
  return (
    <div>
      {/* Server Component: 정적 콘텐츠 */}
      <Header data={initialData} />
      
      {/* Client Component: 인터랙션 */}
      <InteractiveTable initialData={initialData} />
      
      {/* Server Component: 정적 콘텐츠 */}
      <Footer />
    </div>
  );
}
```

**장점**:
- SSR의 빠른 초기 로딩
- CSR의 풍부한 인터랙션
- 최소한의 JavaScript 번들

---

## 실전 최적화 팁

### 1. 중요한 콘텐츠는 Server Component로

```javascript
// ✅ 좋음
export default async function BlogPost({ params }) {
  const post = await fetchPost(params.id);
  
  return (
    <article>
      <h1>{post.title}</h1>  {/* 즉시 표시 */}
      <div>{post.content}</div>
      <CommentForm />  {/* Client Component */}
    </article>
  );
}
```

### 2. Lazy Loading

```javascript
import dynamic from 'next/dynamic';

const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Loading />,
  ssr: false  // 클라이언트에서만 로드
});
```

### 3. 데이터 캐싱

```javascript
// Next.js 자동 캐싱
const res = await fetch('https://api.example.com/data', {
  next: { revalidate: 3600 }  // 1시간 캐시
});
```

---

## 핵심 요약

### SSR/CSR의 본질

**SSR**: 서버에서 HTML 생성 → 빠른 초기 표시
**CSR**: 클라이언트에서 렌더링 → 풍부한 인터랙션
**Hydration**: 둘을 연결하는 다리

### Mini Next.js의 구현 포인트

1. **Server Component**: HTML 문자열 생성
2. **Client Component**: `data-client` placeholder
3. **Hydration**: `querySelectorAll` + 동적 import
4. **Render**: 기존 DOM 클리어 후 React 연결

### 실제 Next.js와의 차이

| 기능 | 실제 Next.js | Mini Next.js |
|------|-------------|--------------|
| **SSR** | Streaming | 완전한 HTML |
| **Hydration** | Selective | 전체 교체 |
| **Navigation** | SPA Router | 미구현 |
| **Caching** | 자동 | Transform만 |

하지만 **SSR → Hydration → Interactive** 흐름은 동일!