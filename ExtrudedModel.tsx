import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, Stop } from 'react-native-svg';
import { getClosedShapes, type Point, type Stroke } from './model';

export type Material = {
  name: string;
  color: string;
  shade: string;
  light: string;
};

function pathFor(points: Point[]): string {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ') + ' Z';
}

function polygonArea(points: Point[]): number {
  return points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0) / 2;
}

export function ExtrudedModel({ strokes, material, depth, angle, final = false }: {
  strokes: Stroke[];
  material: Material;
  depth: number;
  angle: number;
  final?: boolean;
}) {
  const shapes = useMemo(() => getClosedShapes(strokes), [strokes]);
  const geometry = useMemo(() => {
    if (shapes.length === 0) return [];
    const points = shapes.flat();
    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(...points.map((point) => point.y));
    const fit = Math.min(196 / Math.max(maxX - minX, 0.01), 166 / Math.max(maxY - minY, 0.01));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const vectorLength = 6 + depth * 4.1;
    const radians = ((angle - 45) * Math.PI) / 180;
    const yaw = (angle * Math.PI) / 180;
    const horizontalScale = 0.45 + 0.55 * Math.abs(Math.cos(yaw));
    const extrusion = { x: Math.cos(radians) * vectorLength, y: Math.sin(radians) * vectorLength };

    return shapes.map((shape) => {
      const front = shape.map((point) => ({
        x: 160 + (point.x - centerX) * fit * horizontalScale,
        y: 134 + (point.y - centerY) * fit,
      }));
      const back = front.map((point) => ({ x: point.x + extrusion.x, y: point.y + extrusion.y }));
      const area = polygonArea(front);
      const sideFaces = front.map((point, index) => {
        const next = (index + 1) % front.length;
        const edge = { x: front[next].x - point.x, y: front[next].y - point.y };
        const facing = (edge.x * extrusion.y - edge.y * extrusion.x) * Math.sign(area);
        return { points: [point, front[next], back[next], back[index]], facing };
      }).filter((face) => face.facing > 0);

      return { frontPath: pathFor(front), backPath: pathFor(back), sideFaces };
    });
  }, [angle, depth, shapes]);

  const texturePath = material.name === 'Sea glass'
    ? 'M0 8Q5 3 10 8T20 8 M0 18Q5 13 10 18T20 18'
    : material.name === 'Sunstone'
      ? 'M-2 14L14-2 M4 20L20 4'
      : material.name === 'Lavender'
        ? 'M4 0V20 M12 0V20 M0 5H2 M0 15H2'
        : 'M0 5H20 M0 13H20';

  return (
    <View style={styles.scene}>
      <Svg width="100%" height="100%" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <LinearGradient id="face-shine" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={material.light} stopOpacity="0.92" />
            <Stop offset="100%" stopColor={material.color} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id="side-shade" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={material.color} />
            <Stop offset="100%" stopColor={material.shade} />
          </LinearGradient>
          <Pattern id="surface-grain" width={final ? 16 : 20} height={final ? 16 : 20} patternUnits="userSpaceOnUse">
            <Path d={texturePath} stroke={material.shade} strokeWidth={final ? 0.8 : 0.55} opacity={final ? '0.2' : '0.16'} />
          </Pattern>
          {geometry.map((shape, index) => (
            <ClipPath key={index} id={`shape-clip-${index}`}>
              <Path d={shape.frontPath} />
            </ClipPath>
          ))}
        </Defs>
        <Ellipse cx="160" cy="217" rx="112" ry="17" fill="#6D695D" opacity="0.1" />
        <Ellipse cx="160" cy="215" rx="75" ry="9" fill="#6D695D" opacity="0.08" />
        <G opacity="0.24" stroke="#C9C6BB" strokeWidth="0.8">
          <Path d="M56 207H265 M78 216H244 M98 225H222" />
          <Path d="M110 197L132 232 M149 197L160 232 M188 197L177 232 M227 197L204 232" />
        </G>
        {geometry.map((shape, index) => (
          <G key={index}>
            <Path d={shape.backPath} fill={material.shade} opacity="0.8" />
            {shape.sideFaces.map((face, faceIndex) => (
              <Path
                key={faceIndex}
                d={pathFor(face.points)}
                fill="url(#side-shade)"
                stroke={material.shade}
                strokeWidth="0.65"
                strokeLinejoin="round"
              />
            ))}
            <Path d={shape.frontPath} fill="url(#face-shine)" stroke={material.shade} strokeWidth="1.8" strokeLinejoin="round" />
            <Path d={shape.frontPath} fill="url(#surface-grain)" clipPath={`url(#shape-clip-${index})`} />
            <Path d={shape.frontPath} fill="none" stroke={material.light} strokeWidth="0.65" opacity="0.7" strokeLinejoin="round" />
          </G>
        ))}
        <Ellipse cx="160" cy="217" rx="112" ry="17" fill="none" stroke="#D8D4C9" strokeWidth="0.8" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', height: '100%' },
});
