# Server/Client Components 경계

## 개요

Next.js App Router의 핵심 개념. 컴포넌트를 서버와 클라이언트로 명확히 분리하여, 각각의 장점을 최대한 활용한다.

---

## Server Components (기본)

### 정의

**서버에서만 실행되는 React 컴포넌트**

```javascript
// app/page.js (기본적으로 Server Component)
export default async function Page() {
  const data = await fetch('https://api.example.com/data');
  return <div>{data.title}</div>;
}
```

### 특징

#### 1. 서버 전용 실행
```javascript
export default async function BlogPost({ params }) {
  // ✅ 서버에서만 실행
  const fs = require('fs');
  const db = await connectDatabase();
  const post = await db.posts.findById(params.id);
  
  return <article>{post.content}</article>;
}
```

**브라우저에서는 절대 실행되지 않음**

#### 2. JavaScript 번들에 포함되지 않음

```javascript
// 이 컴포넌트 코드는 클라이언트로 전송되지 않음
import { hugeLibrary } from 'huge-library'; // 10MB

export default function Page() {
  const result = hugeLibrary.process();
  return <div>{result}</div>;
}
```

**번들 크기 = 0KB** (클라이언트 관점)

#### 3. async/await 직접 사용 가능

```javascript
// Server Component만 가능
export default async function Page() {
  const user = await fetchUser();
  const posts = await fetchPosts(user.id);
  
  return (
    <div>
      <h1>{user.name}</h1>
      <Posts data={posts} />
    </div>
  );
}
```

#### 4. 서버 리소스 직접 접근

```javascript
import fs from 'fs/promises';
import path from 'path';

export default async function Page() {
  // ✅ 파일 시스템 직접 접근
  const content = await fs.readFile(
    path.join(process.cwd(), 'data.txt'),
    'utf-8'
  );
  
  // ✅ 환경 변수 직접 사용
  const apiKey = process.env.SECRET_API_KEY;
  
  return <div>{content}</div>;
}
```

---

## Client Components

### 정의

**브라우저에서 실행되는 React 컴포넌트**

```javascript
"use client"; // 명시적 선언 필수

import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      Count: {count}
    </button>
  );
}
```

### 언제 필요한가?

#### 1. 상태 관리

```javascript
"use client";

import { useState, useReducer } from 'react';

export default function Form() {
  const [name, setName] = useState('');
  const [state, dispatch] = useReducer(reducer, initialState);
  
  return <input value={name} onChange={e => setName(e.target.value)} />;
}
```

#### 2. 이벤트 핸들러

```javascript
"use client";

export default function Button() {
  const handleClick = () => {
    alert('Clicked!');
  };
  
  return <button onClick={handleClick}>Click me</button>;
}
```

#### 3. 브라우저 API

```javascript
"use client";

import { useEffect } from 'react';

export default function Analytics() {
  useEffect(() => {
    // ✅ window, document, localStorage 등
    window.gtag('event', 'page_view');
    localStorage.setItem('visited', 'true');
  }, []);
  
  return null;
}
```

#### 4. React Hooks

```javascript
"use client";

import { useEffect, useContext, useRef } from 'react';

export default function Component() {
  const ref = useRef(null);
  const value = useContext(MyContext);
  
  useEffect(() => {
    // 사이드 이펙트
  }, []);
  
  return <div ref={ref}>{value}</div>;
}
```

#### 5. 클래스 컴포넌트

```javascript
"use client";

import { Component } from 'react';

export default class Counter extends Component {
  state = { count: 0 };
  
  render() {
    return <div>{this.state.count}</div>;
  }
}
```

---

## 경계 설정 규칙

### 규칙 1: 기본은 Server Component

```javascript
// 아무 표시 없음 = Server Component
export default function Page() {
  return <div>Hello</div>;
}
```

### 규칙 2: Client는 명시적 선언

```javascript
"use client"; // 파일 최상단 필수

export default function Counter() {
  // ...
}
```

### 규칙 3: Client Component는 트리 전체를 클라이언트로 만듦

