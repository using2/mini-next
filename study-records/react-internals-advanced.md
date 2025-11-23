# React 동작 원리 (심화)

## 개요

React의 핵심은 **선언적 UI**와 **효율적 업데이트**다. Virtual DOM, Diffing, Fiber 아키텍처, Hooks를 통해 이를 구현한다.

---

## Virtual DOM과 Diffing

### Virtual DOM이란?

**실제 DOM의 경량 JavaScript 표현**

```javascript
// React 컴포넌트
<div className="box">
  <h1>Title</h1>
  <button onClick={handleClick}>Click</button>
</div>

// Virtual DOM (vNode)
{
  type: 'div',
  props: { className: 'box' },
  children: [
    {
      type: 'h1',
      props: {},
      children: ['Title']
    },
    {
      type: 'button',
      props: { onClick: handleClick },
      children: ['Click']
    }
  ]
}
```

### createElement 구현

```javascript
// core/jsx/createElement.js
export function createElement(type, props, ...children) {
  return {
    type,
    props: props || {},
    children: children.flat()
  };
}
```

**사용**:
```javascript
// JSX
<div className="box">Hello</div>

// 변환
createElement('div', { className: 'box' }, 'Hello')

// 결과
{
  type: 'div',
  props: { className: 'box' },
  children: ['Hello']
}
```

### Diffing 알고리즘

**목표**: 이전 vDOM과 새 vDOM을 비교하여 최소한의 DOM 조작

```javascript
function diff(oldVNode, newVNode, parent) {
  // 1. 새 노드 추가
  if (!oldVNode) {
    const dom = renderToDOM(newVNode);
    parent.appendChild(dom);
    return newVNode;
  }
  
  // 2. 노드 삭제
  if (!newVNode) {
    oldVNode.dom.remove();
    return null;
  }
  
  // 3. 타입 변경 (교체)
  if (oldVNode.type !== newVNode.type) {
    const newDom = renderToDOM(newVNode);
    oldVNode.dom.replaceWith(newDom);
    return newVNode;
  }
  
  // 4. 같은 타입 (업데이트)
  newVNode.dom = oldVNode.dom;
  
  // Props 업데이트
  updateProps(oldVNode, newVNode);
  
  // Children 재귀 비교
  diffChildren(oldVNode.children, newVNode.children, newVNode.dom);
  
  return newVNode;
}
```

### Diffing 시나리오

#### 시나리오 1: 텍스트 변경

```javascript
// 이전
<h1>Count: 0</h1>

// 새로운
<h1>Count: 1</h1>

// DOM 조작
element.textContent = 'Count: 1';  // 1번 조작
```

#### 시나리오 2: 속성 변경

```javascript
// 이전
<button className="btn">Click</button>

// 새로운
<button className="btn active">Click</button>

// DOM 조작
element.className = 'btn active';  // 1번 조작
```

#### 시나리오 3: 자식 추가

```javascript
// 이전
<ul>
  <li>A</li>
  <li>B</li>
</ul>

// 새로운
<ul>
  <li>A</li>
  <li>B</li>
  <li>C</li>
</ul>

// DOM 조작
ul.appendChild(<li>C</li>);  // 1번 조작
```

---

## Fiber 아키텍처

### Fiber란?

**React 16에서 도입된 재조정(Reconciliation) 엔진**

### 기존 Stack Reconciler의 문제

```javascript
function renderTree(vNode) {
  // 재귀적 렌더링
  const dom = createDOM(vNode.type);
  vNode.children.forEach(child => {
    dom.appendChild(renderTree(child));  // 중단 불가능!
  });
  return dom;
}
```

**문제**:
- 렌더링 중 중단 불가능
- 큰 트리 = 긴 블로킹
- 사용자 입력 지연

### Fiber의 해결책

**작업을 작은 단위로 분할하여 중단 가능하게**

```javascript
// 작업 단위: Fiber Node
{
  type: 'div',
  props: {},
  dom: divElement,
  parent: parentFiber,
  child: firstChildFiber,
  sibling: nextSiblingFiber,
  alternate: previousFiber  // 이전 버전
}
```

