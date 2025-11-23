import {createElement, Fragment} from './jsx/createElement.js';

let cursor = 0;
let currentContainer = null;

// container별 fiber 관리
const fiberMap = new Map();

// useState 구현 (setState가 고정 인덱스를 참조하게 수정)
export function useState(initial) {
  const container = currentContainer;
  if (!container)
    throw new Error('useState는 render/컴포넌트 내부에서만 호출 가능');

  const fiber = fiberMap.get(container);
  if (!fiber.state) fiber.state = [];
  const fixedIndex = cursor;
  fiber.state[fixedIndex] = fiber.state[fixedIndex] ?? initial;

  // 타입 강제변환 없이 값 유지
  function setState(newVal) {
    fiber.state[fixedIndex] = newVal;
    scheduleUpdate(container);
  }

  cursor++;
  return [fiber.state[fixedIndex], setState];
}

export function resetCursor() {
  cursor = 0;
}

// Fiber 등록 + 초기 렌더링
export function render(component, container, isHydrate = false) {
  fiberMap.set(container, {component, vNode: null, state: [], isHydrate});
  scheduleUpdate(container);
}

// 업데이트 예약
function scheduleUpdate(container) {
  requestIdleCallback(() => {
    const fiber = fiberMap.get(container);
    if (!fiber) return;

    resetCursor();
    currentContainer = container;

    // Hydration인 경우 기존 DOM 완전히 클리어 (동기적으로)
    if (fiber.isHydrate && !fiber.vNode) {
      // 모든 자식 노드를 배열로 복사한 후 제거 (NodeList 변경 이슈 방지)
      Array.from(container.childNodes).forEach(child => {
        child.remove();
      });
      fiber.isHydrate = false;
    }

    const newVNode = fiber.component();
    fiber.vNode = diff(fiber.vNode, newVNode, container);
  });
}

// TEXT vNode 생성
function createTextVNode(value) {
  return {type: 'TEXT', value, dom: null};
}

// vDOM -> 실제 DOM 변환 (children의 dom도 설정)
function attachDomReferences(vNode, dom) {
  // string이나 number는 건너뜀
  if (typeof vNode === 'string' || typeof vNode === 'number') {
    return;
  }

  vNode.dom = dom;

  if (vNode.children) {
    const childNodes = Array.from(dom.childNodes);

    // children을 순회하면서 string/number를 TEXT vNode로 변환하고 dom 연결
    vNode.children = vNode.children.map((child, i) => {
      if (typeof child === 'string' || typeof child === 'number') {
        const textVNode = createTextVNode(child);
        textVNode.dom = childNodes[i];
        return textVNode;
      }

      if (child && childNodes[i]) {
        attachDomReferences(child, childNodes[i]);
      }

      return child;
    });
  }
}

export function renderToDOM(vNode) {
  if (typeof vNode === 'string' || typeof vNode === 'number') {
    vNode = createTextVNode(vNode);
  }

  if (vNode.type === 'TEXT') {
    const textNode = document.createTextNode(vNode.value);
    vNode.dom = textNode;
    return textNode;
  }

  if (vNode.type === Fragment) {
    const frag = document.createDocumentFragment();
    vNode.dom = frag;
    (vNode.children ||
     []).forEach(child => frag.appendChild(renderToDOM(child)));
    return frag;
  }

  const el = document.createElement(vNode.type);
  vNode.dom = el;

  for (const [k, val] of Object.entries(vNode.props || {})) {
    if (k === 'children') continue;
    if (k.startsWith('on') && typeof val === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), val);
    } else {
      el.setAttribute(k, val);
    }
  }

  (vNode.children || []).forEach(child => el.appendChild(renderToDOM(child)));
  return el;
}

// vDOM diff
function diff(oldVNode, newVNode, parent, index = 0) {
  if (typeof newVNode === 'string' || typeof newVNode === 'number') {
    newVNode = createTextVNode(newVNode);
  }

  // 새로운 노드 추가
  if (!oldVNode) {
    const dom = renderToDOM(newVNode);
    parent.appendChild(dom);

    // ✅ renderToDOM이 newVNode.dom은 설정하지만 children의 dom은
    // 별도 객체일 수 있으므로 DOM에서 다시 참조 연결
    attachDomReferences(newVNode, dom);

    return newVNode;
  }

  // 노드 삭제
  if (!newVNode) {
    if (oldVNode.dom && oldVNode.dom.parentNode) {
      oldVNode.dom.remove();
    }
    return null;
  }

  if (typeof oldVNode === 'string' || typeof oldVNode === 'number') {
    oldVNode = createTextVNode(oldVNode);
  }

  // TEXT diff
  if (oldVNode.type === 'TEXT' && newVNode.type === 'TEXT') {
    // oldVNode는 이미 dom을 가지고 있어야 함
    if (oldVNode.dom && oldVNode.dom.nodeType === 3) {
      if (oldVNode.value !== newVNode.value) {
        oldVNode.dom.textContent = newVNode.value;
      }
      newVNode.dom = oldVNode.dom;
      return newVNode;
    } else {
      console.error('⚠️ TEXT 노드의 oldVNode.dom이 없음!', oldVNode);
      // dom이 없으면 새로 생성
      const newDom = document.createTextNode(newVNode.value);
      if (oldVNode.dom) {
        oldVNode.dom.replaceWith(newDom);
      } else {
        parent.appendChild(newDom);
      }
      newVNode.dom = newDom;
      return newVNode;
    }
  }

  // 타입이 다르면 교체
  if (oldVNode.type !== newVNode.type) {
    const newDom = renderToDOM(newVNode);
    if (oldVNode.dom && oldVNode.dom.parentNode) {
      oldVNode.dom.replaceWith(newDom);
    } else {
      parent.appendChild(newDom);
    }
    attachDomReferences(newVNode, newDom);
    return newVNode;
  }

  const el = (newVNode.dom = oldVNode.dom);

  // props diff
  const oldProps = oldVNode.props || {};
  const newProps = newVNode.props || {};

  // 제거된 props 처리
  Object.keys(oldProps).forEach(k => {
    if (!(k in newProps)) {
      if (k.startsWith('on'))
        el.removeEventListener(k.slice(2).toLowerCase(), oldProps[k]);
      else
        el.removeAttribute(k);
    }
  });

  // 추가/변경된 props 처리
  Object.entries(newProps).forEach(([k, v]) => {
    if (k === 'children') return;

    // 값이 변경된 경우만 업데이트
    if (oldProps[k] !== v) {
      if (k.startsWith('on')) {
        // 기존 리스너 제거 후 새로 추가
        if (oldProps[k]) {
          el.removeEventListener(k.slice(2).toLowerCase(), oldProps[k]);
        }
        el.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        el.setAttribute(k, v);
      }
    }
  });

  // children diff
  const oldChildren = oldVNode.children || [];
  const newChildren = newVNode.children || [];

  // 새로운 children diff
  const diffedChildren = [];
  for (let i = 0; i < newChildren.length; i++) {
    const diffed = diff(oldChildren[i], newChildren[i], el, i);
    if (diffed) {
      diffedChildren.push(diffed);
    }
  }

  // 남은 old children 제거
  for (let i = newChildren.length; i < oldChildren.length; i++) {
    if (oldChildren[i]) {
      diff(oldChildren[i], null, el, i);
    }
  }

  newVNode.children = diffedChildren;

  return newVNode;
}