```javascript
"use client";

// Counter.js
export default function Counter() {
  return (
    <div>
      <ChildA />  {/* 자동으로 Client Component */}
      <ChildB />  {/* 자동으로 Client Component */}
    </div>
  );
}
```

**ChildA, ChildB에 "use client" 불필요**

### 규칙 4: Server → Client 임포트는 가능

```javascript
// Server Component
import ClientButton from './ClientButton'; // ✅ 가능

export default function Page() {
  return (
    <div>
      <h1>Server</h1>
      <ClientButton />
    </div>
  );
}
```

### 규칙 5: Client → Server 직접 임포트는 불가능

```javascript
"use client";

import ServerComponent from './ServerComponent'; // ❌ 에러

export default function Client() {
  return <ServerComponent />; // 불가능
}
```

**해결책**: props로 전달

```javascript
// Server Component
import ClientWrapper from './ClientWrapper';
import ServerComponent from './ServerComponent';

export default function Page() {
  return (
    <ClientWrapper>
      <ServerComponent />  {/* ✅ children으로 전달 */}
    </ClientWrapper>
  );
}
```

```javascript
"use client";

export default function ClientWrapper({ children }) {
  const [state, setState] = useState(false);
  return (
    <div onClick={() => setState(!state)}>
      {children}  {/* Server Component가 렌더링됨 */}
    </div>
  );
}
```

---

## 경계 최적화 전략

### 1. 가능한 한 Server Component 사용

```javascript
// ❌ 전체를 Client로 만들지 말 것
"use client";

export default function Page() {
  const [filter, setFilter] = useState('all');
  
  return (
    <div>
      <Header />  {/* 정적인데 클라이언트로 전송됨 */}
      <Filter value={filter} onChange={setFilter} />
      <List filter={filter} />  {/* 정적인데 클라이언트로 전송됨 */}
    </div>
  );
}
```

```javascript
// ✅ 필요한 부분만 Client로
export default function Page() {
  return (
    <div>
      <Header />  {/* Server Component */}
      <FilterClient />  {/* Client Component */}
      <List />  {/* Server Component */}
    </div>
  );
}
```

### 2. Client 경계를 트리 아래로

```javascript
// ❌ 상위에서 Client 선언
"use client";

export default function Dashboard() {
  const [tab, setTab] = useState('overview');
  
  return (
    <Layout>  {/* 불필요하게 클라이언트 */}
      <Sidebar />  {/* 불필요하게 클라이언트 */}
      <Content tab={tab} />
      <TabSwitcher value={tab} onChange={setTab} />
    </Layout>
  );
}
```

```javascript
// ✅ 필요한 컴포넌트만 Client로
export default function Dashboard() {
  return (
    <Layout>  {/* Server Component */}
      <Sidebar />  {/* Server Component */}
      <ContentWithTabs />  {/* 내부에서 Client 관리 */}
    </Layout>
  );
}

// ContentWithTabs.js
"use client";

export default function ContentWithTabs() {
  const [tab, setTab] = useState('overview');
  return (
    <>
      <Content tab={tab} />
      <TabSwitcher value={tab} onChange={setTab} />
    </>
  );
}
```

### 3. 서드파티 라이브러리 래핑

```javascript
// ClientOnlyMap.js
"use client";

import { MapLibrary } from 'heavy-map-library'; // 큰 라이브러리

export default function ClientOnlyMap(props) {
  return <MapLibrary {...props} />;
}
```

```javascript
// Server Component
import ClientOnlyMap from './ClientOnlyMap';

export default function Page() {
  const mapData = await fetchMapData();
  return <ClientOnlyMap data={mapData} />;
}
```

---

## Mini Next.js 구현

### 1. 컴포넌트 타입 감지

```javascript
// load.js
export async function loadComponent(file) {
  const code = await fs.readFile(file, 'utf-8');
  
  // "use client" 문자열 감지
  if (code.startsWith('"use client"') || 
      code.startsWith("'use client'")) {
    return {
      type: 'client',
      path: file
    };
  }
  
  // 서버 컴포넌트는 즉시 실행
  const { code: transpiled } = await babel.transformAsync(code, {
    presets: [['@babel/preset-react']],
    plugins: [['@babel/plugin-transform-modules-commonjs']]
  });
  
  const module = { exports: {} };
  eval(`(function(exports, module){${transpiled}})(module.exports, module);`);
  
  return module.exports;
}
```

