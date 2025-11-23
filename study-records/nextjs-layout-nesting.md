# Layout 시스템과 중첩

## 개요

Next.js App Router의 Layout 시스템은 페이지 전환 시에도 유지되는 공통 UI를 효율적으로 관리한다. 중첩 레이아웃을 통해 계층적 UI 구조를 자연스럽게 표현한다.

---

## Layout의 기본 개념

### Layout이란?

**여러 페이지에서 공유되는 UI 구조**

```javascript
// app/layout.js
export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <header>
          <nav>Global Navigation</nav>
        </header>
        
        <main>{children}</main>
        
        <footer>Global Footer</footer>
      </body>
    </html>
  );
}
```

모든 페이지가 이 레이아웃으로 감싸진다.

### Layout vs Page

| 특성 | Layout | Page |
|------|--------|------|
| **목적** | 공유 UI | 고유 콘텐츠 |
| **렌더링** | 페이지 전환 시 유지 | 교체됨 |
| **상태** | 유지됨 | 초기화됨 |
| **필수 여부** | 루트만 필수 | 모든 경로 필수 |

---

## 중첩 레이아웃

### 기본 구조

```
app/
├── layout.js              ← Level 1: 루트 레이아웃
├── page.js                → /
├── dashboard/
│   ├── layout.js          ← Level 2: 대시보드 레이아웃
│   ├── page.js            → /dashboard
│   └── settings/
│       ├── layout.js      ← Level 3: 설정 레이아웃
│       └── page.js        → /dashboard/settings
```

### 렌더링 결과

**URL: `/dashboard/settings` 접속 시**

```jsx
<RootLayout>              {/* app/layout.js */}
  <DashboardLayout>       {/* app/dashboard/layout.js */}
    <SettingsLayout>      {/* app/dashboard/settings/layout.js */}
      <SettingsPage />    {/* app/dashboard/settings/page.js */}
    </SettingsLayout>
  </DashboardLayout>
</RootLayout>
```

**HTML 구조**:
```html
<html>
  <body>
    <header>Root Header</header>
    <div class="dashboard-container">
      <aside>Dashboard Sidebar</aside>
      <div class="settings-wrapper">
        <nav>Settings Tabs</nav>
        <div class="settings-content">
          <!-- 실제 설정 페이지 -->
        </div>
      </div>
    </div>
    <footer>Root Footer</footer>
  </body>
</html>
```

---

## 레이아웃 재사용과 상태 유지

### 페이지 전환 시 동작

```
/dashboard → /dashboard/settings 이동 시:

✅ RootLayout: 그대로 유지 (리렌더링 X)
✅ DashboardLayout: 그대로 유지 (리렌더링 X)
❌ Page: /dashboard → /dashboard/settings로 교체
```

### 실제 예시

```javascript
// app/dashboard/layout.js
"use client";

import { useState } from 'react';

export default function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  return (
    <div className="dashboard">
      <button onClick={() => setSidebarOpen(!sidebarOpen)}>
        Toggle Sidebar
      </button>
      
      {sidebarOpen && <Sidebar />}
      
      <main>{children}</main>
    </div>
  );
}
```

**동작**:
- `/dashboard/analytics` → `/dashboard/settings` 이동
- `sidebarOpen` 상태는 유지됨! ✅
- 사이드바가 열려있으면 계속 열려있음

---

## 루트 레이아웃

### 특별한 규칙

```javascript
// app/layout.js (필수!)
export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        {children}
      </body>
    </html>
  );
}
```

**필수 요소**:
- `<html>` 태그
- `<body>` 태그
- 반드시 존재해야 함

### 메타데이터 설정

```javascript
// app/layout.js
export const metadata = {
  title: 'My App',
  description: 'My App Description',
};

export default function RootLayout({ children }) {
  return (
    <html>
      <head>
        {/* Next.js가 자동으로 메타태그 삽입 */}
      </head>
      <body>{children}</body>
    </html>
  );
}
```

---

## Mini Next.js 구현

### 1. 라우트 트리에 부모 참조 추가

