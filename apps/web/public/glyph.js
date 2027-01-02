const shapes = {
  close:"M6 6l12 12M6 18 18 6", menu:"M3 6h18M3 12h18M3 18h18",
  copy:"M8 8h12v13H8zM4 16H3V3h12v1", side:"M3 4h18v16H3zM9 4v16",
  pen:"M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4", send:"M12 20V4m-7 7 7-7 7 7",
  stop:"M6 6h12v12H6Z", web:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
  sun:"M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  moon:"M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
  week:"M4 5h16v16H4zM4 10h16M8 3v4m8-4v4",

  down:"m6 9 6 6 6-6", plus:"M5 12h14M12 5v14", minus:"M5 12h14", back:"M20 12H4m6-6-6 6 6 6",
  file:"M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4",
  bell:"M5 11a7 7 0 0 1 14 0q0 4 2 6H3q2-2 2-6m5 9q2 2 4 0",
  search:"M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z",
  settings:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  arrow:"M4 12h16m-6-6 6 6-6 6", out:"M5 19 19 5M7 5h12v12",
  voice:"M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6",
  chat:"M5 17 3 21l6-2h8a4 4 0 0 0 4-4V8a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v5q0 3 2 4M8 10h8m-8 4h4",
  map:"M11 5a2 2 0 1 0 4 0 2 2 0 0 0-4 0M3 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0M17 16a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 15l6-8m2 0 4 7M7 17l10-1",
  list:"M4 6h1m0 6H4m0 6h1M9 6h11M9 12h11M9 18h11",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  check:"m5 12 4 4L19 6M21 12a9 9 0 1 1-8-9",
  repeat:"M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6m6 4a8 8 0 0 1-14 3l-2-3m0 6v-6h6",
  books:"M4 4v16M9 4v16m5-15 5 14"
};
const aliases={mic:"voice",talk:"chat",wave:"chat",rooms:"back",shelf:"back",attach:"plus",book:"books",month:"week",flag:"clock"};
export function glyph(key) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns,"svg"), path = document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  svg.setAttribute("class","icon line-icon");
  path.setAttribute("d",shapes[aliases[key] ?? key] ?? shapes.chat); svg.append(path);
  return svg;
}
