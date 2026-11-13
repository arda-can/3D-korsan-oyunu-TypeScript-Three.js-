import { GOODS, GOOD_IDS } from '../data/goods';
import type { GoodId } from '../data/types';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
  parent?: HTMLElement,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

export function button(text: string, onClick: () => void, cls = 'btn', parent?: HTMLElement): HTMLButtonElement {
  const b = el('button', cls, text, parent);
  b.type = 'button';
  b.addEventListener('click', () => {
    b.blur();
    onClick();
  });
  return b;
}

/** "2 İpek, 3 Rom" biçiminde mal listesi. */
export function describeGoods(goods: Partial<Record<GoodId, number>>): string {
  return GOOD_IDS.filter((g) => (goods[g] ?? 0) > 0)
    .map((g) => `${goods[g]} ${GOODS[g].name}`)
    .join(', ');
}

export const fmt = (n: number) => Math.round(n).toLocaleString('tr-TR');
