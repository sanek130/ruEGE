import { h } from '../core.js';

// Робот-талисман гайда: простой SVG, моргает и кивает.
// Анимации отключаются при prefers-reduced-motion (см. CSS .robot).
export function robot() {
  return h('svg.robot', {
    viewBox: '0 0 64 64', width: 56, height: 56, 'aria-hidden': 'true', focusable: 'false',
  },
    h('rect', { x: 14, y: 8, width: 36, height: 30, rx: 9, class: 'rb-head' }),
    h('line', { x1: 32, y1: 8, x2: 32, y2: 3, class: 'rb-ant' }),
    h('circle', { cx: 32, cy: 3, r: 2.5, class: 'rb-ant-tip' }),
    h('g', { class: 'rb-eyes' },
      h('circle', { cx: 25, cy: 20, r: 3.4, class: 'rb-eye' }),
      h('circle', { cx: 39, cy: 20, r: 3.4, class: 'rb-eye' })),
    h('path', { d: 'M26 29 q6 5 12 0', class: 'rb-mouth', fill: 'none' }),
    h('rect', { x: 20, y: 38, width: 24, height: 20, rx: 7, class: 'rb-body' }),
    h('circle', { cx: 32, cy: 48, r: 4, class: 'rb-belly' }),
    h('line', { x1: 6, y1: 26, x2: 14, y2: 24, class: 'rb-arm' }),
    h('line', { x1: 58, y1: 26, x2: 50, y2: 24, class: 'rb-arm' }));
}