### 작업 스케줄링

```javascript
function workLoop(deadline) {
  let shouldYield = false;
  
  while (nextUnitOfWork && !shouldYield) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
    shouldYield = deadline.timeRemaining() < 1;
  }
  
  if (nextUnitOfWork) {
    // 다음 프레임에 계속
    requestIdleCallback(workLoop);
  } else {
    // 커밋 단계: 실제 DOM 업데이트
    commitRoot();
  }
}

requestIdleCallback(workLoop);
```

### Mini Next.js의 단순화

```javascript
// client-hooks.js
function scheduleUpdate(container) {
  requestIdleCallback(() => {
    const fiber = fiberMap.get(container);
    
    resetCursor();
    currentContainer = container;
    
    // 새 vDOM 생성
    const newVNode = fiber.component();
    
    // Diff & Patch
    fiber.vNode = diff(fiber.vNode, newVNode, container);
  });
}
```

**실제 Fiber와의 차이**:
- 실제: 작업 단위로 분할
- 우리: 컴포넌트 단위로 처리

---

## useState 구현 원리

### Hooks의 규칙

**왜 조건문 안에서 사용 불가?**

```javascript
// ❌ 잘못된 사용
function Component() {
  if (condition) {
    const [state, setState] = useState(0);  // 조건부 호출
  }
}
```

**이유**: Hooks는 **호출 순서**에 의존

### 호출 순서 기반 상태 관리

```javascript
// Fiber 구조
{
  component: Component,
  state: [value1, value2, value3],  // 배열에 순서대로 저장
  vNode: { ... }
}
```

**첫 렌더링**:
```javascript
function Component() {
  const [count, setCount] = useState(0);     // state[0]
  const [name, setName] = useState('');      // state[1]
  const [visible, setVisible] = useState(true);  // state[2]
}

// fiber.state = [0, '', true]
```

**재렌더링**:
```javascript
function Component() {
  const [count, setCount] = useState(0);     // state[0] 읽기
  const [name, setName] = useState('');      // state[1] 읽기
  const [visible, setVisible] = useState(true);  // state[2] 읽기
}
```

### Mini Next.js 구현

```javascript
// client-hooks.js
let cursor = 0;
let currentContainer = null;

export function useState(initial) {
  const container = currentContainer;
  const fiber = fiberMap.get(container);
  
  if (!fiber.state) fiber.state = [];
  
  const fixedIndex = cursor;  // 현재 호출 순서
  
  // 초기화
  fiber.state[fixedIndex] = fiber.state[fixedIndex] ?? initial;
  
  // setState 함수
  function setState(newVal) {
    fiber.state[fixedIndex] = newVal;
    scheduleUpdate(container);  // 재렌더링 예약
  }
  
  cursor++;
  return [fiber.state[fixedIndex], setState];
}

export function resetCursor() {
  cursor = 0;  // 렌더링 시작 시 리셋
}
```

### setState의 동작

```javascript
function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <button onClick={() => setCount(count + 1)}>
      {count}
    </button>
  );
}

// 클릭 시:
// 1. setCount(1) 호출
// 2. fiber.state[0] = 1
// 3. scheduleUpdate() → 재렌더링
// 4. useState(0) 호출 → fiber.state[0] 반환 → 1
```

---

## Reconciliation 프로세스

### 전체 흐름

```
1. Render Phase (중단 가능)
   - 컴포넌트 실행
   - 새 vDOM 생성
   - Diffing 알고리즘

2. Commit Phase (중단 불가)
   - 실제 DOM 업데이트
   - useEffect 실행
```

### Mini Next.js의 Render

```javascript
function scheduleUpdate(container) {
  requestIdleCallback(() => {
    const fiber = fiberMap.get(container);
    
    // Render Phase
    resetCursor();
    currentContainer = container;
    const newVNode = fiber.component();  // 컴포넌트 실행
    
    // Commit Phase
    fiber.vNode = diff(fiber.vNode, newVNode, container);
  });
}
```

---

## 이벤트 처리

