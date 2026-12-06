export interface ChartCoordinate {
  x: number;
  y: number;
}

export function chartAxisTicks(maxValue: number, top: number, bottom: number) {
  return Array.from({ length: 5 }, (_, index) => ({
    value: maxValue * (1 - index / 4),
    y: top + ((bottom - top) * index) / 4,
  }));
}

export function smoothChartPath(points: ChartCoordinate[]) {
  if (!points.length) return '';

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const previous = points[index - 1] ?? current;
    const after = points[index + 2] ?? next;
    const control1 = {
      x: current.x + (next.x - previous.x) / 6,
      y: current.y + (next.y - previous.y) / 6,
    };
    const control2 = {
      x: next.x - (after.x - current.x) / 6,
      y: next.y - (after.y - current.y) / 6,
    };
    path += ` C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${next.x} ${next.y}`;
  }
  return path;
}