```javascript
// scan.js
export function scanAppDir(appDir) {
  function walk(dir, base = '', parent = null) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    let route = {
      parent: parent  // 부모 노드 참조
    };
    
    // layout 파일 찾기
    const layoutPath = path.join(dir, 'layout.jsx');
    if (fs.existsSync(layoutPath)) {
      route.layout = layoutPath;
    }
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        // 자식에게 현재 노드를 부모로 전달
        route[entry.name] = walk(
          path.join(dir, entry.name),
          `${base}/${entry.name}`,
          route  // 현재 노드를 부모로
        );
      } else if (entry.name === 'page.jsx') {
        route.page = path.join(dir, 'page.jsx');
      }
    }
    
    return route;
  }
  
  return walk(appDir);
}
```

### 2. Layout 수집 함수

```javascript
// render.js
function collectLayouts(node) {
  const layouts = [];
  let current = node;
  
  // 부모를 따라 올라가며 layout 수집
  while (current) {
    if (current.layout) {
      layouts.unshift(current.layout);  // 부모가 앞에 오도록
    }
    current = current.parent;
  }
  
  return layouts;
  // 결과: [루트 layout, 중간 layout, 현재 layout]
}
```

**예시**:
```javascript
// /dashboard/settings/page.jsx의 경우
collectLayouts(settingsNode);
// → [
//     "app/layout.jsx",                  // 루트
//     "app/dashboard/layout.jsx",        // 중간
//     "app/dashboard/settings/layout.jsx"  // 현재
//   ]
```

### 3. 중첩 렌더링

```javascript
// render.js
export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  const layoutPaths = collectLayouts(node);
  
  // 모든 layout 로드
  const Layouts = await Promise.all(
    layoutPaths.map(path => loadComponent(path))
  );
  
  // 1. 페이지 렌더링
  let html = renderToString(
    createElement(Page.default, { data, params })
  );
  
  // 2. Layout을 역순으로 감싸기 (안쪽부터)
  for (let i = Layouts.length - 1; i >= 0; i--) {
    const Layout = Layouts[i];
    
    html = renderToString(
      createElement(Layout.default, { children: html })
    );
  }
  
  return html;
}
```

**과정 시각화**:
```
1. Page 렌더링:
   <div>Settings Content</div>

2. Settings Layout 적용 (i=2):
   <div class="settings">
     <nav>Settings Nav</nav>
     <div>Settings Content</div>
   </div>

3. Dashboard Layout 적용 (i=1):
   <div class="dashboard">
     <aside>Sidebar</aside>
     <div class="settings">...</div>
   </div>

4. Root Layout 적용 (i=0):
   <html>
     <body>
       <header>Header</header>
       <div class="dashboard">...</div>
       <footer>Footer</footer>
     </body>
   </html>
```

---

## 레이아웃 패턴

### 1. 조건부 레이아웃 (Route Groups)

```
app/
├── (marketing)/
│   ├── layout.js         ← 마케팅 레이아웃
│   ├── about/page.js
│   └── pricing/page.js
└── (app)/
    ├── layout.js         ← 앱 레이아웃
    ├── dashboard/page.js
    └── settings/page.js
```

같은 루트 레벨이지만 다른 레이아웃 적용.

### 2. 템플릿 (매번 새로 마운트)

```javascript
// app/template.js
export default function Template({ children }) {
  return <div className="fade-in">{children}</div>;
}
```

**Layout vs Template**:
- Layout: 상태 유지 (리렌더링 X)
- Template: 상태 초기화 (리렌더링 O)

### 3. 병렬 레이아웃

```
app/
└── dashboard/
    ├── @team/
    │   └── page.js
    ├── @analytics/
    │   └── page.js
    └── layout.js
```

```javascript
// layout.js
export default function Layout({ team, analytics }) {
  return (
    <div className="grid">
      <div>{team}</div>
      <div>{analytics}</div>
    </div>
  );
}
```

---

## 레이아웃 최적화

### 1. Client Component는 최소화

