const P: Record<string, string> = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  play: "M8 5.5v13l10.5-6.5z",
  flow: "M9 3h6v4H9zM12 7v3M6 10h12l-3 4H9zM12 14v3M9 17h6v4H9z",
  book: "M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z",
  alert: "M12 4l9 16H3zM12 10v4M12 17.2v.1",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11.2a.8.8 0 100 1.6.8.8 0 000-1.6z",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.1M4.5 12h.1M4.5 18h.1",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3.5 2",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5",
  arrowR: "M5 12h14M13 6l6 6-6 6",
  arrowL: "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  refresh: "M20 11a8 8 0 10-2.3 6.3M20 4v7h-7",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  copy: "M8 8h11v12H8zM5 16V4h11",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  sparkle: "M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
};

export function Icon({ n, s = 20, w = 2.4, cls = "" }: { n: string; s?: number; w?: number; cls?: string }) {
  return (
    <svg class={"ico " + cls} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width={w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[n] || P.sparkle} />
    </svg>
  );
}
