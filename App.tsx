import { StatusBar } from 'expo-status-bar';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useState } from 'react';

type Point = { x: number; y: number };
type Stroke = { color: string; points: Point[] };
type Mode = 'sketch' | 'text';

const ink = '#20251F';
const muted = '#777B72';
const accent = '#C95F42';
const paper = '#F8F7F2';

const starterSketch: Stroke[] = [
  { color: ink, points: [{ x: 0.23, y: 0.43 }, { x: 0.5, y: 0.2 }, { x: 0.77, y: 0.43 }] },
  { color: ink, points: [{ x: 0.29, y: 0.4 }, { x: 0.29, y: 0.76 }, { x: 0.71, y: 0.76 }, { x: 0.71, y: 0.4 }] },
  { color: ink, points: [{ x: 0.43, y: 0.76 }, { x: 0.43, y: 0.59 }, { x: 0.56, y: 0.59 }, { x: 0.56, y: 0.76 }] },
  { color: ink, points: [{ x: 0.35, y: 0.48 }, { x: 0.42, y: 0.48 }, { x: 0.42, y: 0.55 }, { x: 0.35, y: 0.55 }, { x: 0.35, y: 0.48 }] },
  { color: ink, points: [{ x: 0.58, y: 0.48 }, { x: 0.65, y: 0.48 }, { x: 0.65, y: 0.55 }, { x: 0.58, y: 0.55 }, { x: 0.58, y: 0.48 }] },
];

const materials = [
  { name: 'Terracotta', color: '#D78668', shade: '#AD5946', light: '#E8B59A' },
  { name: 'Sea glass', color: '#78AAA0', shade: '#4C827B', light: '#A8D0C3' },
  { name: 'Sunstone', color: '#D5A34F', shade: '#A87831', light: '#F0D18B' },
  { name: 'Lavender', color: '#9A8BB9', shade: '#71648F', light: '#C6B9DB' },
];

function LineSegment({ from, to, color, width, height }: {
  from: Point;
  to: Point;
  color: string;
  width: number;
  height: number;
}) {
  const x1 = from.x * width;
  const y1 = from.y * height;
  const x2 = to.x * width;
  const y2 = to.y * height;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1);

  if (length < 1) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.line,
        {
          backgroundColor: color,
          width: length,
          left: (x1 + x2) / 2 - length / 2,
          top: (y1 + y2) / 2 - 1.5,
          transform: [{ rotate: `${angle}rad` }],
        },
      ]}
    />
  );
}

function DrawingPad({ color, strokes, onStrokesChange }: {
  color: string;
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
}) {
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [activePoints, setActivePoints] = useState<Point[]>([]);
  const normalizePoint = (locationX: number, locationY: number) => ({
    x: Math.max(0, Math.min(1, locationX / size.width)),
    y: Math.max(0, Math.min(1, locationY / size.height)),
  });

  const allStrokes = activePoints.length > 1
    ? [...strokes, { color, points: activePoints }]
    : strokes;

  return (
    <View
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(event) => setActivePoints([normalizePoint(event.nativeEvent.locationX, event.nativeEvent.locationY)])}
      onResponderMove={(event) => {
        const point = normalizePoint(event.nativeEvent.locationX, event.nativeEvent.locationY);
        setActivePoints((points) => [...points, point]);
      }}
      onResponderRelease={() => {
        if (activePoints.length > 1) onStrokesChange([...strokes, { color, points: activePoints }]);
        setActivePoints([]);
      }}
      onResponderTerminate={() => setActivePoints([])}
      onStartShouldSetResponder={() => true}
      style={styles.drawingPad}
    >
      <View pointerEvents="none" style={styles.canvasGrid}>
        <View style={[styles.gridLine, styles.gridVerticalOne]} />
        <View style={[styles.gridLine, styles.gridVerticalTwo]} />
        <View style={[styles.gridLine, styles.gridHorizontalOne]} />
        <View style={[styles.gridLine, styles.gridHorizontalTwo]} />
      </View>
      {allStrokes.map((stroke, strokeIndex) => stroke.points.slice(1).map((point, pointIndex) => (
        <LineSegment
          key={`${strokeIndex}-${pointIndex}`}
          from={stroke.points[pointIndex]}
          to={point}
          color={stroke.color}
          width={size.width}
          height={size.height}
        />
      )))}
      {strokes.length === 0 && activePoints.length === 0 && (
        <View pointerEvents="none" style={styles.canvasHint}>
          <Text style={styles.canvasHintTitle}>Your sketch starts here</Text>
          <Text style={styles.canvasHintBody}>Draw a shape with your finger</Text>
        </View>
      )}
      <View pointerEvents="none" style={styles.canvasCorner}>
        <Text style={styles.canvasCornerText}>2D CANVAS</Text>
      </View>
    </View>
  );
}