```javascript
// ❌ 전체를 Client로
"use client";

export default function Layout({ children }) {
  const [state, setState] = useState(false);
  
  return (
    <div>
      <Header />  {/* 불필요하게 클라이언트 */}
      <button onClick={() => setState(!state)}>Toggle</button>
      {children}
    </div>
  );
}
```

```javascript
// ✅ 필요한 부분만 Client로
export default function Layout({ children }) {
  return (
    <div>
      <Header />  {/* Server Component */}
      <ToggleButton />  {/* Client Component */}
      {children}
    </div>
  );
}
```

### 2. 데이터는 페이지에서

```javascript
// ❌ Layout에서 데이터 페칭
export default async function Layout({ children }) {
  const user = await fetchUser();  // 모든 페이지에서 실행됨
  
  return (
    <div>
      <UserInfo user={user} />
      {children}
    </div>
  );
}
```

```javascript
// ✅ 필요한 페이지에서만
export default function Layout({ children }) {
  return <div>{children}</div>;
}

// page.js에서 필요시 페칭
export default async function Page() {
  const user = await fetchUser();
  return <UserInfo user={user} />;
}
```

---

## 실전 예시

### 블로그 사이트 구조

```
app/
├── layout.js                    ← 전역 (헤더, 푸터)
├── page.js                      → /
├── blog/
│   ├── layout.js                ← 블로그 (사이드바, 검색)
│   ├── page.js                  → /blog
│   ├── [slug]/
│   │   └── page.js              → /blog/my-post
│   └── category/
│       ├── layout.js            ← 카테고리 (필터)
│       └── [name]/
│           └── page.js          → /blog/category/tech
```

**렌더링 계층**:
```
/blog/category/tech:
  RootLayout
    BlogLayout
      CategoryLayout
        CategoryPage
```

### E-commerce 구조

```
app/
├── layout.js                    ← 전역
├── (shop)/
│   ├── layout.js                ← 쇼핑 (장바구니 아이콘)
│   ├── products/
│   │   ├── layout.js            ← 상품 (필터, 정렬)
│   │   ├── page.js
│   │   └── [id]/
│   │       └── page.js
│   └── cart/
│       └── page.js
└── (account)/
    ├── layout.js                ← 계정 (프로필 메뉴)
    ├── profile/page.js
    └── orders/page.js
```

---

## 레이아웃 디버깅

### Layout이 예상대로 중첩되는지 확인

```javascript
// layout.js마다 추가
export default function Layout({ children }) {
  console.log('Layout rendered:', __filename);
  
  return (
    <div data-layout="dashboard">
      {children}
    </div>
  );
}
```

**브라우저에서 확인**:
```html
<div data-layout="root">
  <div data-layout="dashboard">
    <div data-layout="settings">
      <!-- 페이지 콘텐츠 -->
    </div>
  </div>
</div>
```

---

## 핵심 요약

### Layout의 본질

**"페이지 전환 시에도 유지되는 UI"**

```
페이지 전환: /about → /contact
Layout: 유지 (리렌더링 X, 상태 유지)
Page: 교체 (리렌더링 O, 상태 초기화)
```

### 중첩 레이아웃 구현 핵심

1. **부모 참조**: 트리에 `parent` 속성 추가
2. **Layout 수집**: DFS로 상위 layout 탐색
3. **역순 렌더링**: 안쪽부터 바깥쪽으로 감싸기

### 실제 Next.js vs Mini Next.js

| 기능 | 실제 Next.js | Mini Next.js |
|------|-------------|--------------|
| **Layout 중첩** | ✅ 자동 | ✅ 구현 완료 |
| **상태 유지** | ✅ React 내부 | ❌ SSR만 |
| **Template** | ✅ 지원 | ❌ 미지원 |
| **병렬 레이아웃** | ✅ 지원 | ❌ 미지원 |

하지만 **중첩 렌더링 알고리즘**은 동일하다!

### 핵심 알고리즘

```
1. 현재 노드에서 부모로 따라가며 layout 수집
2. 수집된 layout 배열을 역순으로 순회
3. 페이지를 가장 안쪽에 두고 layout으로 감싸기
```

이 단순한 원리로 복잡한 레이아웃 계층을 구현한다!