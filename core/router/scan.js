import fs from 'fs';
import path from 'path';

export function scanAppDir(appDir) {
  function walk(dir, base = '', parent = null) {
    const entries = fs.readdirSync(dir, {withFileTypes: true});

    let route = {
      parent: parent  // 🔥 부모 노드 참조 추가
    };

    // layout 먼저 처리
    const layoutPath = path.join(dir, 'layout.jsx');
    if (fs.existsSync(layoutPath)) {
      route.layout = layoutPath;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const routeName = entry.name;
        // 자식에게 현재 노드(route)를 부모로 전달
        route[routeName] = walk(
            path.join(dir, routeName), `${base}/${routeName}`,
            route  // 🔥 현재 노드를 부모로 전달
        );
      } else if (entry.name === 'page.jsx') {
        route.page = path.join(dir, 'page.jsx');
      }
    }

    return route;
  }

  return walk(appDir);
}