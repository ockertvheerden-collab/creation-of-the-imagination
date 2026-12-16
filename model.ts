export type Point = { x: number; y: number };
export type Stroke = { color: string; points: Point[] };

export const starterSketch: Stroke[] = [
  { color: '#20251F', points: [{ x: 0.23, y: 0.43 }, { x: 0.5, y: 0.2 }, { x: 0.77, y: 0.43 }] },
  { color: '#20251F', points: [{ x: 0.29, y: 0.4 }, { x: 0.29, y: 0.76 }, { x: 0.71, y: 0.76 }, { x: 0.71, y: 0.4 }] },
  { color: '#20251F', points: [{ x: 0.43, y: 0.76 }, { x: 0.43, y: 0.59 }, { x: 0.56, y: 0.59 }, { x: 0.56, y: 0.76 }] },
  { color: '#20251F', points: [{ x: 0.35, y: 0.48 }, { x: 0.42, y: 0.48 }, { x: 0.42, y: 0.55 }, { x: 0.35, y: 0.55 }, { x: 0.35, y: 0.48 }] },
  { color: '#20251F', points: [{ x: 0.58, y: 0.48 }, { x: 0.65, y: 0.48 }, { x: 0.65, y: 0.55 }, { x: 0.58, y: 0.55 }, { x: 0.58, y: 0.48 }] },
];

export function getClosedShapes(strokes: Stroke[]): Point[][] {
  return strokes.flatMap(({ points }) => {
    const clean: Point[] = [];
    for (const point of points) {
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
      const previous = clean[clean.length - 1];
      if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) > 0.003) {
        clean.push(point);
      }
    }

    if (clean.length > 2 && Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].y - clean[clean.length - 1].y) < 0.025) {
      clean.pop();
    }

    const sampled = clean.length > 120
      ? clean.filter((_, index) => index % Math.ceil(clean.length / 120) === 0)
      : clean;
    if (sampled.length < 3 || Math.abs(signedArea(sampled)) < 0.0002) return [];
    return [sampled];
  });
}

export function signedArea(points: Point[]): number {
  return points.reduce((area, point, index) => {
    const next = points[(index + 1) % points.length];
    return area + point.x * next.y - next.x * point.y;
  }, 0) / 2;
}

function polygonStroke(points: [number, number][]): Stroke {
  return { color: '#20251F', points: points.map(([x, y]) => ({ x, y })) };
}

function circleStroke(cx: number, cy: number, rx: number, ry = rx): Stroke {
  const points = Array.from({ length: 36 }, (_, index) => {
    const angle = (index / 36) * Math.PI * 2;
    return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
  });
  return { color: '#20251F', points };
}

function starStroke(): Stroke {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? 0.42 : 0.18;
    return { x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius };
  });
  return { color: '#20251F', points };
}

function heartStroke(): Stroke {
  const points = Array.from({ length: 48 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;
    const x = 16 * Math.sin(angle) ** 3;
    const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
    return { x: 0.5 + x / 42, y: 0.47 - y / 42 };
  });
  return { color: '#20251F', points };
}

function vaseStroke(): Stroke {
  const left = [
    { x: 0.42, y: 0.18 }, { x: 0.58, y: 0.18 }, { x: 0.58, y: 0.3 },
    { x: 0.66, y: 0.42 }, { x: 0.72, y: 0.62 }, { x: 0.67, y: 0.8 },
    { x: 0.33, y: 0.8 }, { x: 0.28, y: 0.62 }, { x: 0.34, y: 0.42 },
    { x: 0.42, y: 0.3 },
  ];
  return { color: '#20251F', points: left };
}

