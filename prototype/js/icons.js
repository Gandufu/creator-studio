window.CS = window.CS || {};

window.CS.ICONS = {
  home: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 7.2L8 2.5l5.5 4.7v6a.8.8 0 01-.8.8H3.3a.8.8 0 01-.8-.8v-6z"/></svg>',
  image: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2.5" width="12" height="11" rx="1.8"/><circle cx="5.6" cy="6" r="1.1"/><path d="M2.5 11.5l3.2-3 2.5 2.2 2.1-1.8 3.2 2.8"/></svg>',
  video: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.8" y="3.2" width="9.2" height="9.6" rx="1.6"/><path d="M11 6.4l3.2-2v7.2l-3.2-2"/></svg>',
  ppt: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2.8" width="12" height="8.6" rx="1.5"/><path d="M8 11.4V14M5.4 14h5.2M5 6.2h6M5 8.5h3.5"/></svg>',
  ui: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2.5" width="12" height="11" rx="1.8"/><line x1="2" y1="6" x2="14" y2="6"/><line x1="6.2" y1="6" x2="6.2" y2="13.5"/></svg>',
  game: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 1.8L13.5 5v6L8 14.2 2.5 11V5L8 1.8z"/><path d="M2.6 5.1L8 8.2l5.4-3.1M8 8.2v6"/></svg>',
  cms: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 3h10a1 1 0 011 1v8a1 1 0 01-1 1H3a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M5 6.2h6M5 9h6M5 11.4h3.5"/></svg>',
  settings: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="2.2"/><path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.7 3.7l1.1 1.1M11.2 11.2l1.1 1.1M12.3 3.7l-1.1 1.1M4.8 11.2l-1.1 1.1"/></svg>',
  chevRight: '<svg viewBox="0 0 16 16" class="sb-chev" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 4l4 4-4 4"/></svg>',
  chevDown: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.5 6.5L8 10l3.5-3.5"/></svg>',
  back: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3.5L5.5 8 10 12.5"/></svg>',
  folder: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4.5a1.2 1.2 0 011.2-1.2h3.1l1.4 1.4h5.1A1.2 1.2 0 0114 5.9v5.9a1.2 1.2 0 01-1.2 1.2H3.2A1.2 1.2 0 012 11.8V4.5z"/></svg>',
  plus: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg>',
  download: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2.5v7.5m0 0L5.2 7.2M8 10l2.8-2.8M3 13h10"/></svg>',
  upload: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 10.5V3m0 0L5.2 5.8M8 3l2.8 2.8M3 13h10"/></svg>',
  refresh: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 8a5 5 0 11-1.4-3.5M13 2.5v2.8h-2.8"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.5 8.5h5l.5-8.5"/></svg>',
  play: '<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M4.5 3.2l8.5 4.8-8.5 4.8V3.2z"/></svg>',
  spark: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2l1.4 3.8L13 7.2l-3.6 1.4L8 12.5 6.6 8.6 3 7.2l3.6-1.4L8 2z"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3.5 11H3a1.2 1.2 0 01-1.2-1.2V3A1.2 1.2 0 013 1.8h6.8A1.2 1.2 0 0111 3v.5"/></svg>',
  send: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 12.5V3.5M4.2 7.2L8 3.5l3.8 3.7"/></svg>'
};