### 2. SSR 분기 처리

```javascript
// render.js
export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  
  let element;
  
  if (Page.type === 'client') {
    // Client Component는 placeholder만
    const clientPath = node.page
      .split('mini-next')[1]
      .replace(/\.jsx$/, '.js');
    
    element = createElement('div', {
      'data-client': clientPath  // Hydration 마커
    });
  } else {
    // Server Component는 즉시 렌더링
    const data = Page.getData 
      ? await Page.getData({ params }) 
      : null;
    
    element = createElement(Page.default, { data, params });
  }
  
  return renderToString(element);
}
```

### 3. Hydration

```javascript
// hydrate.js
window.hydrateRoot = async function() {
  const islands = document.querySelectorAll('[data-client]');
  
  islands.forEach(async (div) => {
    const url = div.getAttribute('data-client');
    
    // 동적 import로 클라이언트 코드 로드
    const mod = await import(url);
    const Component = mod.default;
    
    // DOM에 React 연결
    render(Component, div, true);
  });
};
```

---

## 실전 예시

### 블로그 포스트 페이지

```javascript
// app/blog/[id]/page.js (Server Component)
import CommentList from './CommentList';
import CommentForm from './CommentForm';

export default async function BlogPost({ params }) {
  // ✅ 서버에서 데이터 페칭
  const post = await fetchPost(params.id);
  const comments = await fetchComments(params.id);
  
  return (
    <article>
      <h1>{post.title}</h1>
      <div>{post.content}</div>
      
      {/* Server Component */}
      <CommentList comments={comments} />
      
      {/* Client Component */}
      <CommentForm postId={params.id} />
    </article>
  );
}
```

```javascript
// CommentForm.js (Client Component)
"use client";

import { useState } from 'react';

export default function CommentForm({ postId }) {
  const [text, setText] = useState('');
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    await fetch('/api/comments', {
      method: 'POST',
      body: JSON.stringify({ postId, text })
    });
    setText('');
  };
  
  return (
    <form onSubmit={handleSubmit}>
      <textarea 
        value={text} 
        onChange={e => setText(e.target.value)} 
      />
      <button type="submit">Submit</button>
    </form>
  );
}
```

---

## 실제 Next.js의 고급 기능

### Server Actions

```javascript
// Server Component
export default function Form() {
  async function submitForm(formData) {
    "use server"; // Server Action
    
    const name = formData.get('name');
    await saveToDatabase(name);
  }
  
  return (
    <form action={submitForm}>
      <input name="name" />
      <button type="submit">Submit</button>
    </form>
  );
}
```

### Streaming

```javascript
import { Suspense } from 'react';

export default function Page() {
  return (
    <div>
      <h1>즉시 표시</h1>
      
      <Suspense fallback={<Loading />}>
        <SlowComponent />  {/* 나중에 스트리밍 */}
      </Suspense>
    </div>
  );
}
```

---

## 핵심 요약

### 선택 기준

**Server Component를 사용하는 경우**:
- ✅ 데이터 페칭
- ✅ 백엔드 리소스 접근
- ✅ 민감한 정보 (API 키, 토큰)
- ✅ 큰 의존성 라이브러리
- ✅ 정적 콘텐츠

**Client Component를 사용하는 경우**:
- ✅ 상호작용 (클릭, 입력)
- ✅ 상태 관리 (useState, useReducer)
- ✅ 브라우저 API
- ✅ React Hooks
- ✅ 이벤트 리스너

### 핵심 원칙

1. **기본은 Server, 필요시 Client**
2. **경계를 트리 아래로**
3. **Server → Client는 가능, 역은 불가능**
4. **props로 서버 데이터 전달**

### Mini Next.js의 단순화

- 실제: RSC Protocol (직렬화된 스트림)
- 우리: HTML 문자열 + `data-client` 마커

하지만 **경계 설정 철학은 동일**하다!