function ModelPreview({ material, depth, rotation }: {
  material: (typeof materials)[number];
  depth: number;
  rotation: number;
}) {
  return (
    <View style={styles.modelStage}>
      <View style={styles.modelFloor} />
      <View style={[styles.modelGroup, { transform: [{ rotateZ: `${rotation}deg` }] }]}>
        <View style={[styles.modelShadow, { width: 140 + depth * 12 }]} />
        {Array.from({ length: depth }, (_, index) => (
          <View
            key={index}
            style={[
              styles.modelLayer,
              {
                backgroundColor: material.shade,
                bottom: 34 + index * 13,
                left: 44 + index * 7,
              },
            ]}
          />
        ))}
        <View style={[styles.modelSide, { backgroundColor: material.shade, borderColor: material.shade }]} />
        <View style={[styles.modelFace, { backgroundColor: material.color, borderColor: material.shade }]}>
          <View style={[styles.modelRoof, { backgroundColor: material.light }]} />
          <View style={[styles.modelWindow, { backgroundColor: material.light }]} />
          <View style={[styles.modelDoor, { backgroundColor: material.shade }]} />
          <View style={[styles.modelHighlight, { backgroundColor: material.light }]} />
        </View>
        <View style={[styles.modelTop, { backgroundColor: material.light }]} />
      </View>
      <View style={styles.axisTag}>
        <Text style={styles.axisTagText}>3D PREVIEW</Text>
      </View>
    </View>
  );
}

