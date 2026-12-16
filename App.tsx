import { StatusBar } from 'expo-status-bar';
import {
  Platform,
  Pressable,
  SafeAreaView,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useState } from 'react';
import { ExtrudedModel, type Material } from './ExtrudedModel';
import { createObj, createStrokesFromPrompt, getClosedShapes, starterSketch, type Point, type Stroke } from './model';

type Mode = 'sketch' | 'text';
type AppScreen = 'edit' | 'preview' | 'rendered';

const ink = '#20251F';
const muted = '#777B72';
const accent = '#C95F42';
const paper = '#F8F7F2';

const materials: Material[] = [
  { name: 'Terracotta', color: '#D78668', shade: '#AD5946', light: '#E8B59A' },
  { name: 'Sea glass', color: '#78AAA0', shade: '#4C827B', light: '#A8D0C3' },
  { name: 'Sunstone', color: '#D5A34F', shade: '#A87831', light: '#F0D18B' },
  { name: 'Lavender', color: '#9A8BB9', shade: '#71648F', light: '#C6B9DB' },
];

function getModelError(strokes: Stroke[], depth: number): string | null {
  if (getClosedShapes(strokes).length === 0) {
    return 'Draw a closed outline with at least three points to make a solid 3D model.';
  }
  try {
    createObj(strokes, depth);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : 'This outline could not be rendered as a solid.';
  }
}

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

