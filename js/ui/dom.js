// Tiny helpers. User text always goes in as text (never as HTML).
export const $ = selector => document.querySelector(selector);

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children.filter(Boolean));
  return node;
}

// Object URLs must be released, so each screen keeps its own group
export function urlGroup() {
  let urls = [];
  return {
    make(blob) { const u = URL.createObjectURL(blob); urls.push(u); return u; },
    clear() { urls.forEach(URL.revokeObjectURL); urls = []; },
  };
}

let toastTimer;
export function toast(message, ms = 3500) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  // Re-open so it sits above any open dialog
  node.hidePopover?.(); node.showPopover?.();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidePopover?.(); node.hidden = true; }, ms);
}
