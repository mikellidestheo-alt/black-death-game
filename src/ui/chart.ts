import { text } from '../core/i18n';
import { el } from './dom';
import { icon } from './icons';

/** The physician's list of signs. Places still to check show a dash, never only a colour. */
export function chart(title: string, rows: { icon: string; label: string; found: string | null }[], heading = text.visit.chart): HTMLElement {
  return el('div', { class: 'chart', role: 'status' }, el('h3', {}, title), el('span', {}, heading), el('ul', {}, ...rows.map((r) => el('li', r.found === null ? { class: 'todo' } : {}, icon(r.found === null ? 'dash' : r.icon, 22), el('span', {}, r.found ?? r.label)))));
}
