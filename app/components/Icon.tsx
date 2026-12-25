const paths = {
  home: "m3 10.5 9-7.5 9 7.5V19a2 2 0 0 1-2 2h-4v-6.5H9V21H5a2 2 0 0 1-2-2Z",
  cards: "M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 8v9a4 4 0 0 0 4 4h9",
  upcoming: "M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM3 10h18M8 2.8V7m8-4.2V7",
  rules: "M12 3v18M8 21h8M5 6.5h14M5 6.5 2.2 14a3 3 0 0 0 5.6 0L5 6.5Zm14 0L16.2 14a3 3 0 0 0 5.6 0L19 6.5Z",
  decks: "m12 3 9 4.7-9 4.7-9-4.7L12 3ZM3 12l9 4.7L21 12M3 16.3 12 21l9-4.7",
  collection: "M5 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm11 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM5 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm11 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z",
  settings: "M4 7h9m5 0h2M4 17h2m5 0h9M15.5 4.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm-7 10a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm4.8 11.3L20.5 20.5",
  filter: "M4 7h16M7 12h10M10 17h4",
  back: "m14.5 5-7 7 7 7",
  forward: "m9.5 5 7 7-7 7",
  up: "m5 14.5 7-7 7 7",
  close: "m6 6 12 12M18 6 6 18",
  external: "M8 16 16.5 7.5M9 7h8v8",
  info: "M12 10v9M12 5v.1",
  plus: "M12 5v14M5 12h14",
  check: "m5 12.5 4.5 4.5L19 7.5",
  download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14",
  upload: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14",
  heart: "M12 20.3 4.3 12.6a5 5 0 0 1 7-7.1l.7.7.7-.7a5 5 0 0 1 7 7.1L12 20.3Z",
  star: "m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className={`icon icon--${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
