export function matchRoute(routeTree, url) {
    const parts = url.split("/").filter(Boolean);
  
    function recur(node, idx, params = {}) {
      if (idx === parts.length) {
        if (node.page) return { node, params };
        return null;
      }
  
      const part = parts[idx];
  
      // 정적 라우트
      if (node[part]) {
        const r = recur(node[part], idx + 1, params);
        if (r) return r;
      }
  
      // 동적 라우트 [id]
      const dyn = Object.keys(node).find(k => k.startsWith("[") && k.endsWith("]"));
      if (dyn) {
        const key = dyn.slice(1, -1);
        const r = recur(node[dyn], idx + 1, { ...params, [key]: part });
        if (r) return r;
      }
  
      return null;
    }
  
    return recur(routeTree, 0);
  }
  