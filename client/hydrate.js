import {render} from '/core/client-hooks.js';
import {createElement, Fragment} from '/core/jsx/createElement.js';

window.createElement = createElement;
window.Fragment = Fragment;

window.hydrateRoot = async function hydrateRoot() {
  const islands = document.querySelectorAll('[data-client]');
  islands.forEach(async div => {
    const url = div.getAttribute('data-client');
    const mod = await import(url);
    const Component = mod.default;
    render(Component, div, true); 
  });
};

(async () => await window.hydrateRoot())();