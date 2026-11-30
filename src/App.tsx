import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  Heart,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { gameAudio } from './game/audio';
import { BaeminGameEngine } from './game/engine';
import { DeliveryReport, GameMode, HudSnapshot, ORDERS } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'relay',
  phase: 'title',
  order: ORDERS[0],
  elapsedSec: 0,
  hearts: 10,
  warmthPct: 100,
  safetyPct: 100,
  speedKmh: 0,
  distanceRemaining: ORDERS[0].distanceMeters,
  totalDistance: ORDERS[0].distanceMeters,
  activeStation: 'none',
  cookProgress: 0,
  cookHeatCursor: 50,
  packProgress: 0,
  carryingFood: false,
  feedbackBanner: null,
  feedbackTone: 'mint',
  cameraPreset: 'standard',
  safeBumpCount: 0,
  hazardHits: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BaeminGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [report, setReport] = useState<DeliveryReport | null>(null);
  const [selectedOrderIdx, setSelectedOrderIdx] = useState(0);
  const [selectedMode, setSelectedMode] = useState<GameMode>('relay');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new BaeminGameEngine(mount, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onComplete: (rep) => setReport(rep),
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(
    (mode: GameMode) => {
      setReport(null);
      setDockCollapsed(false);
      engineRef.current?.startGame(mode, selectedOrderIdx);
    },
    [selectedOrderIdx],
  );

  const handleReturnTitle = useCallback(() => {
    setReport(null);
    engineRef.current?.returnToTitle();
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      return next;
    });
  }, []);

  const isPlaying =
    hud.phase !== 'title' && hud.phase !== 'completed' && hud.phase !== 'failed';
  const isOwnerPhase = hud.phase.startsWith('owner_');
  const isRiderPhase = hud.phase === 'rider_delivering';

  const riderProgressPct =
    hud.totalDistance > 0
      ? Math.max(
          0,
          Math.min(100, Math.round(((hud.totalDistance - hud.distanceRemaining) / hud.totalDistance) * 100)),
        )
      : 0;

  const ownerActionLabel = (() => {
    if (hud.phase === 'owner_order') {
      return hud.activeStation === 'pos' ? '주문 접수하기 (Space)' : 'POS로 이동해 접수하기';
    }
    if (hud.phase === 'owner_cook') {
      return hud.activeStation === 'stove' ? '불맛 조리하기 (Space)' : '화구 앞으로 이동하기';
    }
    if (hud.phase === 'owner_pack') {
      return hud.activeStation === 'pack' ? '보온 밀봉하기 (Space)' : '포장대로 이동하기';
    }
    if (hud.phase === 'owner_handover') {
      return hud.activeStation === 'counter' ? '라이더에게 전달하기 (Space)' : '픽업대로 이동하기';
    }
    return '진행하기';
  })();

  const ownerStepNumber =
    hud.phase === 'owner_order'
      ? 1
      : hud.phase === 'owner_cook'
        ? 2
        : hud.phase === 'owner_pack'
          ? 3
          : 4;

  return (
    <div className="relative w-full h-full bg-[#0F1419] text-slate-100 overflow-hidden">
      {/* Isolated Three.js WebGL Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Context Lost Safe Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0F1419]/95 p-6">
          <div className="max-w-md w-full bg-[#18202A] border border-white/15 rounded-xl p-6 text-center">
            <h2 className="font-display text-2xl text-white mb-2">화면을 다시 준비하고 있어요</h2>
            <p className="text-sm text-slate-300 mb-4">
              그래픽 컨텍스트가 일시 중단되었습니다. 잠시 후 자동으로 복구됩니다.
            </p>
            <button
              type="button"
              onClick={handleReturnTitle}
              className="px-5 py-2.5 rounded-lg bg-[#2AC1BC] text-[#082022] font-bold text-sm hover:bg-[#35D3CD] transition-colors"
            >
              처음 화면으로
            </button>
          </div>
        </div>
      )}

      {/* Top HUD Bar (shown during gameplay) */}
      {isPlaying && (
        <header className="absolute top-0 inset-x-0 z-20 pointer-events-none p-3 sm:p-4">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 bg-[#10161E]/90 border border-white/12 rounded-xl px-4 py-2.5 pointer-events-auto">
            {/* Brand & Order Identity */}
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display text-lg text-[#2AC1BC] whitespace-nowrap shrink-0">
                모든 것이 식지 않도록
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-xs sm:text-sm text-slate-200 font-medium truncate max-w-[200px] sm:max-w-xs">
                {hud.order.storeName} — {hud.order.dishName}
              </span>
            </div>

            {/* Live Metrics (Tabular Numerals + 10 Hearts) */}
            <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-0.5" aria-label={`남은 하트 ${hud.hearts}개`}>
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx < hud.hearts
                          ? 'fill-rose-500 text-rose-500'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <Heart className="w-4 h-4 sm:hidden fill-rose-500 text-rose-500 shrink-0" />
                <span className="font-mono-num font-bold text-white">
                  {hud.hearts} / 10
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${
                    hud.safetyPct >= 70 ? 'text-[#2AC1BC]' : 'text-rose-400'
                  }`}
                />
                <span className="text-slate-400">안전</span>
                <span className="font-mono-num font-bold text-white">{hud.safetyPct}%</span>
              </div>

              <div className="hidden md:flex items-center gap-1.5 text-slate-300">
                <span className="text-slate-400">경과</span>
                <span className="font-mono-num font-bold text-white">
                  {hud.elapsedSec.toFixed(1)}s
                </span>
              </div>
            </div>

            {/* Utility Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleCameraPreset()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                title="3인칭 시점 거리 전환 (C)"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{hud.cameraPreset === 'standard' ? '표준 시점' : '밀착 시점'}</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 transition-colors shrink-0"
                aria-label={muted ? '소리 켜기' : '소리 끄기'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                나가기
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Subtle Non-Occluding Feedback Toast */}
      {isPlaying && hud.feedbackBanner && (
        <div className="absolute top-20 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
          <div
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium border ${
              hud.feedbackTone === 'danger'
                ? 'bg-rose-950/92 border-rose-400/50 text-rose-100'
                : hud.feedbackTone === 'amber'
                  ? 'bg-amber-950/92 border-amber-400/50 text-amber-100'
                  : 'bg-[#0D2B2C]/92 border-[#2AC1BC]/50 text-[#D8FAF8]'
            }`}
          >
            {hud.feedbackBanner}
          </div>
        </div>
      )}

      {/* Title / Campaign Start Screen */}
      {hud.phase === 'title' && (
        <main className="relative z-20 w-full h-full flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
          {/* Top 3-Zone Contract Header */}
          <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-8 pointer-events-auto">
            <span className="font-display text-2xl text-[#2AC1BC] whitespace-nowrap shrink-0">
              배달의민족
            </span>
            <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
              <span className="whitespace-nowrap shrink-0">브랜드 미션 체험</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="whitespace-nowrap shrink-0">3인칭 시점 릴레이</span>
            </nav>
            <button
              type="button"
              onClick={toggleMute}
              className="px-3.5 py-2 rounded-lg bg-[#10161E]/90 border border-white/15 text-xs font-medium text-slate-200 hover:bg-[#19222E] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? '음소거 해제' : '사운드 켜짐'}</span>
            </button>
          </header>

          {/* Left-anchored Campaign Card leaving center/right 3D Rider & Storefront clearly visible */}
          <div className="w-full max-w-6xl mx-auto my-auto flex items-center">
            <section className="w-full max-w-lg bg-[#10161E]/92 border border-white/12 rounded-2xl p-6 sm:p-7 pointer-events-auto">
              <p className="text-xs font-medium text-[#2AC1BC] mb-2">
                배달의민족 브랜드 미션 캠페인
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-white leading-tight mb-3 text-balance">
                모든 것이 식지 않도록
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                주문과 동시에 불을 올리는 사장님의 뒷모습부터, 음식 온도를 지키며 거리를 달리는 라이더의 3인칭 시점까지 직접 체험해 보세요.
              </p>

              {/* Menu Selection */}
              <div className="mb-5">
                <p className="text-xs font-medium text-slate-400 mb-2">배달 메뉴 선택</p>
                <div className="grid grid-cols-1 gap-2">
                  {ORDERS.map((ord, idx) => {
                    const active = idx === selectedOrderIdx;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setSelectedOrderIdx(idx)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-[#2AC1BC]/16 border-[#2AC1BC] text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{ord.dishName}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {ord.storeName} · {ord.distanceMeters}m
                          </div>
                        </div>
                        <span className="font-mono-num text-xs text-rose-300 shrink-0 flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                          목표 {ord.targetHearts}/10
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Role Mode Selection */}
              <div className="mb-5">
                <p className="text-xs font-medium text-slate-400 mb-2">체험 역할 선택</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'relay', title: '전체 릴레이', desc: '사장님 → 라이더' },
                      { id: 'owner', title: '사장님 모드', desc: '조리 · 보온 전달' },
                      { id: 'rider', title: '라이더 모드', desc: '출발 · 안전 배달' },
                    ] as const
                  ).map((m) => {
                    const active = selectedMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMode(m.id)}
                        className={`px-3 py-2.5 rounded-xl border text-center transition-colors ${
                          active
                            ? 'bg-white text-[#0F1419] border-white font-bold'
                            : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs sm:text-sm whitespace-nowrap">{m.title}</div>
                        <div
                          className={`text-[11px] mt-0.5 whitespace-nowrap ${
                            active ? 'text-slate-700' : 'text-slate-400'
                          }`}
                        >
                          {m.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStart(selectedMode)}
                className="w-full py-3.5 px-6 rounded-xl bg-[#2AC1BC] hover:bg-[#38D4CF] text-[#071D1E] font-display text-xl tracking-wide transition-colors cursor-pointer"
              >
                {selectedMode === 'relay'
                  ? '릴레이 배달 시작하기'
                  : selectedMode === 'owner'
                    ? '사장님 주방 들어가기'
                    : '라이더 오토바이 출발하기'}
              </button>
            </section>
          </div>

          <footer className="w-full max-w-6xl mx-auto text-xs text-slate-400 flex items-center justify-between pointer-events-auto">
            <span>조작: 이동 WASD / 방향키 · 액션 Space / E · 시점 전환 C</span>
            <span className="hidden sm:inline">배달의민족 3인칭 안전·보온 체험</span>
          </footer>
        </main>
      )}

      {/* Collapsible Unified Bottom Control Dock (Active Gameplay) */}
      {isPlaying && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
          style={{ width: 'min(920px, 94vw)' }}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 px-3 py-1 rounded-t-lg bg-[#10161E]/90 border border-b-0 border-white/12 text-xs text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>컨트롤 열기</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>컨트롤 숨기기</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="w-full bg-[#10161E]/92 border border-white/12 rounded-2xl p-3.5 sm:p-4 pointer-events-auto">
              {/* OWNER CONTROLS */}
              {isOwnerPhase && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <span className="font-bold text-[#2AC1BC]">
                        사장님 단계 {ownerStepNumber} / 4
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {hud.phase === 'owner_order' && 'POS 기기에서 새 주문을 접수하세요'}
                        {hud.phase === 'owner_cook' && '화구 앞에서 황금 불 구간에 맞춰 조리하세요'}
                        {hud.phase === 'owner_pack' && '포장대에서 보온 파우치를 단단히 밀봉하세요'}
                        {hud.phase === 'owner_handover' && '앞쪽 픽업대에서 기다리는 라이더에게 전달하세요'}
                      </span>
                    </div>
                    <span className="text-slate-400 hidden sm:inline">
                      WASD 이동 · Space 액션
                    </span>
                  </div>

                  {/* Cook Timing Meter */}
                  {hud.phase === 'owner_cook' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 text-amber-300 font-medium">
                          <Flame className="w-3.5 h-3.5" />
                          <span>불맛 조절 게이지 (노란 구간 적중!)</span>
                        </span>
                        <span className="font-mono-num text-white font-bold">
                          조리 {hud.cookProgress}%
                        </span>
                      </div>
                      <div className="relative h-3.5 rounded-md bg-slate-800 overflow-hidden border border-white/10">
                        <div
                          className="absolute inset-y-0 bg-amber-400/35 border-x border-amber-300"
                          style={{ left: '36%', width: '38%' }}
                        />
                        <div
                          className="absolute inset-y-0 w-2 bg-white rounded-sm"
                          style={{ left: `calc(${hud.cookHeatCursor}% - 4px)` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Pack Progress Meter */}
                  {hud.phase === 'owner_pack' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 text-[#2AC1BC] font-medium">
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>보온 포장 밀봉 진행도</span>
                        </span>
                        <span className="font-mono-num text-white font-bold">
                          {hud.packProgress}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-md bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#2AC1BC] transition-all duration-150"
                          style={{ width: `${hud.packProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Interactive D-pad + Primary Action Button */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { label: '←', mx: -1, my: 0 },
                          { label: '↑', mx: 0, my: -1 },
                          { label: '↓', mx: 0, my: 1 },
                          { label: '→', mx: 1, my: 0 },
                        ] as const
                      ).map((dir) => (
                        <button
                          key={dir.label}
                          type="button"
                          onPointerDown={() =>
                            engineRef.current?.setTouchControls({ moveX: dir.mx, moveY: dir.my })
                          }
                          onPointerUp={() =>
                            engineRef.current?.setTouchControls({ moveX: 0, moveY: 0 })
                          }
                          onPointerLeave={() =>
                            engineRef.current?.setTouchControls({ moveX: 0, moveY: 0 })
                          }
                          className="w-10 h-10 rounded-lg bg-white/8 hover:bg-white/18 active:bg-[#2AC1BC] active:text-[#071D1E] text-sm font-bold transition-colors"
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerPrimaryAction()}
                      className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#2AC1BC] hover:bg-[#38D4CF] text-[#071D1E] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {ownerActionLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* TRANSITION NOTICE */}
              {hud.phase === 'transition_to_rider' && (
                <div className="py-2 text-center text-sm font-medium text-[#2AC1BC]">
                  사장님의 따뜻한 음식을 배달통에 담았습니다. 라이더가 곧 출발합니다...
                </div>
              )}

              {/* RIDER CONTROLS */}
              {isRiderPhase && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#2AC1BC]">라이더 안전 주행</span>
                      <span className="text-slate-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-300 truncate max-w-[260px]">
                        도착지: {hud.order.customerAddress}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <span>
                        속도{' '}
                        <strong className="font-mono-num text-white text-sm">
                          {hud.speedKmh} km/h
                        </strong>
                      </span>
                      <span>
                        남은 거리{' '}
                        <strong className="font-mono-num text-[#2AC1BC] text-sm">
                          {hud.distanceRemaining} m
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Route Progress Bar */}
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2AC1BC] transition-all duration-100"
                      style={{ width: `${riderProgressPct}%` }}
                    />
                  </div>

                  {/* Driving Buttons (Touch & Mouse + Keyboard W/A/S/D) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onPointerDown={() => engineRef.current?.setTouchControls({ steer: 1 })}
                        onPointerUp={() => engineRef.current?.setTouchControls({ steer: 0 })}
                        onPointerLeave={() => engineRef.current?.setTouchControls({ steer: 0 })}
                        className="px-4 h-11 rounded-xl bg-white/10 hover:bg-white/20 active:bg-[#2AC1BC] active:text-[#071D1E] text-sm font-bold transition-colors whitespace-nowrap"
                      >
                        ◀ 좌 (A)
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => engineRef.current?.setTouchControls({ steer: -1 })}
                        onPointerUp={() => engineRef.current?.setTouchControls({ steer: 0 })}
                        onPointerLeave={() => engineRef.current?.setTouchControls({ steer: 0 })}
                        className="px-4 h-11 rounded-xl bg-white/10 hover:bg-white/20 active:bg-[#2AC1BC] active:text-[#071D1E] text-sm font-bold transition-colors whitespace-nowrap"
                      >
                        우 (D) ▶
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.triggerHorn()}
                        className="hidden sm:inline-flex items-center px-3.5 h-11 rounded-xl bg-white/8 hover:bg-white/16 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                      >
                        경적 (Space)
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => engineRef.current?.setTouchControls({ brake: true })}
                        onPointerUp={() => engineRef.current?.setTouchControls({ brake: false })}
                        onPointerLeave={() => engineRef.current?.setTouchControls({ brake: false })}
                        className="px-4 h-11 rounded-xl bg-rose-500/25 border border-rose-400/40 hover:bg-rose-500/35 active:bg-rose-500 text-rose-100 text-sm font-bold transition-colors whitespace-nowrap"
                      >
                        감속 (S)
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => engineRef.current?.setTouchControls({ throttle: true })}
                        onPointerUp={() => engineRef.current?.setTouchControls({ throttle: false })}
                        onPointerLeave={() => engineRef.current?.setTouchControls({ throttle: false })}
                        className="px-5 h-11 rounded-xl bg-[#2AC1BC] hover:bg-[#38D4CF] active:bg-[#1E9E9A] text-[#071D1E] text-sm font-bold transition-colors whitespace-nowrap"
                      >
                        가속 (W)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Completion / Result Modal */}
      {report && (hud.phase === 'completed' || hud.phase === 'failed') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
          <div className="w-full max-w-lg bg-[#10161E] border border-white/15 rounded-2xl p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-[#2AC1BC] mb-1">
                  배달의민족 · 모든 것이 식지 않도록
                </p>
                <h2 className="font-display text-3xl text-white">
                  {report.success ? '배달이 무사히 도착했어요!' : '안전 점검이 필요해요'}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-400">캠페인 등급</div>
                <div className="font-display text-4xl text-[#2AC1BC]">{report.grade}</div>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed mb-5">
              {report.missionMessage}
            </p>

            {/* 10-Heart Visual Bar */}
            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3 mb-4">
              <span className="text-xs text-slate-300 font-medium">도착 하트</span>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`w-4 h-4 ${
                        idx < report.finalHearts
                          ? 'fill-rose-500 text-rose-500'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono-num text-sm font-bold text-white">
                  {report.finalHearts} / 10
                </span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400 mb-1">도착 하트</div>
                <div className="font-mono-num text-lg font-bold text-rose-300">
                  {report.finalHearts} / 10
                </div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400 mb-1">안전도</div>
                <div className="font-mono-num text-lg font-bold text-[#2AC1BC]">
                  {report.finalSafety}%
                </div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400 mb-1">소요 시간</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {report.elapsedSec}s
                </div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400 mb-1">방지턱 감속</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {report.safeBumpCount}회
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleStart(report.mode)}
                className="flex-1 py-3 px-4 rounded-xl bg-[#2AC1BC] hover:bg-[#38D4CF] text-[#071D1E] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>같은 역할 다시 하기</span>
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="py-3 px-4 rounded-xl bg-white/8 hover:bg-white/15 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
              >
                역할 바꾸기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
