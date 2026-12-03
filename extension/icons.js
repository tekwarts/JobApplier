// ApplyKit's own icon tiles, drawn in the macOS System Settings style: a coloured rounded square with a white 16×16
// stroke glyph. (SF Symbols are licensed for Apple-platform apps only, so a Chrome extension draws its own.)
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // name: [tile colour, path data…]. One colour per meaning, shared by You and the Companion.
  const ICONS = {
    overview: ['gray', 'M8 8.2a2.6 2.6 0 100-5.2 2.6 2.6 0 000 5.2z', 'M3.2 13.6c.6-2.6 2.5-4 4.8-4s4.2 1.4 4.8 4'],
    resumes: ['blue', 'M4.2 2.4h5l3 3v8.2h-8z', 'M9.2 2.4v3h3', 'M6.2 8.4h4M6.2 10.9h4'],
    story: ['brown', 'M2.6 5.2h10.8v7.6a.8.8 0 01-.8.8H3.4a.8.8 0 01-.8-.8z', 'M6 5.2V3.6h4v1.6', 'M2.6 8.6h10.8'],
    work: ['teal', 'M8 13.6A5.6 5.6 0 108 2.4a5.6 5.6 0 000 11.2z', 'M2.4 8h11.2', 'M8 2.4c2.1 2.2 2.1 9 0 11.2M8 2.4c-2.1 2.2-2.1 9 0 11.2'],
    looking: ['purple', 'M8 13.6A5.6 5.6 0 108 2.4a5.6 5.6 0 000 11.2z', 'M8 10.6a2.6 2.6 0 100-5.2 2.6 2.6 0 000 5.2z', 'M8 8h.01'],
    private: ['hand', 'M5.6 8.8V4.4a.95.95 0 011.9 0V8', 'M7.5 7.4V3.4a.95.95 0 011.9 0V8', 'M9.4 7.6V4.6a.95.95 0 011.9 0v5.2c0 2.4-1.5 3.8-3.7 3.8-1.7 0-3-1-3.6-2.4L3 8.6a.95.95 0 011.7-.8l.9 1'],
    answers: ['green', 'M3 4.4A1.4 1.4 0 014.4 3h7.2A1.4 1.4 0 0113 4.4v5a1.4 1.4 0 01-1.4 1.4H7.2L4.4 13v-2.2A1.4 1.4 0 013 9.4z', 'M5.8 6.2h4.4M5.8 8h2.8'],
    applications: ['orange', 'M2.6 4.4a1 1 0 011-1h8.8a1 1 0 011 1v8.2a1 1 0 01-1 1H3.6a1 1 0 01-1-1z', 'M2.6 6.6h10.8', 'M5.4 2v2.6M10.6 2v2.6', 'M5.4 9.4l1.6 1.5 3-3'],
    sites: ['graphite', 'M5.6 13.2a3 3 0 100-6 3 3 0 000 6z', 'M7.8 8L13 2.8', 'M11 4.8l1.6 1.6', 'M9.6 6.2l1.2 1.2'],
    data: ['gray', 'M8 5.6c2.8 0 5-.9 5-2s-2.2-2-5-2-5 .9-5 2 2.2 2 5 2z', 'M3 3.6v8.6c0 1.1 2.2 2 5 2s5-.9 5-2V3.6', 'M3 7.9c0 1.1 2.2 2 5 2s5-.9 5-2'],
    auto: ['graphite', 'M8.8 2.2L4 9h3.6l-.6 4.8L12 7H8.3z'],
    follow: ['orange', 'M8 13.6A5.6 5.6 0 108 2.4a5.6 5.6 0 000 11.2z', 'M8 5v3.2l2.2 1.4'],
    copy: ['indigo', 'M5.6 5.6h7v7h-7z', 'M10.4 3.4H3.4v7'],
    home: ['blue', 'M2.6 7.6L8 3l5.4 4.6', 'M4.2 6.4v6.8a.6.6 0 00.6.6h2.2V10h2v3.8h2.2a.6.6 0 00.6-.6V6.4'],
    settings: ['gray', 'M8 10.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z', 'M8 1.8v1.6M8 12.6v1.6M14.2 8h-1.6M3.4 8H1.8M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1M12.4 12.4l-1.1-1.1M4.7 4.7L3.6 3.6'],
    lock: ['gray', 'M4 7.4h8v6H4z', 'M5.8 7.4V5.6a2.2 2.2 0 014.4 0v1.8'],
  };
  function svg(paths) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true');
    for (const d of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }
    return s;
  }
  // tile('private') → <span class="tile t-hand">…</span>; size 'lg' for page headers.
  function tile(name, size = '') {
    const [color, ...paths] = ICONS[name] || ICONS.overview;
    const el = document.createElement('span'); el.className = `tile t-${color}${size ? ' ' + size : ''}`; el.setAttribute('aria-hidden', 'true');
    el.append(svg(paths)); return el;
  }
  globalThis.ApplyKitIcons = { tile, names: Object.keys(ICONS) };
})();
