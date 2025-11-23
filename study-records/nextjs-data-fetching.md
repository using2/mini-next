# Data Fetching 패턴

## 개요

Next.js의 데이터 페칭은 **서버에서 미리 데이터를 준비**하여 완전한 HTML을 생성하는 것이 핵심이다. Mini Next.js에서는 `getData()` 함수를 통해 이를 구현한다.

---

## Pages Router의 데이터 페칭

### getServerSideProps (SSR)

```javascript
// pages/blog/[id].js
export async function getServerSideProps(context) {
  const { params } = context;
  const post = await fetchPost(params.id);
  
  return {
    props: { post }
  };
}

export default function BlogPost({ post }) {
  return <h1>{post.title}</h1>;
}
```

**실행 흐름**:
```
1. 요청 수신: GET /blog/123
2. getServerSideProps 실행 (서버)
3. fetchPost(123) 호출
4. props 반환
5. 컴포넌트 렌더링
6. HTML 응답
```

### getStaticProps (SSG)

```javascript
export async function getStaticProps() {
  const posts = await fetchAllPosts();
  
  return {
    props: { posts },
    revalidate: 60  // ISR: 60초마다 재생성
  };
}

export default function Blog({ posts }) {
  return posts.map(post => <div key={post.id}>{post.title}</div>);
}
```

**빌드 타임**:
```
1. getStaticProps 실행
2. HTML 생성
3. .next 폴더에 저장
4. 요청 시 정적 파일 서빙
```

---

## App Router의 데이터 페칭

### Server Component에서 직접 fetch

```javascript
// app/blog/[id]/page.js
export default async function BlogPost({ params }) {
  // 서버에서 직접 데이터 페칭
  const post = await fetch(`https://api.example.com/posts/${params.id}`)
    .then(res => res.json());
  
  return (
    <article>
      <h1>{post.title}</h1>
      <div>{post.content}</div>
    </article>
  );
}
```

**장점**:
- 컴포넌트 레벨에서 데이터 요구사항 명시
- 별도 함수 불필요
- async/await 직접 사용

### 캐싱 옵션

```javascript
// 자동 캐싱 (기본)
await fetch('https://api.example.com/data');

// 캐싱 비활성화
await fetch('https://api.example.com/data', {
  cache: 'no-store'
});

// Revalidation
await fetch('https://api.example.com/data', {
  next: { revalidate: 3600 }  // 1시간
});
```

---

## Mini Next.js의 getData 패턴

### 설계 철학

**Pages Router의 간결함 + App Router의 컴포넌트 중심**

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

### SSR 파이프라인

```javascript
// core/ssr/render.js
export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  
  // 1. getData 실행 (있는 경우만)
  const data = Page.getData 
    ? await Page.getData({ params })
    : null;
  
  // 2. 컴포넌트에 data 전달
  const element = createElement(Page.default, { data, params });
  
  // 3. HTML 생성
  return renderToString(element);
}
```

### 실행 예시

**요청**: `GET /blog/123`

```javascript
// 1. 라우트 매칭
const matched = matchRoute(routeTree, '/blog/123');
// → { node: {...}, params: { id: '123' } }

// 2. 컴포넌트 로드
const Page = await loadComponent('app/blog/[id]/page.jsx');

// 3. getData 실행
const data = await Page.getData({ params: { id: '123' } });
// → { post: { id: 123, title: 'Hello', content: '...' } }

// 4. 렌더링
<BlogPost data={data} params={{ id: '123' }} />
```

---

## 데이터 페칭 패턴

### 1. 단일 리소스

```javascript
export async function getData({ params }) {
  const post = await fetch(`/api/posts/${params.id}`)
    .then(res => res.json());
  
  return { post };
}
```

### 2. 다중 리소스 (병렬)

```javascript
export async function getData({ params }) {
  const [post, comments, author] = await Promise.all([
    fetch(`/api/posts/${params.id}`).then(r => r.json()),
    fetch(`/api/posts/${params.id}/comments`).then(r => r.json()),
    fetch(`/api/authors/${params.authorId}`).then(r => r.json())
  ]);
  
  return { post, comments, author };
}
```

**장점**: 3개 요청이 병렬로 실행

### 3. 순차 의존성

```javascript
export async function getData({ params }) {
  // 1단계: 포스트 조회
  const post = await fetch(`/api/posts/${params.id}`)
    .then(r => r.json());
  
  // 2단계: 작성자 정보 (post.authorId 필요)
  const author = await fetch(`/api/authors/${post.authorId}`)
    .then(r => r.json());
  
  return { post, author };
}
```

### 4. 에러 처리

```javascript
export async function getData({ params }) {
  try {
    const post = await fetchPost(params.id);
    return { post };
  } catch (error) {
    console.error('Failed to fetch post:', error);
    return { post: null, error: error.message };
  }
}

export default function Page({ data }) {
  if (data.error) {
    return <div>Error: {data.error}</div>;
  }
  
  if (!data.post) {
    return <div>Post not found</div>;
  }
  
  return <h1>{data.post.title}</h1>;
}
```

---

## Client Component의 데이터 페칭

### SWR 패턴

```javascript
"use client";

import { useState, useEffect } from 'react';

export default function ClientDataComponent() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(data => {
        setData(data);
        setLoading(false);
      });
  }, []);
  
  if (loading) return <div>Loading...</div>;
  
  return <div>{data.title}</div>;
}
```

### Server에서 초기 데이터, Client에서 업데이트

```javascript
// Server Component
export async function getData() {
  const initialData = await fetchData();
  return { initialData };
}

export default function Page({ data }) {
  return <ClientComponent initialData={data.initialData} />;
}

// Client Component
"use client";