### 이벤트 위임

**React의 최적화**: 루트에서 이벤트 리스닝

```javascript
// React 방식
root.addEventListener('click', (e) => {
  if (e.target.dataset.reactId) {
    const handler = getHandler(e.target.dataset.reactId);
    handler(e);
  }
});
```

**우리 구현**: 각 엘리먼트에 직접 연결

```javascript
// renderToDOM
if (k.startsWith('on') && typeof val === 'function') {
  el.addEventListener(k.slice(2).toLowerCase(), val);
}
```

---

## 최적화 기법

### 1. 메모이제이션

```javascript
// React.memo
const MemoComponent = React.memo(Component);

// useMemo
const memoValue = useMemo(() => computeExpensive(a, b), [a, b]);

// useCallback
const memoCallback = useCallback(() => handleClick(), []);
```

### 2. Lazy Loading

```javascript
const LazyComponent = React.lazy(() => import('./Component'));

<Suspense fallback={<Loading />}>
  <LazyComponent />
</Suspense>
```

### 3. Key Props

```javascript
// ❌ 비효율적
<ul>
  {items.map(item => <li>{item}</li>)}
</ul>

// ✅ 효율적
<ul>
  {items.map(item => <li key={item.id}>{item}</li>)}
</ul>
```

**이유**: key가 있으면 재사용 가능

---

## Hydration 심화

### Hydration 과정

```javascript
// 1. 서버에서 생성된 HTML
<div id="root">
  <button>Count: 0</button>
</div>

// 2. 클라이언트에서 React 실행
ReactDOM.hydrateRoot(
  document.getElementById('root'),
  <Counter />
);

// 3. React가 하는 일
// - 컴포넌트 렌더링 (vDOM 생성)
// - 서버 HTML과 비교
// - 구조가 같으면 DOM 재사용
// - 이벤트 리스너만 추가
```

### Mini Next.js의 Hydration

```javascript
// hydrate.js
export function render(component, container, isHydrate = false) {
  fiberMap.set(container, {
    component,
    vNode: null,
    state: [],
    isHydrate
  });
  
  scheduleUpdate(container);
}

function scheduleUpdate(container) {
  const fiber = fiberMap.get(container);
  
  if (fiber.isHydrate && !fiber.vNode) {
    // 첫 Hydration: 기존 DOM 제거
    Array.from(container.childNodes).forEach(child => {
      child.remove();
    });
    fiber.isHydrate = false;
  }
  
  const newVNode = fiber.component();
  fiber.vNode = diff(fiber.vNode, newVNode, container);
}
```

**실제 React와의 차이**:
- 실제: 서버 HTML을 최대한 재사용
- 우리: 기존 DOM을 제거하고 새로 생성

---

## 핵심 요약

### React의 핵심 개념

1. **Virtual DOM**: 실제 DOM의 경량 표현
2. **Diffing**: 효율적 비교 알고리즘
3. **Fiber**: 작업 분할 및 스케줄링
4. **Hooks**: 함수 컴포넌트의 상태 관리

### Mini Next.js의 구현

| 개념 | 실제 React | Mini Next.js |
|------|-----------|--------------|
| **Virtual DOM** | 복잡한 구조 | 단순 객체 |
| **Diffing** | 최적화된 알고리즘 | 기본 재귀 비교 |
| **Fiber** | 작업 단위 분할 | 컴포넌트 단위 |
| **Hooks** | 호출 순서 기반 | 동일한 원리 |

### 핵심 알고리즘

**Diffing**:
```
같은 타입? → props & children 비교
다른 타입? → 교체
null? → 추가/삭제
```

**useState**:
```
호출 순서 → 배열 인덱스
setState → 값 변경 + 재렌더링
재렌더링 → cursor 리셋 + useState 재호출
```

### 성능 최적화

- 최소한의 DOM 조작
- 배치 업데이트 (requestIdleCallback)
- 이벤트 리스너 재사용

React의 본질은 **"선언적 UI + 효율적 업데이트"**. 
Mini Next.js는 이를 단순하지만 동일한 원리로 구현한다!