export default function App() {
  const [mode, setMode] = useState<Mode>('sketch');
  const [screen, setScreen] = useState<AppScreen>('edit');
  const [strokes, setStrokes] = useState(starterSketch);
  const [undoStack, setUndoStack] = useState<Stroke[][]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[][]>([]);
  const [brushColor, setBrushColor] = useState(ink);
  const [prompt, setPrompt] = useState('');
  const [depth, setDepth] = useState(5);
  const [rotation, setRotation] = useState(0);
  const [materialIndex, setMaterialIndex] = useState(0);
  const [modelName, setModelName] = useState('Little house');
  const [renderedObj, setRenderedObj] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const material = materials[materialIndex];

  const updateStrokes = (next: Stroke[]) => {
    setUndoStack((history) => [...history, strokes]);
    setRedoStack([]);
    setStrokes(next);
  };
  const resetSketch = () => updateStrokes([]);
  const undo = () => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous) return;
    setRedoStack((history) => [...history, strokes]);
    setStrokes(previous);
    setUndoStack((history) => history.slice(0, -1));
  };
  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setUndoStack((history) => [...history, strokes]);
    setStrokes(next);
    setRedoStack((history) => history.slice(0, -1));
  };
  const continueToPreview = () => {
    const design = mode === 'text' ? prompt.trim() : '';
    if (mode === 'text' && !design) {
      setNotice('Describe an object first, or switch to drawing.');
      return;
    }

    const nextStrokes = mode === 'text' ? createStrokesFromPrompt(design) : strokes;
    const modelError = getModelError(nextStrokes, depth);
    if (modelError) {
      setNotice(modelError);
      return;
    }

    setNotice('');
    if (mode === 'text') {
      setStrokes(nextStrokes);
      setUndoStack([]);
      setRedoStack([]);
      setModelName(design);
    } else {
      setModelName('Hand-drawn model');
    }
    setRenderedObj(null);
    setScreen('preview');
  };
  const renderModel = () => {
    try {
      setRenderedObj(createObj(strokes, depth));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'This outline could not be rendered as a solid.');
      return;
    }
    setNotice('');
    setScreen('rendered');
  };
  const startNewIdea = () => {
    setStrokes([]);
    setUndoStack([]);
    setRedoStack([]);
    setPrompt('');
    setMode('sketch');
    setModelName('Untitled model');
    setRenderedObj(null);
    setNotice('');
    setScreen('edit');
  };
  const exportModel = async () => {
    try {
      if (!renderedObj) {
        setNotice('Render the final model before exporting it.');
        return;
      }
      const obj = renderedObj;
      const slug = modelName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      const fileName = `${slug || 'my-model'}.obj`;
      if (Platform.OS === 'web') {
        const file = new File([obj], fileName, { type: 'text/plain' });
        if (navigator.canShare?.({ files: [file] }) && navigator.share) {
          await navigator.share({ title: fileName, files: [file] });
        } else {
          const url = URL.createObjectURL(file);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      } else {
        const result = await Share.share({ title: fileName, message: `Save this OBJ mesh as ${fileName}:\n\n${obj}` });
        if (result.action === Share.dismissedAction) {
          setNotice('Sharing was cancelled. Your rendered model is still here.');
          return;
        }
      }
      setNotice(Platform.OS === 'web'
        ? `${fileName} is ready. Open it in a 3D editor.`
        : 'OBJ mesh data sent to your share menu. Save it as a .obj file to open in a 3D editor.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The model could not be exported.');
    }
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
          <Step number="03" label="RENDER" active={screen === 'rendered'} />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.sectionKicker}>
                {screen === 'edit' ? '01 / YOUR IDEA' : screen === 'preview' ? '02 / LIVE SOLID PREVIEW' : '03 / FINISHED MODEL'}
              </Text>
              <Text style={styles.cardTitle}>
                {screen === 'edit' ? 'Start with an idea' : screen === 'preview' ? 'Make it yours' : 'Your model is ready'}
              </Text>
            </View>
            <View style={styles.stepCount}>
              <Text style={styles.stepCountText}>{screen === 'edit' ? '1 OF 3' : screen === 'preview' ? '2 OF 3' : '3 OF 3'}</Text>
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
                    <View style={styles.canvasActions}>
                      <CanvasAction label="UNDO" onPress={undo} disabled={undoStack.length === 0} />
                      <CanvasAction label="REDO" onPress={redo} disabled={redoStack.length === 0} />
                      <CanvasAction label="CLEAR" onPress={resetSketch} disabled={strokes.length === 0} />
                    </View>
                  </View>
                  <DrawingPad color={brushColor} strokes={strokes} onStrokesChange={updateStrokes} />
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
                    <Text style={styles.promptHint}>Creates a local 3D draft from a matching shape</Text>
                    <Text style={styles.promptCount}>{prompt.length}/280</Text>
                  </View>
                  <View style={styles.promptSuggestions}>
                    {['A star', 'A little house', 'A red heart'].map((suggestion) => (
                      <Pressable key={suggestion} onPress={() => setPrompt(suggestion)} style={styles.suggestionChip}>
                        <Text style={styles.suggestionText}>{suggestion}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              <View style={styles.tipRow}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>Close your outline to give the model a solid face. You can refine it next.</Text>
              </View>
              <PrimaryButton label="Build my 3D preview" onPress={continueToPreview} />
            </>
          ) : (
            <>
              {screen === 'rendered' && (
                <View style={styles.renderComplete}>
                  <View style={styles.renderCheck}><Text style={styles.renderCheckText}>✓</Text></View>
                  <View style={styles.renderCopy}>
                    <Text style={styles.renderTitle}>Solid model rendered</Text>
                    <Text style={styles.renderSubtitle}>{modelName} · {getClosedShapes(strokes).length} extruded parts</Text>
                  </View>
                </View>
              )}
              <View style={[styles.modelStage, screen === 'rendered' && styles.modelStageFinal]}>
                <ExtrudedModel
                  strokes={strokes}
                  material={material}
                  depth={depth}
                  angle={rotation}
                  final={screen === 'rendered'}
                />
                <View style={styles.axisTag}>
                  <View style={styles.liveDot} />
                  <Text style={styles.axisTagText}>{screen === 'rendered' ? 'RENDERED SOLID' : 'LIVE 3D MODEL'}</Text>
                </View>
                <View style={styles.modelNameTag}>
                  <Text style={styles.modelNameTagText} numberOfLines={1}>{modelName}</Text>
                </View>
                {getClosedShapes(strokes).length === 0 && (
                  <View style={styles.emptyModel}>
                    <Text style={styles.emptyModelTitle}>No solid outline yet</Text>
                    <Text style={styles.emptyModelBody}>Return to the canvas and draw a closed shape.</Text>
                  </View>
                )}
              </View>
              <View style={styles.modelMeta}>
                <View><Text style={styles.metaValue}>{depth * 2.5} mm</Text><Text style={styles.metaLabel}>DEPTH</Text></View>
                <View><Text style={styles.metaValue}>{getClosedShapes(strokes).length}</Text><Text style={styles.metaLabel}>SOLID PARTS</Text></View>
                <View><Text style={styles.metaValue}>{material.name}</Text><Text style={styles.metaLabel}>SURFACE</Text></View>
              </View>
              {screen === 'preview' && (
                <>
                  <View style={styles.controls}>
                    <View style={styles.controlHeader}>
                      <Text style={styles.controlLabel}>MODEL THICKNESS</Text>
                      <Text style={styles.controlValue}>{depth * 2.5} mm</Text>
                    </View>
                    <View style={styles.depthControls}>
                      <Pressable
                        accessibilityLabel="Reduce model thickness"
                        onPress={() => setDepth((value) => Math.max(1, value - 1))}
                        style={styles.adjustButton}
                      >
                        <Text style={styles.adjustButtonText}>-</Text>
                      </Pressable>
                      <View style={styles.depthTrack}>
                        {Array.from({ length: 8 }, (_, index) => (
                          <View key={index} style={[styles.depthSegment, index < depth && styles.depthSegmentActive]} />
                        ))}
                      </View>
                      <Pressable
                        accessibilityLabel="Increase model thickness"
                        onPress={() => setDepth((value) => Math.min(8, value + 1))}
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
                      <Text style={styles.controlLabel}>ORBIT THE VIEW</Text>
                      <Text style={styles.controlValue}>{rotation} deg</Text>
                    </View>
                    <View style={styles.rotationRow}>
                      <Pressable onPress={() => setRotation((value) => value - 30)} style={styles.rotationButton}>
                        <Text style={styles.rotationButtonText}>‹ 30 deg</Text>
                      </Pressable>
                      <Pressable onPress={() => setRotation(0)} style={styles.rotationButton}>
                        <Text style={styles.rotationButtonText}>RESET VIEW</Text>
                      </Pressable>
                      <Pressable onPress={() => setRotation((value) => value + 30)} style={styles.rotationButton}>
                        <Text style={styles.rotationButtonText}>30 deg ›</Text>
                      </Pressable>
                    </View>
                  </View>
                  <View style={styles.tipRow}>
                    <View style={styles.tipDot} />
                    <Text style={styles.tipText}>This is a real extruded solid. Your sketch is the model, not a placeholder.</Text>
                  </View>
                </>
              )}
              {screen === 'preview' ? (
                <View style={styles.previewActions}>
                  <Pressable onPress={() => { setNotice(''); setScreen('edit'); }} style={styles.backButton}>
                    <Text style={styles.backButtonText}>Edit sketch</Text>
                  </Pressable>
                  <PrimaryButton compact label="Render final model" onPress={renderModel} />
                </View>
              ) : (
                <>
                  <PrimaryButton label="Export 3D model (.OBJ)" onPress={exportModel} />
                  <View style={styles.previewActions}>
                    <Pressable onPress={() => { setNotice(''); setScreen('preview'); }} style={styles.backButton}>
                      <Text style={styles.backButtonText}>Adjust model</Text>
                    </Pressable>
                    <Pressable onPress={startNewIdea} style={styles.backButton}>
                      <Text style={styles.backButtonText}>Start a new idea</Text>
                    </Pressable>
                  </View>
                </>
              )}
              <Text style={styles.aiCaption}>LOCAL EXTRUSION · AI GENERATION PROVIDER NOT CONNECTED</Text>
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

function CanvasAction({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
    >
      <Text style={[styles.textButton, disabled && styles.textButtonDisabled]}>{label}</Text>
    </Pressable>
  );
}

function PrimaryButton({ label, onPress, compact = false }: { label: string; onPress: () => void; compact?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.primaryButton, compact && styles.primaryButtonCompact]}>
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
  canvasActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  canvasLabel: { color: muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  textButton: { color: accent, fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  textButtonDisabled: { color: '#C9C8C0' },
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
  promptSuggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 11 },
  suggestionChip: { borderWidth: 1, borderColor: '#E4E1D8', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  suggestionText: { color: '#66695F', fontSize: 10, fontWeight: '600' },
  tipRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 14 },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D8A85D', marginRight: 8 },
  tipText: { flex: 1, color: muted, fontSize: 10, lineHeight: 15 },
  primaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: ink, borderRadius: 10, paddingHorizontal: 15 },
  primaryButtonCompact: { flex: 1 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  primaryButtonArrow: { color: '#E7B8A7', fontSize: 17, marginLeft: 10, marginTop: -2 },
  modelStage: { height: 300, backgroundColor: '#F6F4EE', borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 12, borderWidth: 1, borderColor: '#EEECE4' },
  modelStageFinal: { height: 340, backgroundColor: '#F2F1EA' },
  axisTag: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFFE8', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 7, borderWidth: 1, borderColor: '#E9E7DF' },
  axisTagText: { color: muted, fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#719B74' },
  modelNameTag: { position: 'absolute', left: 12, top: 12, maxWidth: '48%', backgroundColor: '#FFFFFFE8', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 7, borderWidth: 1, borderColor: '#E9E7DF' },
  modelNameTagText: { color: ink, fontSize: 9, fontWeight: '700' },
  modelMeta: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#F8F7F2', borderRadius: 11, paddingVertical: 11, marginBottom: 17 },
  metaValue: { textAlign: 'center', color: ink, fontSize: 11, fontWeight: '700' },
  metaLabel: { textAlign: 'center', color: muted, fontSize: 8, fontWeight: '800', letterSpacing: 0.8, marginTop: 4 },
  renderComplete: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F6ED', borderWidth: 1, borderColor: '#E0E9D7', borderRadius: 11, padding: 11, marginBottom: 13 },
  renderCheck: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DDEAD5', marginRight: 9 },
  renderCheckText: { color: '#496A42', fontSize: 15, fontWeight: '800' },
  renderCopy: { flex: 1 },
  renderTitle: { color: '#3D5A36', fontSize: 12, fontWeight: '700' },
  renderSubtitle: { color: '#75806E', fontSize: 10, marginTop: 3 },
  emptyModel: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F4EEEA' },
  emptyModelTitle: { color: ink, fontSize: 14, fontWeight: '700' },
  emptyModelBody: { color: muted, fontSize: 11, marginTop: 5 },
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
  aiCaption: { textAlign: 'center', color: '#96968D', fontSize: 8, fontWeight: '800', letterSpacing: 0.8, marginTop: 11, lineHeight: 13 },
  notice: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7EFE5', borderWidth: 1, borderColor: '#EBD8C4', borderRadius: 10, padding: 11, marginTop: 14 },
  noticeText: { flex: 1, color: '#705B47', fontSize: 11, lineHeight: 16, marginRight: 8 },
  noticeClose: { color: accent, fontSize: 10, fontWeight: '800', padding: 4 },
  footer: { alignItems: 'center', marginTop: 23 },
  footerMark: { color: '#9C9C92', fontSize: 8, fontWeight: '800', letterSpacing: 1.1, textAlign: 'center' },
  footerNote: { color: '#A5A59C', fontSize: 10, marginTop: 5 },
});
