import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { GardenEngine } from './engine/gardenEngine';
import { sound } from './engine/audioEngine';
import { DEFAULT_CUSTOM_PALETTE, FONT_OPTIONS } from './engine/constants';
import { parseGardenHash } from './engine/share';
import {
  loadSessionCustomPalette,
  saveSessionCustomPalette,
  loadSessionSettings,
  saveSessionSettings,
  loadSessionGardenState,
  saveSessionGardenState,
} from './engine/session';
import { isLight } from './engine/utils';
import ModeToggle from './components/ModeToggle';
import TypeMode from './components/TypeMode';
import BottomBar from './components/BottomBar';
import InkBleedOverlay, { getEventOrigin } from './components/InkBleedOverlay';
import LoadingScreen from './components/LoadingScreen';
import SuggestionsWidget from './components/SuggestionsWidget';
import './styles/style.css';

const PosterMode = lazy(() => import('./components/PosterMode'));

export default function App() {
  const initialGarden = useMemo(() => loadSessionGardenState(), []);
  const engine = useMemo(() => {
    const instance = new GardenEngine();
    instance.setCustomPalette(loadSessionCustomPalette());
    instance.updateSettings(loadSessionSettings());
    return instance;
  }, []);
  const typeCanvasRef = useRef(null);
  const typeInkRef = useRef(null);
  const [mode, setMode] = useState(() => initialGarden?.mode || 'type');
  const [paletteIndex, setPaletteIndex] = useState(() =>
    initialGarden?.paletteIndex !== undefined ? initialGarden.paletteIndex : 0
  );
  const [customPalette, setCustomPalette] = useState(() => [...engine.customPalette]);
  const [flowerType, setFlowerType] = useState(() => initialGarden?.flowerType || 'poppy');
  const [text, setText] = useState(() =>
    initialGarden?.text !== undefined ? initialGarden.text : 'Aamir'
  );
  const [gardenSeed, setGardenSeed] = useState(
    () => initialGarden?.gardenSeed || Math.floor(Math.random() * 999999) + 1
  );
  const [gardenVersion, setGardenVersion] = useState(0);
  const [settings, setSettings] = useState(() => ({ ...engine.settings }));
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [gardenReady, setGardenReady] = useState(false);
  const [posterMounted, setPosterMounted] = useState(() => (initialGarden?.mode || 'type') === 'poster');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimeoutRef = useRef(null);

  const handleToggleMusic = useCallback(() => {
    sound.ensureContext();
    const willPlay = !sound.isBgMusicPlaying();
    if (willPlay) {
      sound.playBgMusic().then((started) => {
        setIsMusicPlaying(started);
      });
    } else {
      sound.pauseBgMusic();
      setIsMusicPlaying(false);
    }
  }, []);

  const currentPalette = useMemo(() => {
    engine.setCustomPalette(customPalette);
    return engine.getPalette(paletteIndex);
  }, [engine, paletteIndex, customPalette]);

  const triggerTypeInkBleed = useCallback((nextPalObj, originEvent) => {
    if (mode !== 'type' || !typeCanvasRef.current || !typeInkRef.current) return;
    typeInkRef.current.trigger(typeCanvasRef.current, nextPalObj, getEventOrigin(originEvent));
  }, [mode]);

  const handleSelectPalette = useCallback((nextIdx, originEvent) => {
    if (nextIdx === paletteIndex) return;
    const nextPalObj = engine.getPalette(nextIdx);
    triggerTypeInkBleed(nextPalObj, originEvent);
    setPaletteIndex(nextIdx);
  }, [engine, paletteIndex, triggerTypeInkBleed]);

  const handleUpdateCustomPalette = useCallback((nextColors, selectCustom = true, originEvent) => {
    if (originEvent && mode === 'type') {
      const nextPalObj = {
        bg: nextColors[0],
        isDarkBg: !isLight(nextColors[0]),
        C: {
          red: nextColors[1],
          blue: nextColors[3],
        },
      };
      triggerTypeInkBleed(nextPalObj, originEvent);
    }
    setCustomPalette(nextColors);
    engine.setCustomPalette(nextColors);
    saveSessionCustomPalette(nextColors);
    if (selectCustom) setPaletteIndex('custom');
  }, [engine, mode, triggerTypeInkBleed]);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToast('');
    }, 2000);
  }, []);

  // Delegated soft procedural UI click feedback for interactive elements
  useEffect(() => {
    const handleGlobalClick = (e) => {
      const el = e.target.closest(
        'button, [data-tg="sw"], .pcard, .preset, .flower-glass-card, .pill, .cmd-item-btn, .settings-anim-chip, .settings-font-chip, .settings-sound-chip, .settings-action-btn, [role="button"], [role="switch"]'
      );
      if (el) {
        sound.playUIClick();
      }
    };
    document.addEventListener('click', handleGlobalClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener('click', handleGlobalClick, { capture: true });
    };
  }, []);

  // Initialize: check for shared bouquet in URL hash, or fallback to default word
  useEffect(() => {
    const W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    const H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;

    const shared = parseGardenHash();
    if (shared && shared.text) {
      if (shared.paletteIndex !== undefined) setPaletteIndex(shared.paletteIndex);
      if (shared.flowerType) setFlowerType(shared.flowerType);
      const patch = {};
      if (shared.fontFamily) patch.fontFamily = shared.fontFamily;
      if (shared.weather) patch.weather = shared.weather;
      engine.updateSettings(patch);
      engine.insertText(shared.text, true);
      engine.layout(W, H, false, false, true);
      setText(shared.text);
      setSettings({ ...engine.settings });
      showToast('Opened shared bouquet!');
    } else if (engine.letters.length === 0) {
      const now = performance.now();
      const initialWord = initialGarden?.text !== undefined ? initialGarden.text : 'Aamir';
      for (const ch of initialWord) {
        if (ch === '\n') engine.addNewLine(now);
        else engine.addLetter(ch, now);
      }
      engine.layout(W, H, false, false, true);
    }

    if (document.fonts) {
      const activeFamily = engine.getFontFamily();
      document.fonts
        .load(`700 100px ${activeFamily}`)
        .then(() => {
          engine.cache = {};
          engine.layout(W, H, false, false, true);
        })
        .catch(() => {});
    }
  }, [engine, showToast, initialGarden]);

  // Update Favicon on palette changes
  useEffect(() => {
    const pc = currentPalette;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = pc.bg;
    g.beginPath();
    if (g.roundRect) g.roundRect(0, 0, 64, 64, 14);
    else g.rect(0, 0, 64, 64);
    g.fill();
    engine.paintMark(g, 64 / 44, pc);
    const link = document.getElementById('fav');
    if (link) link.href = c.toDataURL('image/png');
  }, [engine, currentPalette]);

  const handleCopy = useCallback(() => {
    const live = engine.getLiveText();
    if (live) {
      navigator.clipboard
        .writeText(live)
        .then(() => showToast('Copied to clipboard'))
        .catch(() => showToast('Could not access clipboard'));
      return true;
    }
    showToast('Garden is empty');
    return false;
  }, [engine, showToast]);

  const handlePaste = useCallback(async () => {
    let pastedText = '';
    try {
      pastedText = await navigator.clipboard.readText();
    } catch {
      pastedText = prompt('Paste text to bloom into garden:');
    }

    if (pastedText) {
      engine.insertText(pastedText, false);
      engine.layout(window.innerWidth, window.innerHeight);
      setText(engine.getLiveText());
      showToast(
        `Pasted "${pastedText.slice(0, 16)}${pastedText.length > 16 ? '…' : ''}"`
      );
    }
  }, [engine, showToast]);

  const handleSavePNG = useCallback(() => {
    const cv = typeCanvasRef.current;
    if (cv) {
      const slug = (engine.getLiveText() || 'bloom').trim().slice(0, 24) || 'bloom';
      const filename = `typebloom-${slug}.png`;
      engine.savePNG(cv, filename);
      showToast(`Saved ${filename}`);
    }
  }, [engine, showToast]);

  const handleSaveSVG = useCallback(() => {
    const cv = typeCanvasRef.current;
    const W = cv ? cv.clientWidth : window.innerWidth;
    const H = cv ? cv.clientHeight : window.innerHeight;
    const slug = (engine.getLiveText() || 'bloom').trim().slice(0, 24) || 'bloom';
    const filename = `typebloom-${slug}.svg`;
    engine.saveSVG(W, H, paletteIndex, flowerType, filename);
    showToast(`Saved ${filename}`);
  }, [engine, paletteIndex, flowerType, showToast]);

  const handleUpdateSettings = useCallback((patch) => {
    engine.updateSettings(patch);
    setSettings({ ...engine.settings });
    saveSessionSettings(engine.settings);
    if (patch.fontFamily && document.fonts) {
      const opt = FONT_OPTIONS.find((f) => f.id === patch.fontFamily);
      if (opt) {
        document.fonts.load(`700 100px ${opt.family}`).then(() => {
          engine.cache = {};
          engine.layout(window.innerWidth, window.innerHeight, false, false, true);
        }).catch(() => {});
      }
    }
    if (patch.flowerAnim) {
      engine.replayFlowerBloom();
    }
  }, [engine]);

  const handleRegrow = useCallback((silent = false) => {
    if (!silent) {
      sound.ensureContext();
      sound.playPlantGrowing();
    }
    const cv = typeCanvasRef.current;
    const W = (cv && cv.clientWidth > 0 ? cv.clientWidth : window.innerWidth) || 1200;
    const H = (cv && cv.clientHeight > 0 ? cv.clientHeight : window.innerHeight) || 800;
    engine.regrow(W, H);
    setGardenSeed(Math.floor(Math.random() * 999999) + 1);
    setGardenVersion((v) => v + 1);
    showToast('Garden regrown');
  }, [engine, showToast]);

  const handleClear = useCallback(() => {
    const cv = typeCanvasRef.current;
    const W = cv ? cv.clientWidth : window.innerWidth;
    const H = cv ? cv.clientHeight : window.innerHeight;
    engine.clear();
    engine.layout(W, H, false, false, true);
    setText('');
    setGardenSeed(Math.floor(Math.random() * 999999) + 1);
    setGardenVersion((v) => v + 1);
    showToast('Garden cleared');
  }, [engine, showToast]);

  // Temporarily persist active workspace state until the site/tab is closed
  useEffect(() => {
    saveSessionGardenState({
      mode,
      paletteIndex,
      flowerType,
      text,
      gardenSeed,
    });
  }, [mode, paletteIndex, flowerType, text, gardenSeed]);

  const handleModeChange = (newMode) => {
    typeInkRef.current?.cancel();
    if (newMode === 'poster') setPosterMounted(true);
    setMode(newMode);
    if (newMode === 'poster') {
      const live = engine.getLiveText();
      if (live != null) setText(live);
    } else if (newMode === 'type') {
      const live = engine.getLiveText();
      if (text && text.trim() !== (live || '').trim()) {
        engine.insertText(text, true);
      }
      const cv = typeCanvasRef.current;
      const W = cv && cv.clientWidth > 0 ? cv.clientWidth : ((typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200);
      const H = cv && cv.clientHeight > 0 ? cv.clientHeight : ((typeof window !== 'undefined' ? window.innerHeight : 800) || 800);
      engine.layout(W, H, false, false, true);
      setTimeout(() => {
        const curCv = typeCanvasRef.current;
        const curW = curCv && curCv.clientWidth > 0 ? curCv.clientWidth : ((typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200);
        const curH = curCv && curCv.clientHeight > 0 ? curCv.clientHeight : ((typeof window !== 'undefined' ? window.innerHeight : 800) || 800);
        engine.layout(curW, curH, false, false, true);
      }, 50);
    }
  };

  const isDarkTone = mode === 'poster' || currentPalette.isDarkBg || currentPalette.isLightText;

  return (
    <MotionConfig reducedMotion="user">
    <div
      data-tg="app"
      data-glass-tone={isDarkTone ? 'dark' : 'light'}
      id="app"
      style={{
        backgroundColor: currentPalette.bg,
        '--theme-bg': currentPalette.bg,
        '--theme-ink': isDarkTone ? '#FFFFFF' : '#090D16',
        '--pal-bg': currentPalette.bg,
        '--pal-flower': currentPalette.C.red,
        '--pal-stem': currentPalette.C.blue,
        '--pal-text': currentPalette.C.text,
        backgroundImage:
          currentPalette.bg === '#000000'
            ? 'radial-gradient(circle at 50% 50%, #1c1f26 0%, #181a22 16%, #13151b 32%, #0c0d12 52%, #050608 74%, #000000 100%)'
            : undefined,
      }}
    >
      <AnimatePresence>
        {isLoading && (
          <LoadingScreen
            engine={engine}
            text={text}
            onReady={() => setGardenReady(true)}
            onFinished={() => {
              setGardenReady(true);
              setIsLoading(false);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="tg-toast"
            data-lg=""
            initial={{ opacity: 0, y: -10, x: '-50%', scale: 0.95 }}
            animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
            exit={{ opacity: 0, y: -10, x: '-50%', scale: 0.95 }}
            transition={{ duration: 0.15 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <ModeToggle
        mode={mode}
        setMode={handleModeChange}
        isMusicPlaying={isMusicPlaying}
        onToggleMusic={handleToggleMusic}
      />

      <TypeMode
        engine={engine}
        paletteIndex={paletteIndex}
        flowerType={flowerType}
        onTextChange={setText}
        onCopy={handleCopy}
        onNotify={showToast}
        canvasRef={typeCanvasRef}
        active={mode === 'type' && gardenReady}
      />

      <InkBleedOverlay ref={typeInkRef} className="ink-bleed-overlay" />

      {mode === 'type' && gardenReady && (
        <BottomBar
          paletteIndex={paletteIndex}
          setPaletteIndex={handleSelectPalette}
          customPalette={customPalette}
          onUpdateCustomPalette={handleUpdateCustomPalette}
          flowerType={flowerType}
          setFlowerType={setFlowerType}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onSavePNG={handleSavePNG}
          onSaveSVG={handleSaveSVG}
          onClear={handleClear}
          onRegrow={handleRegrow}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          currentPalette={currentPalette}
        />
      )}

      {gardenReady && (posterMounted || mode === 'poster') && (
        <Suspense fallback={null}>
          <PosterMode
            engine={engine}
            paletteIndex={paletteIndex}
            setPaletteIndex={setPaletteIndex}
            customPalette={customPalette}
            onUpdateCustomPalette={handleUpdateCustomPalette}
            flowerType={flowerType}
            setFlowerType={setFlowerType}
            text={text}
            setText={setText}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            active={mode === 'poster'}
            onSwitchMode={handleModeChange}
            seed={gardenSeed}
            setSeed={setGardenSeed}
            gardenVersion={gardenVersion}
            onRegrow={() => handleRegrow(true)}
            onOpenSuggestions={() => setSuggestionsOpen(true)}
          />
        </Suspense>
      )}

      {gardenReady && (
        <SuggestionsWidget
          open={suggestionsOpen}
          setOpen={setSuggestionsOpen}
          mode={mode}
          flowerType={flowerType}
          paletteName={currentPalette?.name}
          fontFamily={settings?.fontFamily}
          onNotify={showToast}
        />
      )}
    </div>
    </MotionConfig>
  );
}
