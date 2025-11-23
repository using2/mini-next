import {createElement} from '../jsx/createElement.js';
import {loadComponent} from '../router/load.js';

import {renderToString} from './renderToString.js';

// 🔥 상위 경로의 모든 layout 수집
function collectLayouts(node) {
  const layouts = [];
  let current = node;

  while (current) {
    if (current.layout) {
      layouts.unshift(current.layout);  // 부모가 앞에 오도록
    }
    current = current.parent;  // 부모 노드로 이동
  }

  return layouts;
}

export async function renderRoute(node, params) {
  const Page = await loadComponent(node.page);
  const layoutPaths = collectLayouts(node);

  // Layout 컴포넌트들 로드
  const Layouts =
      await Promise.all(layoutPaths.map(path => loadComponent(path)));

  const data = Page.getData ? await Page.getData({params}) : null;

  // Page 렌더링
  let element;
  if (Page.type === 'client') {
    const clientPath = node.page.split('mini-next')[1].replace(/\.jsx$/, '.js');
    element = createElement('div', {'data-client': clientPath});
  } else {
    element = createElement(Page.default, {data, params});
  }

  let html = renderToString(element);

  // Layout을 역순으로 감싸기 (안쪽부터)
  for (let i = Layouts.length - 1; i >= 0; i--) {
    const Layout = Layouts[i];

    if (Layout.type === 'client') {
      const clientPath =
          layoutPaths[i].split('mini-next')[1].replace(/\.jsx$/, '.js');
      html = renderToString(
          createElement('div', {'data-client': clientPath}, html));
    } else {
      html = renderToString(createElement(Layout.default, {children: html}));
    }
  }

  return `
  <html>
    <body>
      <div id="__mini_next_root">${html}</div>
      <script type="module" src="/client/hydrate.js"></script>
    </body>
  </html>`;
}