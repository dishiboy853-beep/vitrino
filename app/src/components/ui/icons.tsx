const paths = {
  arrow: "M5 12h14M13 6l6 6-6 6", play: "M8 5l11 7-11 7z", phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18", send: "M21 4L3 11l7 3 3 7zM10 14l5-5",
  ai: "M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4", moon: "M20 14A8 8 0 0110 4a8 8 0 1010 10z",
  menu: "M4 7h16M4 12h16M4 17h16", home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", folder: "M3 6h6l2 2h10v11H3z", image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", cart: "M3 4h2l2 12h11l2-8H6M9 20h.01M17 20h.01", users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M17 14c2 .5 4 2.500 4 6",
  doc: "M6 3h8l4 4v14H6zM9 12h6M9 16h6", star: "M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z",
  rocket: "M14 4c3-1 5-1 6 0 1 1 1 3 0 6l-7 7-6-6zM7 11l-4 1 3-4h4M13 17l-1 4 4-3v-4M6 15c-2 1-2 4-2 5 1 0 4 0 5-2M15 9h.01", bolt: "M13 2L5 14h6l-1 8 9-13h-6z",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4", bell: "M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4", shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4", gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2", chart: "M5 20V11M12 20V4M19 20v-7", save: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6", mail: "M3 6h18v12H3zM3 7l9 7 9-7", lock: "M6 11h12v9H6zM8 11V8a4 4 0 018 0v3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z", plus: "M12 5v14M5 12h14",
};
export type IconName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
