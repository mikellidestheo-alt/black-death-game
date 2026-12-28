/** Small drawn symbols, used on the chart and beside every choice so meaning never rests on colour alone. */
const P: Record<string, string> = {
  forehead: '<path d="M10 3a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 8v8"/>', wrist: '<path d="M3 12h4l2-6 4 12 2-6h6"/>', arm: '<path d="M4 5c4 0 6 3 6 7 0 3 3 4 7 4"/><circle cx="14" cy="8" r="3.4"/><path d="M14 8h.01"/>',
  chest: '<path d="M5 6c3-2 11-2 14 0v12c-3 2-11 2-14 0z"/><path d="M9 10h.01M14 9h.01M11 14h.01M15 14h.01M8 16h.01"/>', breath: '<path d="M4 9c4 4 4 4 8 0"/><path d="M14 8c3-2 5 1 3 3M14 13c4-1 7 2 4 4M12 17c1 2 3 3 4 2"/>', flask: '<path d="M10 3h4M11 3v6c-4 1-6 4-6 7a7 5 0 0 0 14 0c0-3-2-6-6-7V3"/><path d="M6 15h12"/>',
  fever: '<path d="M10 3a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/>', boils: '<circle cx="9" cy="13" r="5"/><circle cx="17" cy="9" r="3"/><circle cx="17" cy="17" r="2"/><path d="M9 11v.01"/>', rash: '<path d="M6 7h.01M11 5h.01M17 7h.01M8 12h.01M14 11h.01M18 13h.01M6 17h.01M12 17h.01M16 18h.01"/>',
  herbs: '<path d="M12 21V9M12 9c-4 0-6-3-6-6 4 0 6 2 6 6zM12 13c4 0 6-3 6-6-4 0-6 2-6 6z"/>', prayer: '<path d="M12 3v18M7 8h10"/>', bleeding: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', chicken: '<path d="M5 14c0-4 3-5 6-5 0-4 5-5 6-1l3 1-3 1c0 6-2 8-6 8-4 0-6-1-6-4z"/><path d="M10 18v3M13 18v3"/>',
  toad: '<path d="M4 17c0-6 3-9 8-9s8 3 8 9"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="7" r="2"/><path d="M8 14c3 2 5 2 8 0M3 19h5M16 19h5"/>', lancing: '<path d="M4 20l8-8M12 12l6-8 2 2-7 7z"/>', vinegar: '<path d="M10 3h4v5l3 4v8H7v-8l3-4z"/><path d="M7 14h10"/>', apart: '<path d="M5 21V4h11v17M3 21h18"/><path d="M12 12h.01"/><path d="M19 7l-0 7"/>',
  god: '<path d="M12 3v18M7 8h10"/>', planets: '<circle cx="12" cy="12" r="4"/><path d="M3 15c5 3 14 0 18-6"/>', air: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3"/>', poison: '<path d="M8 14a6 6 0 1 1 8 0v4H8z"/><path d="M9.5 10h.01M14.5 10h.01M11 18v3M13 18v3"/>', catching: '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20c0-5 10-5 10 0M12 20c0-5 10-5 10 0"/>',
  pray: '<path d="M12 3v18M7 8h10"/>', fires: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 3 2 0-2-1-4 0-7z"/>', clean: '<path d="M14 3l-4 9M7 12h7l2 9H4z"/>', shut: '<path d="M6 21V4h12v17M4 21h16M14 13h.01"/>', leave: '<path d="M4 12h14M13 6l6 6-6 6"/>',
  sickle: '<path d="M5 21l4-6M9 15C5 9 9 3 18 3c-6 2-7 7-4 11z"/>', spade: '<path d="M12 2v11M8 2h8M7 13h10v4l-5 5-5-5z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1"/>', quick: '<path d="M12 7v5h4"/><circle cx="12" cy="12" r="9"/>', slow: '<path d="M6 3h12M6 21h12M7 3c0 5 10 13 10 18M17 3c0 5-10 13-10 18"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 6v12M6 12h12"/>',
  box: '<path d="M4 5.2l15.5-.7.8 15-15.8.6z"/>', boxtick: '<path d="M4 6.2l13-.6M4 6.2l.5 14 15.3-.6-.4-6"/><path d="M7.5 11.5l4.5 5L21.5 3" stroke="#a4281a" stroke-width="3.4"/>',
  leap: '<path d="M3 18c2-11 11-13 15-5"/><path d="M20.500 7.500L18.500 14l-6-2.500"/><path d="M2 21h5M15 21h7"/>', quill: '<path d="M4 21C6 12 12 4 21 3c0 7-5 12-13 13"/><path d="M4 21l9-10"/>', hand: '<path d="M8 13V5.500a1.500 1.500 0 0 1 3 0V11V4a1.500 1.500 0 0 1 3 0v7V5.500a1.500 1.500 0 0 1 3 0V13v-2.500a1.500 1.500 0 0 1 3 0V15c0 4-2.500 6.500-6.500 6.500S8.500 20 7 17.500L4 13.500c-1-2 1-3 2.300-1.800z"/>',
  look: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6"/>',
  grow: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', shrink: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', go: '<path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor"/>', sound: '<path d="M4 9.500h4l5-4.500v14l-5-4.500H4z"/><path d="M16 9c1.500 2 1.500 4 0 6M18.500 6.500c3 3.500 3 7.500 0 11"/>', mute: '<path d="M4 9.500h4l5-4.500v14l-5-4.500H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
  tick: '<path d="M5 13l5 5L20 6"/>', cross: '<path d="M6 6l12 12M18 6L6 18"/>', dash: '<path d="M5 12h14"/>', home: '<path d="M15 5l-7 7 7 7"/>', book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>', bell: '<path d="M6 17c2-2 1-5 2-8a4 4 0 0 1 8 0c1 3 0 6 2 8zM10 20h4"/>',
  bubonic: '<circle cx="9" cy="13" r="5"/><circle cx="17" cy="9" r="3"/>', pneumonic: '<path d="M12 4v7M12 11c-1-3-7-1-7 7 0 3 6 2 6-1zM12 11c1-3 7-1 7 7 0 3-6 2-6-1z"/>', cold: '<path d="M10 4c0 5-4 7-4 10h7"/><path d="M12 17c0 0-2 2-2 3a2 2 0 0 0 4 0c0-1-2-3-2-3z"/>',
};
export function icon(name: string, size = 26): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'icon' })) s.setAttribute(k, String(v));
  s.innerHTML = P[name] ?? '';
  return s;
}
