# App Router vs Pages Router 비교

## 개요

Next.js는 두 가지 라우팅 시스템을 제공한다. Pages Router는 전통적인 방식이고, App Router는 React Server Components를 기반으로 한 새로운 접근법이다.

---

## Pages Router (레거시)

### 기본 구조

```
pages/
├── index.js              → /
├── about.js              → /about
├── blog/
│   ├── index.js          → /blog
│   └── [slug].js         → /blog/:slug
├── _app.js               ← 전역 래퍼
├── _document.js          ← HTML 구조
└── api/
    └── hello.js          → /api/hello
```

### 특징

#### 1. 페이지 = 파일
```javascript
// pages/about.js
export default function About() {
  return <h1>About Page</h1>;
}
```

단순하지만 유연성 부족.

#### 2. 데이터 페칭 함수들

```javascript
// SSR
export async function getServerSideProps(context) {
  const data = await fetchData();
  return { props: { data } };
}

// SSG
export async function getStaticProps(context) {
  return { props: { data } };
}

// ISR
export async function getStaticProps() {
  return {
    props: { data },
    revalidate: 60 // 60초마다 재생성
  };
}
```

**문제점**: 페이지 레벨에서만 가능, 컴포넌트에서는 불가능.

#### 3. 전역 레이아웃

```javascript
// pages/_app.js
export default function MyApp({ Component, pageProps }) {
  return (
    <Layout>
      <Component {...pageProps} />
    </Layout>
  );
}
```

**한계**: 모든 페이지가 같은 레이아웃 공유 (페이지별 커스터마이징 어려움).

#### 4. API Routes

```javascript
// pages/api/user.js
export default function handler(req, res) {
  res.status(200).json({ name: 'John' });
}
```

편리하지만 서버리스 함수의 제약 존재.

---

## App Router (모던)

### 기본 구조

```
app/
├── layout.js             ← 루트 레이아웃
├── page.js               → /
├── loading.js            ← 로딩 UI
├── error.js              ← 에러 UI
├── about/
│   └── page.js           → /about
├── blog/
│   ├── layout.js         ← 블로그 레이아웃
│   └── [slug]/
│       └── page.js       → /blog/:slug
└── api/
    └── route.js          → /api
```

### 특징

#### 1. Server Components 기본

```javascript
// app/page.js (서버 컴포넌트)
export default async function Home() {
  const data = await fetch('https://api.example.com/data');
  return <div>{data.title}</div>;
}
```

**장점**:
- 컴포넌트 레벨에서 직접 데이터 페칭
- JavaScript 번들 크기 감소
- 서버 리소스 직접 접근 (DB, 파일 시스템)

#### 2. Client Components는 명시적

```javascript
"use client"; // 명시적 선언

import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

#### 3. 중첩 레이아웃

```javascript
// app/layout.js
export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}

// app/dashboard/layout.js
export default function DashboardLayout({ children }) {
  return (
    <div className="dashboard">
      <Sidebar />
      {children}
    </div>
  );
}
```

**결과**: `/dashboard/settings` 접속 시
```jsx
<RootLayout>
  <DashboardLayout>
    <SettingsPage />
  </DashboardLayout>
</RootLayout>
```

#### 4. 파일 컨벤션

| 파일 | 역할 |
|------|------|
| `layout.js` | 레이아웃 (리렌더링 안됨) |
| `page.js` | 페이지 콘텐츠 |
| `loading.js` | Suspense 로딩 UI |
| `error.js` | Error Boundary |
| `not-found.js` | 404 페이지 |
| `route.js` | API 엔드포인트 |

---

## 상세 비교

### 1. 렌더링 전략

#### Pages Router
```javascript
// 모든 페이지가 기본적으로 클라이언트로 JavaScript 전송
export default function Page() {
  return <div>Hello</div>;
}
// → 컴포넌트 코드가 번들에 포함됨
```

#### App Router
```javascript
// 기본은 서버 컴포넌트 (JavaScript 전송 안됨)
export default function Page() {
  return <div>Hello</div>;
}
// → 컴포넌트 코드가 번들에 없음 (HTML만 전송)
```

### 2. 데이터 페칭

#### Pages Router
```javascript
// 페이지에서만 가능
export async function getServerSideProps() {
  const data = await fetchData();
  return { props: { data } };
}

export default function Page({ data }) {
  return <Component data={data} />;
}
```

**문제**: props drilling 필요

#### App Router
```javascript
// 모든 서버 컴포넌트에서 가능
async function Component() {
  const data = await fetchData();
  return <div>{data}</div>;
}