export function createStrokesFromPrompt(description: string): Stroke[] {
  const prompt = description.toLowerCase();
  const templates: { pattern: RegExp; create: () => Stroke[] }[] = [
    { pattern: /\b(star|asterisk)\b/, create: () => [starStroke()] },
    { pattern: /\b(heart|love)\b/, create: () => [heartStroke()] },
    {
      pattern: /\b(tree|pine|forest)\b/,
      create: () => [
        polygonStroke([[0.5, 0.12], [0.2, 0.57], [0.8, 0.57]]),
        polygonStroke([[0.5, 0.34], [0.12, 0.72], [0.88, 0.72]]),
        polygonStroke([[0.42, 0.65], [0.58, 0.65], [0.58, 0.91], [0.42, 0.91]]),
      ],
    },
    {
      pattern: /\b(rocket|spaceship)\b/,
      create: () => [
        polygonStroke([[0.5, 0.08], [0.69, 0.4], [0.69, 0.69], [0.83, 0.83], [0.65, 0.8], [0.5, 0.94], [0.35, 0.8], [0.17, 0.83], [0.31, 0.69], [0.31, 0.4]]),
        circleStroke(0.5, 0.49, 0.09),
      ],
    },
    {
      pattern: /\b(mountain|mountains|peak)\b/,
      create: () => [polygonStroke([[0.12, 0.83], [0.48, 0.18], [0.62, 0.48], [0.72, 0.34], [0.9, 0.83]])],
    },
    {
      pattern: /\b(mug|cup)\b/,
      create: () => [
        polygonStroke([[0.28, 0.25], [0.7, 0.25], [0.66, 0.79], [0.33, 0.79]]),
        circleStroke(0.73, 0.5, 0.14, 0.2),
      ],
    },
    {
      pattern: /\b(robot|android)\b/,
      create: () => [
        polygonStroke([[0.37, 0.13], [0.63, 0.13], [0.68, 0.37], [0.32, 0.37]]),
        polygonStroke([[0.31, 0.42], [0.69, 0.42], [0.74, 0.7], [0.26, 0.7]]),
        polygonStroke([[0.34, 0.74], [0.47, 0.74], [0.46, 0.92], [0.33, 0.92]]),
        polygonStroke([[0.53, 0.74], [0.66, 0.74], [0.67, 0.92], [0.54, 0.92]]),
        circleStroke(0.43, 0.25, 0.035),
        circleStroke(0.57, 0.25, 0.035),
      ],
    },
    {
      pattern: /\b(flower|blossom)\b/,
      create: () => [
        ...Array.from({ length: 5 }, (_, index) => {
          const angle = (index / 5) * Math.PI * 2;
          return circleStroke(0.5 + Math.cos(angle) * 0.14, 0.36 + Math.sin(angle) * 0.14, 0.1, 0.13);
        }),
        circleStroke(0.5, 0.36, 0.085),
        polygonStroke([[0.47, 0.48], [0.53, 0.48], [0.53, 0.88], [0.47, 0.88]]),
        polygonStroke([[0.49, 0.67], [0.37, 0.58], [0.44, 0.75]]),
      ],
    },
    {
      pattern: /\b(car|vehicle)\b/,
      create: () => [
        polygonStroke([[0.15, 0.58], [0.25, 0.58], [0.36, 0.38], [0.66, 0.38], [0.79, 0.58], [0.88, 0.62], [0.86, 0.78], [0.15, 0.78]]),
        circleStroke(0.31, 0.77, 0.095),
        circleStroke(0.7, 0.77, 0.095),
      ],
    },
    {
      pattern: /\bfish\b/,
      create: () => [
        polygonStroke([[0.12, 0.5], [0.23, 0.35], [0.5, 0.29], [0.74, 0.4], [0.88, 0.5], [0.74, 0.6], [0.5, 0.71], [0.23, 0.65]]),
        polygonStroke([[0.24, 0.64], [0.31, 0.84], [0.45, 0.7]]),
        circleStroke(0.7, 0.46, 0.025),
      ],
    },
    { pattern: /\b(vase|bottle|pottery|pot)\b/, create: () => [vaseStroke()] },
    { pattern: /\b(house|home|cabin|greenhouse|shelter)\b/, create: () => starterSketch },
    { pattern: /\b(moon|planet|ball|orb|sphere)\b/, create: () => [circleStroke(0.5, 0.5, 0.34)] },
  ];

  const match = templates
    .map((template) => ({ template, index: prompt.search(template.pattern) }))
    .filter((entry) => entry.index >= 0)
    .sort((left, right) => left.index - right.index)[0];
  return match ? match.template.create() : [vaseStroke()];
}

