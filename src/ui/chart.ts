import { text } from '../core/i18n';
import { el } from './dom';
import { icon } from './icons';

/** The physician's list of signs. Each line has a box to tick: empty, or ticked in red. Finished errands are also struck through, so nothing rests on colour alone. */
export function chart(title: string, rows: { icon: string; label: string; found: string | null }[], heading = text.visit.chart): HTMLElement {
  return el('div', { class: 'chart', role: 'status' }, el('h3', {}, title), el('span', {}, heading), el('ul', {}, ...rows.map((r) => el('li', r.found === null ? { class: 'todo' } : {}, icon(r.found === null ? 'box' : r.icon === 'cross' || r.icon === 'dash' ? r.icon : 'boxtick', 24), el('span', {}, r.found === r.label ? el('s', {}, r.label) : r.found ?? r.label)))));
}