export default function Page() {
  return <Component />; // props 전달 불필요
}
```

**장점**: 각 컴포넌트가 자신의 데이터 관리

### 3. 코드 분할

#### Pages Router
```javascript
// 페이지 단위로만 자동 분할
pages/
  about.js     → about.bundle.js
  contact.js   → contact.bundle.js
```

#### App Router
```javascript
// 서버/클라이언트 경계마다 분할
app/
  page.js           → (서버, 번들 없음)
  ClientButton.js   → clientbutton.bundle.js
```

더 세밀한 최적화 가능.

### 4. 레이아웃 관리

#### Pages Router
```javascript
// _app.js에서 전역 관리
export default function MyApp({ Component, pageProps }) {
  const getLayout = Component.getLayout || ((page) => page);
  return getLayout(<Component {...pageProps} />);
}

// 각 페이지에서
Page.getLayout = (page) => <Layout>{page}</Layout>;
```

**불편함**: 보일러플레이트 코드 많음

#### App Router
```javascript
// 폴더 구조가 곧 레이아웃 계층
app/
  layout.js         ← 자동 적용
  dashboard/
    layout.js       ← 자동 중첩
    page.js
```

**편리함**: 명시적 코드 불필요

### 5. 로딩/에러 처리

#### Pages Router
```javascript
// 수동 구현 필요
export default function Page() {
  const { data, error, isLoading } = useSWR('/api/data');
  
  if (isLoading) return <Loading />;
  if (error) return <Error />;
  return <div>{data}</div>;
}
```

#### App Router
```javascript
// 파일 컨벤션으로 자동 처리
app/
  page.js       ← 메인 콘텐츠
  loading.js    ← 로딩 시 자동 표시
  error.js      ← 에러 시 자동 표시
```

---

## 성능 비교

### 번들 크기

#### Pages Router
```
/ 페이지: 150KB (모든 React + 페이지 코드)
/about: 145KB (공통 청크 + 페이지 코드)
```

#### App Router
```
/ 페이지: 50KB (클라이언트 컴포넌트만)
/about: 48KB (대부분 서버에서 렌더링)
```

**약 70% 감소**

### 초기 로딩 속도

| 지표 | Pages Router | App Router |
|------|-------------|-----------|
| FCP (First Contentful Paint) | 1.2s | 0.8s |
| LCP (Largest Contentful Paint) | 2.5s | 1.5s |
| TTI (Time to Interactive) | 3.5s | 2.0s |

---

## 마이그레이션 전략

### 점진적 도입 가능

```
project/
├── app/              ← 새로운 App Router
│   └── dashboard/
│       └── page.js
└── pages/            ← 기존 Pages Router 유지
    ├── index.js
    └── about.js
```

**권장 순서**:
1. 새 기능은 App Router로
2. 트래픽 높은 페이지부터 이전
3. 레거시는 점진적 마이그레이션

---

## 언제 무엇을 사용할까?

### Pages Router를 사용하는 경우

- ✅ 레거시 프로젝트 유지보수
- ✅ 팀이 RSC에 익숙하지 않음
- ✅ 복잡한 클라이언트 상태 관리 많음
- ✅ SSG/ISR 중심 정적 사이트

### App Router를 사용하는 경우

- ✅ 새 프로젝트 시작
- ✅ SEO 중요한 콘텐츠 사이트
- ✅ 성능 최적화 필요
- ✅ 복잡한 레이아웃 계층
- ✅ 서버 리소스 직접 접근 필요

---

## Mini Next.js에서의 선택

우리는 **App Router 모델**을 선택했다:

```javascript
// app/ 디렉토리 구조
// Server/Client 명시적 분리
// Layout 중첩 지원
```

**이유**:
1. 최신 아키텍처 학습
2. 서버/클라이언트 경계 명확
3. 레이아웃 시스템 구현 도전

**단순화**:
- RSC Protocol 제외 (HTML 문자열로 대체)
- Streaming 제외 (완전한 HTML 생성)
- 캐싱 제외 (Transform 캐싱만)

---

## 핵심 요약

| 측면 | Pages Router | App Router |
|------|-------------|-----------|
| **패러다임** | 페이지 중심 | 컴포넌트 중심 |
| **기본 렌더링** | 클라이언트 | 서버 |
| **데이터 페칭** | 페이지 레벨 | 컴포넌트 레벨 |
| **레이아웃** | 수동 구성 | 자동 중첩 |
| **번들 크기** | 큼 | 작음 |
| **학습 곡선** | 낮음 | 높음 |
| **성능** | 좋음 | 매우 좋음 |

**결론**: App Router는 미래, Pages Router는 과거. 하지만 두 방식 모두 파일 기반 라우팅이라는 핵심 철학은 동일하다.