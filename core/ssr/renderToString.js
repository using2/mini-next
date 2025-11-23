export function renderToString(node) {
    if (typeof node === "string" || typeof node === "number") {
      return String(node);
    }
    if (!node) return "";
  
    if (typeof node.type === "function") {
      return renderToString(node.type({ ...node.props }));
    }
  
    const attrs = Object.entries(node.props || {})
      .filter(([k]) => k !== "children")
      .map(([k, v]) => ` ${k}="${v}"`)
      .join("");
  
    const html = (node.children || [])
      .map(child => renderToString(child))
      .join("");
  
    return `<${node.type}${attrs}>${html}</${node.type}>`;
  }
  