import { useState } from 'react';

export default function ClientComponent({ initialData }) {
  const [data, setData] = useState(initialData);
  
  const refresh = async () => {
    const newData = await fetch('/api/data').then(r => r.json());
    setData(newData);
  };
  
  return (
    <div>
      <h1>{data.title}</h1>
      <button onClick={refresh}>Refresh</button>
    </div>
  );
}
```

---

## 데이터 캐싱 전략

### 1. 요청 레벨 캐싱

```javascript
// 실제 Next.js
const data = await fetch('https://api.example.com/data', {
  next: { revalidate: 60 }
});
```

### 2. 컴포넌트 레벨 캐싱

```javascript
// cache() 함수 (실제 Next.js)
import { cache } from 'react';

const getPost = cache(async (id) => {
  const res = await fetch(`https://api.example.com/posts/${id}`);
  return res.json();
});

// 같은 id면 캐시에서 반환
export default async function Page({ params }) {
  const post = await getPost(params.id);
  return <div>{post.title}</div>;
}
```

### 3. 전역 상태 관리

```javascript
// Zustand
import create from 'zustand';

const useStore = create((set) => ({
  posts: [],
  fetchPosts: async () => {
    const posts = await fetch('/api/posts').then(r => r.json());
    set({ posts });
  }
}));
```

---

## 실전 예시

### 블로그 포스트 페이지

```javascript
// app/blog/[id]/page.jsx
export async function getData({ params }) {
  // 병렬 페칭
  const [post, relatedPosts] = await Promise.all([
    fetch(`https://api.example.com/posts/${params.id}`)
      .then(r => r.json()),
    fetch(`https://api.example.com/posts/${params.id}/related`)
      .then(r => r.json())
  ]);
  
  return { post, relatedPosts };
}

export default function BlogPost({ data, params }) {
  const { post, relatedPosts } = data;
  
  return (
    <article>
      <h1>{post.title}</h1>
      <div>{post.content}</div>
      
      <aside>
        <h2>Related Posts</h2>
        {relatedPosts.map(p => (
          <a key={p.id} href={`/blog/${p.id}`}>
            {p.title}
          </a>
        ))}
      </aside>
    </article>
  );
}
```

### 대시보드 페이지

```javascript
// app/dashboard/page.jsx
export async function getData() {
  const [stats, recentOrders, notifications] = await Promise.all([
    fetch('/api/stats').then(r => r.json()),
    fetch('/api/orders?limit=5').then(r => r.json()),
    fetch('/api/notifications').then(r => r.json())
  ]);
  
  return { stats, recentOrders, notifications };
}

export default function Dashboard({ data }) {
  return (
    <div className="dashboard">
      <StatsWidget stats={data.stats} />
      <RecentOrders orders={data.recentOrders} />
      <Notifications items={data.notifications} />
    </div>
  );
}
```

---

## 성능 최적화

### 1. 데이터 요청 최소화

```javascript
// ❌ N+1 문제
export async function getData() {
  const posts = await fetchPosts();
  const postsWithAuthors = await Promise.all(
    posts.map(post => 
      fetch(`/api/authors/${post.authorId}`).then(r => r.json())
    )
  );
}

// ✅ 단일 요청
export async function getData() {
  const posts = await fetch('/api/posts?include=author')
    .then(r => r.json());
}
```

### 2. Waterfall 방지

```javascript
// ❌ 순차 실행 (느림)
const user = await fetchUser();
const posts = await fetchPosts(user.id);

// ✅ 병렬 실행 (빠름)
const [user, posts] = await Promise.all([
  fetchUser(),
  fetchPosts(userId)  // userId가 미리 알려진 경우
]);
```

### 3. 컴포넌트 레벨 페칭

```javascript
// ❌ 페이지에서 모든 데이터
export async function getData() {
  const [headerData, sidebarData, contentData] = await Promise.all([...]);
  return { headerData, sidebarData, contentData };
}

// ✅ 각 컴포넌트에서 필요한 데이터만 (실제 Next.js)
// Header, Sidebar, Content가 각각 async Server Component
```

---

## 에러 바운더리

### error.js 파일 (실제 Next.js)

```javascript
// app/blog/error.js
'use client';

export default function Error({ error, reset }) {
  return (
    <div>
      <h2>Something went wrong!</h2>
      <p>{error.message}</p>
      <button onClick={reset}>Try again</button>
    </div>
  );
}
```

### Mini Next.js의 에러 처리

```javascript
// server/server.js
app.get('*', async (req, res) => {
  try {
    const matched = matchRoute(routeTree, req.path);
    if (!matched) {
      return res.status(404).send('Not Found');
    }
    
    const html = await renderRoute(matched.node, matched.params);
    res.send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});
```

---

## 핵심 요약

### 데이터 페칭의 본질

**"서버에서 미리 데이터를 준비하여 완전한 HTML 생성"**

### Mini Next.js의 getData 패턴

```javascript
1. getData({ params }) 실행
2. 데이터 반환
3. 컴포넌트에 data prop 전달
4. renderToString()
```

### 최적화 원칙

1. **병렬 페칭**: Promise.all 활용
2. **Waterfall 방지**: 의존성 최소화
3. **에러 처리**: try-catch 필수
4. **캐싱**: 중복 요청 방지

### 실제 Next.js와의 차이

| 기능 | 실제 Next.js | Mini Next.js |
|------|-------------|--------------|
| **페칭 위치** | 컴포넌트 내부 | getData 함수 |
| **캐싱** | 자동 | 없음 |
| **Streaming** | 지원 | 없음 |
| **Suspense** | 지원 | 없음 |

하지만 **"서버에서 데이터 준비 → HTML 생성"** 흐름은 동일!