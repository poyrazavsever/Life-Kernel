// Seven real calendar buckets. Empty days carry no invented progress.
export function series(start, events) {
  return Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(start + "T00:00Z");
    day.setUTCDate(day.getUTCDate() + offset);
    const date = day.toISOString().slice(0, 10);
    const total = events.reduce((sum, e) => sum + (e.date === date ? e.minutes ?? 1 : 0), 0);
    return { date, total };
  });
}

// Smooth the transitions without overshooting the recorded values.
export function plot(values) {
  const max = Math.max(...values, 1);
  const points = values.map((value,i) => [6 + i * 48, 65 - 52 * value / max]);
  const path = points.map(([x,y],i) => i
    ? "C" + (x-24) + " " + points[i-1][1] + " " + (x-24) + " " + y + " " + x + " " + y
    : "M" + x + " " + y).join(" ");
  return { path, points };
}