function triangulate(points: Point[]): number[][] {
  const orientation = Math.sign(signedArea(points));
  const remaining = points.map((_, index) => index);
  const triangles: number[][] = [];
  let attempts = 0;

  while (remaining.length > 3 && attempts < points.length * points.length) {
    let clipped = false;
    for (let cursor = 0; cursor < remaining.length; cursor += 1) {
      const previous = remaining[(cursor + remaining.length - 1) % remaining.length];
      const current = remaining[cursor];
      const next = remaining[(cursor + 1) % remaining.length];
      const a = points[previous];
      const b = points[current];
      const c = points[next];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (cross * orientation <= 1e-10) continue;

      const containsPoint = remaining.some((index) =>
        index !== previous && index !== current && index !== next && pointInTriangle(points[index], a, b, c));
      if (containsPoint) continue;

      triangles.push([previous, current, next]);
      remaining.splice(cursor, 1);
      clipped = true;
      break;
    }
    if (!clipped) return [];
    attempts += 1;
  }

  if (remaining.length === 3) triangles.push(remaining);
  return triangles;
}

function pointInTriangle(point: Point, a: Point, b: Point, c: Point): boolean {
  const sign = (p1: Point, p2: Point, p3: Point) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const first = sign(point, a, b);
  const second = sign(point, b, c);
  const third = sign(point, c, a);
  return (first >= 0 && second >= 0 && third >= 0) || (first <= 0 && second <= 0 && third <= 0);
}

export function createObj(strokes: Stroke[], depth: number): string {
  const shapes = getClosedShapes(strokes);
  if (shapes.length === 0) throw new Error('Draw or describe a closed shape before exporting.');

  const allPoints = shapes.flat();
  const minX = Math.min(...allPoints.map((point) => point.x));
  const maxX = Math.max(...allPoints.map((point) => point.x));
  const minY = Math.min(...allPoints.map((point) => point.y));
  const maxY = Math.max(...allPoints.map((point) => point.y));
  const scale = 100 / Math.max(maxX - minX, maxY - minY, 0.01);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const thickness = depth * 2.5;
  const lines = ['# Creation of the Imagination - extruded sketch', 'o CreationOfTheImagination'];
  let vertexOffset = 1;

  for (const shape of shapes) {
    const vertices = shape.map((point) => ({
      x: (point.x - centerX) * scale,
      y: (centerY - point.y) * scale,
    }));
    const triangles = triangulate(vertices);
    if (triangles.length === 0) throw new Error('A sketch outline crosses itself and cannot be rendered as a solid.');

    vertices.forEach((point) => lines.push(`v ${point.x.toFixed(3)} ${point.y.toFixed(3)} 0`));
    vertices.forEach((point) => lines.push(`v ${point.x.toFixed(3)} ${point.y.toFixed(3)} ${thickness.toFixed(3)}`));

    for (const [a, b, c] of triangles) {
      lines.push(`f ${vertexOffset + c} ${vertexOffset + b} ${vertexOffset + a}`);
      lines.push(`f ${vertexOffset + vertices.length + a} ${vertexOffset + vertices.length + b} ${vertexOffset + vertices.length + c}`);
    }
    for (let index = 0; index < vertices.length; index += 1) {
      const next = (index + 1) % vertices.length;
      const frontA = vertexOffset + index;
      const frontB = vertexOffset + next;
      const backA = vertexOffset + vertices.length + index;
      const backB = vertexOffset + vertices.length + next;
      lines.push(`f ${frontA} ${frontB} ${backB} ${backA}`);
    }
    vertexOffset += vertices.length * 2;
  }

  return `${lines.join('\n')}\n`;
}
