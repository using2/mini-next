export function createElement(type, props, ...children) {
  return {type, props: props || {}, children: children.flat()};
}

export const Fragment = Symbol('Fragment');