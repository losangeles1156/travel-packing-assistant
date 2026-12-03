import React from 'react';

/** Line pictograms in the route theme: 24px grid, 1.6 stroke, round joins, one idea per symbol. */
const paths = {
  powerbank: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M13 7l-3 5h4l-3 5',
  battery: 'M3 8h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3z M19 10.5h2v3h-2 M6 11v2 M9 11v2 M12 11v2',
  liquid: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z M9.5 15a2.5 2.5 0 0 0 2.5 2.5',
  sharp: 'M6 6a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z M6 13a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z M8.2 9.8L20 4 M8.2 14.2L20 20 M12 12l2 0',
  meat: 'M15 3.5a5.5 5.5 0 0 1 0 11c-1 0-1.9-.3-2.7-.7L9 17.1a2 2 0 1 1-2.1 2 2 2 0 1 1-2-2.1l3.3-3.3A5.5 5.5 0 0 1 15 3.5z M15 7a2.5 2.5 0 0 1 2.5 2.5',
  plant: 'M12 21v-8 M12 13c0-4 3-7 7-7 0 4-3 7-7 7z M12 15c0-3-2.5-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z',
  medicine: 'M10.5 3.5a4.95 4.95 0 0 1 7 7l-7 7a4.95 4.95 0 0 1-7-7z M7 10l7 7',
  carry: 'M7 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z M9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3 M5 13h14',
  checked: 'M6 6h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M9 6V3h6v3 M9 9v8 M15 9v8 M8 20v1.5 M16 20v1.5',
  entry: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z M9 12l2 2 4-4',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z M20 20l-4-4',
  all: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  rules: 'M12 4v16 M7 20h10 M5 7h14 M5 7l-3 7a3 3 0 0 0 6 0z M19 7l-3 7a3 3 0 0 0 6 0z',
} as const;
export type PictogramName = keyof typeof paths;

export function Pictogram({ name, size = 24, strokeWidth = 1.6 }: { name: PictogramName; size?: number; strokeWidth?: number }) {
  return <svg className="rt-pictogram" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
