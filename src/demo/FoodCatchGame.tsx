import { useCallback, useEffect, useRef, useState } from 'react';
import { Pointer, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import './foodCatchGame.css';

type Phase = 'start' | 'tutorial' | 'countdown' | 'playing' | 'finished';
type Food = { id: number; kind: number; x: number; y: number; vx: number; vy: number; size: number; cut?: boolean; half?: 1 | 2; spin: number; angle: number; tutorial?: boolean };
type Spark = { x: number; y: number; life: number; fromX: number; fromY: number };
type Slash = { x: number; y: number; life: number };

const names = ['tomaten', 'apelsinen', 'salladen', 'gurkan', 'citronen', 'kycklingen'];
const tutorialKinds = [[0], [1], [0, 4]];
const spriteRows = [[0, 260], [260, 283], [543, 273], [816, 142], [958, 236], [1194, 180]];
const spriteColumns = [[60, 370], [480, 225], [775, 270]];
const ROUND_SECONDS = 45;

export function FoodCatchGame({ onFinished }: { onFinished?: () => void } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const atlasRef = useRef<HTMLImageElement | null>(null);
  const foodsRef = useRef<Food[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const slashesRef = useRef<Slash[]>([]);
  const idRef = useRef(0);
  const phaseRef = useRef<Phase>('start');
  const stageRef = useRef(0);
  const scoreRef = useRef(0);
  const elapsedRef = useRef(0);
  const tutorialStartRef = useRef(0);
  const spawnRef = useRef(0);
  const countdownRef = useRef(0);
  const countdownEndRef = useRef(0);
  const soundRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [stage, setStage] = useState(0);
  const [score, setScore] = useState(0);
  const [remaining, setRemaining] = useState(ROUND_SECONDS);
  const [countdown, setCountdown] = useState(3);
  const [soundOn, setSoundOn] = useState(false);
  const [target, setTarget] = useState({ x: 50, y: 40 });
  const [ready, setReady] = useState(false);

  const setGamePhase = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  useEffect(() => {
    if (phase !== 'finished' || !onFinished) return;
    const timer = window.setTimeout(onFinished, 3500);
    return () => window.clearTimeout(timer);
  }, [phase, onFinished]);
  const playCut = () => {
    if (!soundRef.current) return;
    try {
      const audio = audioRef.current ?? new AudioContext();
      audioRef.current = audio;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(660, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(220, audio.currentTime + 0.1);
      gain.gain.setValueAtTime(0.06, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.12);
    } catch { /* Audio is optional. */ }
  };

  const spawnTutorial = useCallback((index: number) => {
    const board = boardRef.current;
    if (!board) return;
    const { width, height } = board.getBoundingClientRect();
    const kinds = tutorialKinds[index];
    const size = Math.min(108, Math.max(72, width * 0.23));
    foodsRef.current = kinds.map((kind, i) => ({
      id: ++idRef.current, kind, x: width * (kinds.length === 1 ? 0.5 : i === 0 ? 0.31 : 0.69),
      y: -size, vx: 0, vy: 160, size, spin: 0, angle: 0, tutorial: true,
    }));
    stageRef.current = index;
    setStage(index);
  }, []);

  const begin = () => {
    foodsRef.current = [];
    sparksRef.current = [];
    slashesRef.current = [];
    scoreRef.current = 0;
    setScore(0);
    elapsedRef.current = 0;
    tutorialStartRef.current = performance.now();
    setGamePhase('tutorial');
    spawnTutorial(0);
  };

  const beginCountdown = useCallback(() => {
    foodsRef.current = foodsRef.current.filter(food => food.cut);
    countdownRef.current = 3;
    countdownEndRef.current = performance.now() + 3000;
    setCountdown(3);
    setGamePhase('countdown');
  }, [setGamePhase]);

  const sliceAt = (x: number, y: number) => {
    if (phaseRef.current !== 'tutorial' && phaseRef.current !== 'playing') return;
    let sliced = false;
    const next: Food[] = [];
    for (const food of foodsRef.current) {
      if (!food.cut && !sliced && Math.hypot(x - food.x, y - food.y) < food.size * 0.53) {
        sliced = true;
        const base = { ...food, cut: true, vy: -75, tutorial: false };
        next.push({ ...base, id: ++idRef.current, half: 1, vx: -110, spin: -2.7 });
        next.push({ ...base, id: ++idRef.current, half: 2, vx: 110, spin: 2.7 });
        sparksRef.current.push({ x: food.x, y: food.y, fromX: food.x, fromY: food.y, life: 0.72 });
        slashesRef.current.push({ x: food.x, y: food.y, life: 0.2 });
        scoreRef.current += 1;
        setScore(scoreRef.current);
        playCut();
      } else next.push(food);
    }
    if (!sliced) return;
    foodsRef.current = next;
    if (phaseRef.current === 'tutorial' && !next.some(food => food.tutorial && !food.cut)) {
      window.setTimeout(() => {
        if (phaseRef.current !== 'tutorial') return;
        if (stageRef.current < tutorialKinds.length - 1) spawnTutorial(stageRef.current + 1);
        else {
          const wait = Math.max(0, 10000 - (performance.now() - tutorialStartRef.current));
          window.setTimeout(() => { if (phaseRef.current === 'tutorial') beginCountdown(); }, wait);
        }
      }, 650);
    }
  };

  const pointerToBoard = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    sliceAt(event.clientX - rect.left, event.clientY - rect.top);
  };

  useEffect(() => {
    const img = new Image();
    img.onload = () => { atlasRef.current = img; setReady(true); };
    img.src = '/food-catch-atlas.png';
    return () => { audioRef.current?.close(); };
  }, []);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let hudTick = 0;
    const tick = (now: number) => {
      const realDt = Math.max(0, (now - last) / 1000);
      const dt = Math.min(realDt, 0.08);
      last = now;
      const canvas = canvasRef.current;
      const board = boardRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && board && ctx) {
        const rect = board.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        if (phaseRef.current === 'countdown') {
          countdownRef.current = Math.max(0, (countdownEndRef.current - now) / 1000);
          const value = Math.max(1, Math.ceil(countdownRef.current));
          if (value !== countdown) setCountdown(value);
          if (countdownRef.current <= 0) {
            foodsRef.current = [];
            scoreRef.current = 0;
            setScore(0);
            elapsedRef.current = 0;
            spawnRef.current = 0;
            setGamePhase('playing');
          }
        }
        if (phaseRef.current === 'playing') {
          elapsedRef.current += realDt;
          spawnRef.current -= realDt;
          const difficulty = Math.min(elapsedRef.current / ROUND_SECONDS, 1);
          if (spawnRef.current <= 0) {
            const count = Math.random() < 0.25 + difficulty * 0.55 ? 2 : 1;
            const size = Math.min(105, Math.max(66, w * 0.2));
            for (let i = 0; i < count; i++) {
              foodsRef.current.push({ id: ++idRef.current, kind: Math.floor(Math.random() * 6),
                x: w * (0.18 + Math.random() * 0.64), y: -size * (i + 1),
                vx: (Math.random() - 0.5) * 55, vy: 135 + difficulty * 205 + Math.random() * 35,
                size, spin: (Math.random() - 0.5) * 0.65, angle: 0 });
            }
            spawnRef.current = 1.12 - difficulty * 0.62;
          }
          if (elapsedRef.current >= ROUND_SECONDS) setGamePhase('finished');
          if (now - hudTick > 200) { setRemaining(Math.max(0, Math.ceil(ROUND_SECONDS - elapsedRef.current))); hudTick = now; }
        }
        const atlas = atlasRef.current;
        for (const food of foodsRef.current) {
          if (food.tutorial && !food.cut) {
            const stopY = h * 0.37;
            food.y = Math.min(stopY, food.y + food.vy * dt);
          } else {
            food.x += food.vx * dt;
            food.y += food.vy * dt;
            food.vy += (food.cut ? 650 : 100) * dt;
            food.angle += food.spin * dt;
          }
          if (atlas) {
            const [sourceY, sourceHeight] = spriteRows[food.kind];
            const [sourceX, sourceWidth] = spriteColumns[food.half ?? 0];
            const width = food.size * (food.half ? 0.68 : food.kind === 3 ? 1.24 : 1);
            const height = food.size * (food.kind === 3 ? 0.65 : food.kind === 5 ? 0.82 : 1);
            ctx.save();
            ctx.translate(food.x, food.y);
            ctx.rotate(food.angle);
            ctx.shadowColor = 'rgba(25, 14, 7, .32)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 8;
            ctx.drawImage(atlas, sourceX, sourceY, sourceWidth, sourceHeight,
              -width / 2, -height / 2, width, height);
            ctx.restore();
          }
        }
        foodsRef.current = foodsRef.current.filter(food => food.y < h + food.size && food.x > -food.size && food.x < w + food.size);
        slashesRef.current = slashesRef.current.filter(slash => slash.life > 0);
        for (const slash of slashesRef.current) {
          slash.life -= dt;
          ctx.save();
          ctx.globalAlpha = Math.min(1, slash.life * 5);
          ctx.strokeStyle = '#fff8d8';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.shadowColor = '#fff7b2';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(slash.x - 55, slash.y + 38);
          ctx.lineTo(slash.x + 55, slash.y - 38);
          ctx.stroke();
          ctx.restore();
        }
        sparksRef.current = sparksRef.current.filter(spark => spark.life > 0);
        for (const spark of sparksRef.current) {
          spark.life -= dt;
          const progress = 1 - spark.life / 0.72;
          spark.x = spark.fromX + (w - 50 - spark.fromX) * progress * progress;
          spark.y = spark.fromY + (42 - spark.fromY) * progress * progress;
          ctx.save();
          ctx.globalAlpha = Math.min(1, spark.life * 4);
          ctx.fillStyle = '#fff7de';
          ctx.strokeStyle = '#53301c';
          ctx.lineWidth = 3;
          ctx.font = '800 25px system-ui';
          ctx.textAlign = 'center';
          ctx.strokeText('+1', spark.x, spark.y);
          ctx.fillText('+1', spark.x, spark.y);
          ctx.restore();
        }
        if (phaseRef.current === 'tutorial') {
          const food = foodsRef.current.find(item => item.tutorial && !item.cut);
          if (food && now - hudTick > 60) { setTarget({ x: food.x / w * 100, y: food.y / h * 100 }); hudTick = now; }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [countdown, setGamePhase]);

  return <div className="food-catch-game">
    <div className="game-topbar"><span className="game-brand">Alibaba <span>Food Catch</span></span>
      <button className="sound-button" type="button" aria-label={soundOn ? 'Stäng av ljud' : 'Slå på ljud'} title={soundOn ? 'Stäng av ljud' : 'Slå på ljud'} onClick={() => { soundRef.current = !soundRef.current; setSoundOn(soundRef.current); }}>
        {soundOn ? <Volume2 size={21} /> : <VolumeX size={21} />}
      </button></div>
    <section className="board" ref={boardRef} aria-label="Alibaba Food Catch spelplan">
      <div className="board-vignette" />
      {phase !== 'start' && <div className="hud"><div className="hud-item"><span>POÄNG</span><strong data-testid="score">{score}</strong></div><div className="hud-item hud-time"><span>TID</span><strong>{phase === 'playing' ? `${remaining}s` : phase === 'finished' ? '0s' : '45s'}</strong></div></div>}
      <canvas ref={canvasRef} className="game-canvas" onPointerDown={pointerToBoard} onPointerMove={event => { if (event.buttons) pointerToBoard(event); }} aria-label="Tryck på fallande mat för att skära den" />
      {phase === 'tutorial' && <div className="tutorial-pointer" style={{ left: `${target.x}%`, top: `${target.y}%` }}><span>{stage === 2 ? 'Tryck på båda snabbt' : `Tryck på ${names[tutorialKinds[stage][0]]}`}</span><Pointer size={40} strokeWidth={2.2} /></div>}
      {phase === 'countdown' && <div className="countdown" aria-live="assertive"><span>Gör dig redo</span><strong key={countdown}>{countdown}</strong></div>}
      {phase === 'start' && <div className="center-overlay start-overlay"><div className="start-food" aria-hidden="true" /><h2>Alibaba<br /><em>Food Catch</em></h2><button className="primary-button" onClick={begin} disabled={!ready}>{ready ? 'Starta spelet' : 'Laddar spelet…'}</button></div>}
      {phase === 'finished' && <div className="center-overlay result-overlay"><p className="eyebrow">OMGÅNGEN ÄR SLUT</p><h2>Bra jobbat!</h2><p className="result-score">{score} <span>poäng</span></p><button className="primary-button" onClick={begin}><RotateCcw size={19} /> Spela igen</button></div>}
      {phase === 'tutorial' && <div className="training-label">TRÄNING <span>{stage + 1} / 3</span></div>}
    </section>
  </div>;
}