export default function App() {
  const [mode, setMode] = useState<Mode>('sketch');
  const [screen, setScreen] = useState<'edit' | 'preview'>('edit');
  const [strokes, setStrokes] = useState(starterSketch);
  const [brushColor, setBrushColor] = useState(ink);
  const [prompt, setPrompt] = useState('');
  const [depth, setDepth] = useState(4);
  const [rotation, setRotation] = useState(-8);
  const [materialIndex, setMaterialIndex] = useState(0);
  const [notice, setNotice] = useState('');
  const material = materials[materialIndex];

  const resetSketch = () => setStrokes([]);
  const requestGeneration = () => {
    const description = mode === 'text' ? prompt.trim() : 'your sketch';
    if (mode === 'text' && !description) {
      setNotice('Add a short description first, then preview your idea.');
      return;
    }
    setNotice(`Your ${description} is ready for the AI renderer. Live 3D generation will be added in a future version.`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brandMark}>
            <View style={styles.brandMarkTop} />
            <View style={styles.brandMarkBottom} />
          </View>
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>Creation of the Imagination</Text>
            <Text style={styles.brandSubtitle}>A little studio for big ideas</Text>
          </View>
          <View style={styles.versionBadge}>
            <Text style={styles.versionBadgeText}>BETA</Text>
          </View>
        </View>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>MAKE SOMETHING REAL</Text>
          <Text style={styles.title}>From a little idea{'\n'}to a whole new world.</Text>
          <Text style={styles.introCopy}>Sketch it, shape it, then decide when it is ready to become 3D.</Text>
        </View>

        <View style={styles.steps}>
          <Step number="01" label="CREATE" active={screen === 'edit'} />
          <View style={styles.stepLine} />
          <Step number="02" label="PREVIEW" active={screen === 'preview'} />
          <View style={styles.stepLine} />
          <Step number="03" label="GENERATE" active={false} />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionKicker}>{screen === 'edit' ? '01 / YOUR IDEA' : '02 / SHAPE YOUR MODEL'}</Text>
              <Text style={styles.cardTitle}>{screen === 'edit' ? 'Start with an idea' : 'Make it yours'}</Text>
            </View>
            <View style={styles.stepCount}>
              <Text style={styles.stepCountText}>{screen === 'edit' ? '1 OF 3' : '2 OF 3'}</Text>
            </View>
          </View>

          {screen === 'edit' ? (
            <>
              <View style={styles.modeSwitch}>
                <ModeButton label="Draw a sketch" active={mode === 'sketch'} onPress={() => setMode('sketch')} />
                <ModeButton label="Describe it" active={mode === 'text'} onPress={() => setMode('text')} />
              </View>
              {mode === 'sketch' ? (
                <>
                  <View style={styles.canvasToolbar}>
                    <Text style={styles.canvasLabel}>YOUR DRAWING</Text>
                    <Pressable onPress={resetSketch} hitSlop={8}>
                      <Text style={styles.textButton}>CLEAR CANVAS</Text>
                    </Pressable>
                  </View>
                  <DrawingPad color={brushColor} strokes={strokes} onStrokesChange={setStrokes} />
                  <View style={styles.brushRow}>
                    <Text style={styles.brushLabel}>PEN</Text>
                    {[ink, accent, '#668677', '#D6A14A'].map((color) => (
                      <Pressable
                        key={color}
                        accessibilityRole="button"
                        accessibilityLabel={`Choose ${color} pen`}
                        onPress={() => setBrushColor(color)}
                        style={[styles.brushDot, { backgroundColor: color }, brushColor === color && styles.brushDotSelected]}
                      />
                    ))}
                    <Text style={styles.canvasNote}>Draw with your finger</Text>
                  </View>
                </>
              ) : (
                <View style={styles.promptCard}>
                  <Text style={styles.promptLabel}>DESCRIBE YOUR 3D IDEA</Text>
                  <TextInput
                    accessibilityLabel="Describe the model you want to make"
                    multiline
                    maxLength={280}
                    onChangeText={setPrompt}
                    placeholder="A tiny greenhouse on the moon, with glass walls and a copper door..."
                    placeholderTextColor="#96988F"
                    style={styles.promptInput}
                    textAlignVertical="top"
                    value={prompt}
                  />
                  <View style={styles.promptFooter}>
                    <Text style={styles.promptHint}>A few details help shape your preview</Text>
                    <Text style={styles.promptCount}>{prompt.length}/280</Text>
                  </View>
                </View>
              )}
              <View style={styles.tipRow}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>No need to be perfect. You can refine it in the next step.</Text>
              </View>
              <PrimaryButton label="Continue to 3D preview" onPress={() => { setNotice(''); setScreen('preview'); }} />
            </>
          ) : (
            <>
              <ModelPreview material={material} depth={depth} rotation={rotation} />
              <View style={styles.controls}>
                <View style={styles.controlHeader}>
                  <Text style={styles.controlLabel}>EXTRUSION DEPTH</Text>
                  <Text style={styles.controlValue}>{depth} layers</Text>
                </View>
                <View style={styles.depthControls}>
                  <Pressable
                    accessibilityLabel="Reduce model depth"
                    onPress={() => setDepth((value) => Math.max(1, value - 1))}
                    style={styles.adjustButton}
                  >
                    <Text style={styles.adjustButtonText}>-</Text>
                  </Pressable>
                  <View style={styles.depthTrack}>
                    {Array.from({ length: 6 }, (_, index) => (
                      <View key={index} style={[styles.depthSegment, index < depth && styles.depthSegmentActive]} />
                    ))}
                  </View>
                  <Pressable
                    accessibilityLabel="Increase model depth"
                    onPress={() => setDepth((value) => Math.min(6, value + 1))}
                    style={styles.adjustButton}
                  >
                    <Text style={styles.adjustButtonText}>+</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.controls}>
                <View style={styles.controlHeader}>
                  <Text style={styles.controlLabel}>SURFACE & COLOUR</Text>
                  <Text style={styles.controlValue}>{material.name}</Text>
                </View>
                <View style={styles.materialRow}>
                  {materials.map((option, index) => (
                    <Pressable
                      key={option.name}
                      accessibilityRole="button"
                      accessibilityLabel={`${option.name} material`}
                      onPress={() => setMaterialIndex(index)}
                      style={[styles.materialOption, index === materialIndex && styles.materialOptionSelected]}
                    >
                      <View style={[styles.materialSwatch, { backgroundColor: option.color }]}>
                        <View style={[styles.swatchHighlight, { backgroundColor: option.light }]} />
                      </View>
                      <Text style={[styles.materialName, index === materialIndex && styles.materialNameSelected]}>
                        {option.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.controls}>
                <View style={styles.controlHeader}>
                  <Text style={styles.controlLabel}>ROTATE YOUR MODEL</Text>
                  <Text style={styles.controlValue}>{rotation} deg</Text>
                </View>
                <View style={styles.rotationRow}>
                  <Pressable onPress={() => setRotation((value) => value - 15)} style={styles.rotationButton}>
                    <Text style={styles.rotationButtonText}>- 15 deg</Text>
                  </Pressable>
                  <Pressable onPress={() => setRotation(0)} style={styles.rotationButton}>
                    <Text style={styles.rotationButtonText}>FRONT</Text>
                  </Pressable>
                  <Pressable onPress={() => setRotation((value) => value + 15)} style={styles.rotationButton}>
                    <Text style={styles.rotationButtonText}>+ 15 deg</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.tipRow}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>This is a demo preview. Adjust everything before final generation.</Text>
              </View>
              <View style={styles.previewActions}>
                <Pressable onPress={() => { setNotice(''); setScreen('edit'); }} style={styles.backButton}>
                  <Text style={styles.backButtonText}>Back to edit</Text>
                </Pressable>
                <PrimaryButton label="Generate with AI" onPress={requestGeneration} />
              </View>
              <Text style={styles.aiCaption}>AI MODEL GENERATION IS A DEMO IN THIS VERSION</Text>
            </>
          )}

          {notice ? (
            <View accessibilityRole="alert" style={styles.notice}>
              <Text style={styles.noticeText}>{notice}</Text>
              <Pressable accessibilityLabel="Dismiss message" onPress={() => setNotice('')}>
                <Text style={styles.noticeClose}>OK</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerMark}>MADE FOR THE THINGS YOU HAVEN&apos;T IMAGINED YET</Text>
          <Text style={styles.footerNote}>An early look at your future creative studio</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ number, label, active }: { number: string; label: string; active: boolean }) {
  return (
    <View style={styles.step}>
      <View style={[styles.stepNumber, active && styles.stepNumberActive]}>
        <Text style={[styles.stepNumberText, active && styles.stepNumberTextActive]}>{number}</Text>
      </View>
      <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>{label}</Text>
    </View>
  );
}

function ModeButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.modeButton, active && styles.modeButtonActive]}
    >
      <Text style={[styles.modeButtonText, active && styles.modeButtonTextActive]}>{label}</Text>
    </Pressable>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.primaryButton}>
      <Text style={styles.primaryButtonText}>{label}</Text>
      <Text style={styles.primaryButtonArrow}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: paper },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 34, width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 34 },
  brandMark: { width: 34, height: 34, marginRight: 10, justifyContent: 'center' },
  brandMarkTop: { width: 21, height: 12, backgroundColor: accent, borderTopLeftRadius: 3, borderTopRightRadius: 8, transform: [{ rotate: '-22deg' }], marginLeft: 5 },
  brandMarkBottom: { width: 25, height: 11, backgroundColor: '#303B32', borderBottomLeftRadius: 8, borderBottomRightRadius: 3, transform: [{ rotate: '-22deg' }], marginTop: -1 },
  brandCopy: { flex: 1 },
  brandName: { color: ink, fontSize: 14, fontWeight: '700', letterSpacing: -0.3 },
  brandSubtitle: { color: muted, fontSize: 11, marginTop: 2 },
  versionBadge: { borderWidth: 1, borderColor: '#D9D8D0', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  versionBadgeText: { color: muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.2 },
  intro: { marginBottom: 24 },
  eyebrow: { color: accent, fontSize: 10, fontWeight: '800', letterSpacing: 2, marginBottom: 11 },
  title: { color: ink, fontSize: 33, lineHeight: 37, fontWeight: '700', letterSpacing: -1.5 },
  introCopy: { color: muted, fontSize: 14, lineHeight: 21, marginTop: 11, maxWidth: 340 },
  steps: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepNumber: { width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: '#DBDAD2', alignItems: 'center', justifyContent: 'center' },
  stepNumberActive: { backgroundColor: ink, borderColor: ink },
  stepNumberText: { color: muted, fontSize: 9, fontWeight: '700' },
  stepNumberTextActive: { color: '#FFFDF8' },
  stepLabel: { color: '#999A91', fontSize: 9, fontWeight: '700', letterSpacing: 0.7 },
  stepLabelActive: { color: ink },
  stepLine: { flex: 1, height: 1, backgroundColor: '#DFDED6', marginHorizontal: 9 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9E8E1', borderRadius: 18, padding: 17, shadowColor: '#514C3D', shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 17 },
  sectionKicker: { color: accent, fontSize: 9, fontWeight: '800', letterSpacing: 1.5, marginBottom: 5 },
  cardTitle: { color: ink, fontSize: 19, fontWeight: '700', letterSpacing: -0.5 },
  stepCount: { backgroundColor: '#F4F2EB', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  stepCountText: { color: muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  modeSwitch: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  modeButton: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: '#E5E4DD', backgroundColor: '#FFFFFF' },
  modeButtonActive: { backgroundColor: '#F5EEE8', borderColor: '#E4C5B7' },
  modeButtonText: { color: muted, fontSize: 12, fontWeight: '600' },
  modeButtonTextActive: { color: '#9E503B' },
  canvasToolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  canvasLabel: { color: muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  textButton: { color: accent, fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  drawingPad: { height: 248, backgroundColor: '#F9F8F3', borderWidth: 1, borderColor: '#E9E7DD', borderRadius: 12, overflow: 'hidden' },
  canvasGrid: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  gridLine: { position: 'absolute', backgroundColor: '#E9E8E0' },
  gridVerticalOne: { width: 1, height: '100%', left: '33%' },
  gridVerticalTwo: { width: 1, height: '100%', left: '66%' },
  gridHorizontalOne: { height: 1, width: '100%', top: '33%' },
  gridHorizontalTwo: { height: 1, width: '100%', top: '66%' },
  line: { position: 'absolute', height: 3, borderRadius: 2 },
  canvasHint: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  canvasHintTitle: { color: '#777B72', fontSize: 14, fontWeight: '600' },
  canvasHintBody: { color: '#9A9B93', fontSize: 11, marginTop: 5 },
  canvasCorner: { position: 'absolute', right: 9, bottom: 8, backgroundColor: '#FFFFFFD9', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 4 },
  canvasCornerText: { color: muted, fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  brushRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12, marginBottom: 4 },
  brushLabel: { color: muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.9, marginRight: 2 },
  brushDot: { width: 17, height: 17, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF' },
  brushDotSelected: { width: 20, height: 20, borderWidth: 2, borderColor: '#E2B9A9' },
  canvasNote: { color: muted, fontSize: 10, marginLeft: 'auto' },
  promptCard: { borderWidth: 1, borderColor: '#E9E7DD', borderRadius: 12, padding: 13, backgroundColor: '#F9F8F3' },
  promptLabel: { color: muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  promptInput: { minHeight: 145, color: ink, fontSize: 14, lineHeight: 21, paddingHorizontal: 0, paddingTop: 12 },
  promptFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#E8E6DE', paddingTop: 9 },
  promptHint: { color: muted, fontSize: 10 },
  promptCount: { color: muted, fontSize: 10 },
  tipRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 14 },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D8A85D', marginRight: 8 },
  tipText: { flex: 1, color: muted, fontSize: 10, lineHeight: 15 },
  primaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: ink, borderRadius: 10, paddingHorizontal: 15 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  primaryButtonArrow: { color: '#E7B8A7', fontSize: 17, marginLeft: 10, marginTop: -2 },
  modelStage: { height: 265, backgroundColor: '#F5F3ED', borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 18 },
  modelFloor: { position: 'absolute', width: 245, height: 76, borderRadius: 130, backgroundColor: '#EAE7DE', bottom: 31 },
  modelGroup: { width: 210, height: 205, alignItems: 'center', justifyContent: 'center' },
  modelShadow: { position: 'absolute', height: 18, borderRadius: 20, backgroundColor: '#C5C2B8', bottom: 24, opacity: 0.55 },
  modelLayer: { position: 'absolute', width: 118, height: 22, borderRadius: 4, opacity: 0.76 },
  modelFace: { position: 'absolute', width: 112, height: 120, bottom: 40, left: 49, borderRadius: 7, borderWidth: 2, overflow: 'hidden' },
  modelSide: { position: 'absolute', width: 22, height: 111, bottom: 44, right: 25, borderTopRightRadius: 5, borderBottomRightRadius: 5, transform: [{ skewY: '-24deg' }] },
  modelRoof: { position: 'absolute', width: 82, height: 10, top: 24, left: 13, borderRadius: 5, transform: [{ rotate: '-29deg' }] },
  modelWindow: { position: 'absolute', width: 22, height: 22, top: 51, left: 15, borderRadius: 4 },
  modelDoor: { position: 'absolute', width: 25, height: 43, bottom: 0, left: 42, borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  modelHighlight: { position: 'absolute', width: 3, height: 86, left: 7, top: 15, borderRadius: 2, opacity: 0.7 },
  modelTop: { position: 'absolute', width: 112, height: 18, bottom: 158, left: 53, borderRadius: 4, transform: [{ skewX: '-35deg' }] },
  axisTag: { position: 'absolute', top: 12, right: 12, backgroundColor: '#FFFFFFC9', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 5 },
  axisTagText: { color: muted, fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  controls: { marginTop: 3, marginBottom: 17 },
  controlHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  controlLabel: { color: muted, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  controlValue: { color: ink, fontSize: 11, fontWeight: '700' },
  depthControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  adjustButton: { width: 32, height: 32, borderWidth: 1, borderColor: '#E7E5DC', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  adjustButtonText: { color: ink, fontSize: 18, lineHeight: 22 },
  depthTrack: { flex: 1, flexDirection: 'row', gap: 5 },
  depthSegment: { flex: 1, height: 5, borderRadius: 4, backgroundColor: '#E7E5DC' },
  depthSegmentActive: { backgroundColor: accent },
  materialRow: { flexDirection: 'row', gap: 8 },
  materialOption: { flex: 1, alignItems: 'center', paddingVertical: 7, borderWidth: 1, borderColor: 'transparent', borderRadius: 10 },
  materialOptionSelected: { backgroundColor: '#F8F6F0', borderColor: '#E7E2D6' },
  materialSwatch: { width: 30, height: 30, borderRadius: 10, alignItems: 'flex-start', justifyContent: 'flex-start', padding: 5, overflow: 'hidden' },
  swatchHighlight: { width: 9, height: 3, borderRadius: 2, transform: [{ rotate: '-35deg' }] },
  materialName: { color: muted, fontSize: 9, marginTop: 5 },
  materialNameSelected: { color: ink, fontWeight: '700' },
  rotationRow: { flexDirection: 'row', gap: 8 },
  rotationButton: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: '#E7E5DC', borderRadius: 8, paddingVertical: 9 },
  rotationButtonText: { color: ink, fontSize: 10, fontWeight: '700' },
  previewActions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  backButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11, borderWidth: 1, borderColor: '#E7E5DC', borderRadius: 10 },
  backButtonText: { color: ink, fontSize: 11, fontWeight: '600' },
  aiCaption: { textAlign: 'center', color: '#96968D', fontSize: 8, fontWeight: '800', letterSpacing: 1, marginTop: 11 },
  notice: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7EFE5', borderWidth: 1, borderColor: '#EBD8C4', borderRadius: 10, padding: 11, marginTop: 14 },
  noticeText: { flex: 1, color: '#705B47', fontSize: 11, lineHeight: 16, marginRight: 8 },
  noticeClose: { color: accent, fontSize: 10, fontWeight: '800', padding: 4 },
  footer: { alignItems: 'center', marginTop: 23 },
  footerMark: { color: '#9C9C92', fontSize: 8, fontWeight: '800', letterSpacing: 1.1, textAlign: 'center' },
  footerNote: { color: '#A5A59C', fontSize: 10, marginTop: 5 },
});
