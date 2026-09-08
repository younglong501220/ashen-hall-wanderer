import React, { useState, useRef, useEffect } from 'react';
import { RetroGameCanvas, CanvasHandle } from './components/RetroGameCanvas';
import { VirtualGamepad } from './components/VirtualGamepad';
import { GameManualModal } from './components/GameManualModal';
import { GameState } from './types';
import { sfx } from './audio';
import {
  Volume2,
  VolumeX,
  Tv,
  HelpCircle,
  Download,
  Maximize2,
  Trophy,
  Heart,
  Key,
  Flame,
  ExternalLink,
} from 'lucide-react';

export default function App() {
  const canvasHandleRef = useRef<CanvasHandle | null>(null);

  // User Settings
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [crtFilter, setCrtFilter] = useState<boolean>(true);
  const [showManual, setShowManual] = useState<boolean>(false);
  const [highScore, setHighScore] = useState<number>(() => {
    const saved = localStorage.getItem('conan_high_score');
    return saved ? parseInt(saved, 10) || 0 : 0;
  });

  // Current Game Live Stats
  const [gameStats, setGameStats] = useState({
    score: 0,
    lives: 3,
    room: 1,
    hasKey: false,
    gameState: 'PLAYING' as GameState,
  });

  // Update high score
  useEffect(() => {
    if (gameStats.score > highScore) {
      setHighScore(gameStats.score);
      localStorage.setItem('conan_high_score', gameStats.score.toString());
    }
  }, [gameStats.score, highScore]);

  const handleStateChange = React.useCallback((stats: {
    score: number;
    lives: number;
    room: number;
    hasKey: boolean;
    gameState: GameState;
  }) => {
    setGameStats((prev) => {
      if (
        prev.score === stats.score &&
        prev.lives === stats.lives &&
        prev.room === stats.room &&
        prev.hasKey === stats.hasKey &&
        prev.gameState === stats.gameState
      ) {
        return prev;
      }
      return stats;
    });
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sfx.enabled = next;
    if (next) sfx.init();
  };

  const toggleFullscreen = () => {
    const el = document.getElementById('retro-cabinet');
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleDownloadStandalone = () => {
    const link = document.createElement('a');
    link.href = '/conan_game.html';
    link.download = 'conan_game.html';
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#0d0d12] text-[#d1b88a] font-mono flex flex-col items-center justify-between p-3 sm:p-5 select-none">
      {/* Top Header & Toolbar */}
      <header className="w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-3 mb-3 border-b border-[#302119] pb-3">
        <div className="text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <Flame className="w-6 h-6 text-[#e27b38]" />
            <h1 className="text-xl sm:text-2xl font-black text-[#e27b38] tracking-widest drop-shadow-[2px_2px_0_#000]">
              CONAN : HALL OF VOLTA
            </h1>
          </div>
          <p className="text-xs text-[#8fa1b3] mt-0.5 tracking-wider">
            1984 Datasoft 經典致敬版 (Apple II / C64 Style)
          </p>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center flex-wrap justify-center gap-2">
          {/* Sound Toggle */}
          <button
            id="btn-toggle-sound"
            type="button"
            onClick={toggleSound}
            className={`px-2.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 border transition-colors ${
              soundEnabled
                ? 'bg-[#2a1c14] border-[#6b472e] text-[#ffd700]'
                : 'bg-[#1a1412] border-[#3a281e] text-[#705e50]'
            }`}
            title={soundEnabled ? '音效已開啟 (點擊靜音)' : '音效已關閉 (點擊開啟)'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? '8-Bit 音效' : '靜音'}</span>
          </button>

          {/* CRT Filter Toggle */}
          <button
            id="btn-toggle-crt"
            type="button"
            onClick={() => setCrtFilter(!crtFilter)}
            className={`px-2.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 border transition-colors ${
              crtFilter
                ? 'bg-[#2a1c14] border-[#6b472e] text-[#5cff7a]'
                : 'bg-[#1a1412] border-[#3a281e] text-[#705e50]'
            }`}
            title="切換 CRT 掃描線濾鏡"
          >
            <Tv className="w-4 h-4" />
            <span>{crtFilter ? 'CRT 濾鏡' : '清晰模式'}</span>
          </button>

          {/* Game Manual */}
          <button
            id="btn-open-manual"
            type="button"
            onClick={() => setShowManual(true)}
            className="px-2.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 bg-[#251b15] border border-[#523926] text-[#cbb494] hover:bg-[#38281f] transition-colors"
            title="查看遊戲手冊與背景故事"
          >
            <HelpCircle className="w-4 h-4 text-[#e27b38]" />
            <span>攻略手冊</span>
          </button>

          {/* Download Standalone File */}
          <button
            id="btn-download-html"
            type="button"
            onClick={handleDownloadStandalone}
            className="px-2.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 bg-[#1e2f20] border border-[#3b6040] text-[#76df88] hover:bg-[#2a452d] transition-colors"
            title="下載純 HTML5 單檔版 (conan_game.html)"
          >
            <Download className="w-4 h-4" />
            <span className="hidden md:inline">下載單檔</span>
          </button>

          {/* Fullscreen */}
          <button
            id="btn-fullscreen"
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded text-xs font-mono bg-[#251b15] border border-[#523926] text-[#cbb494] hover:bg-[#38281f] transition-colors"
            title="全螢幕模式"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Game Screen Centerpiece */}
      <main className="w-full flex flex-col items-center justify-center">
        {/* Retro Cabinet Frame */}
        <div
          id="retro-cabinet"
          className="relative p-2 sm:p-3.5 bg-[#22160f] border-4 border-[#5a3d28] rounded-xl shadow-[0_0_35px_rgba(0,0,0,0.95),0_0_15px_rgba(226,123,56,0.25)] flex flex-col items-center"
        >
          {/* Cabinet Top Header Plate */}
          <div className="w-full flex items-center justify-between px-2 py-1 mb-2 bg-[#180f0a] border border-[#3d2719] rounded text-[11px] text-[#9c7857]">
            <div className="flex items-center gap-2">
              {/* LED power bulb */}
              <span
                className={`w-2.5 h-2.5 rounded-full inline-block ${
                  gameStats.gameState === 'PLAYING'
                    ? 'bg-green-500 shadow-[0_0_8px_#22c55e]'
                    : gameStats.gameState === 'PAUSED'
                    ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]'
                    : 'bg-red-500 shadow-[0_0_8px_#ef4444]'
                }`}
              />
              <span className="font-bold text-[#b5885c]">DATASOFT 1984 VINTAGE EMULATION</span>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1 text-[#ffd700]">
                <Trophy className="w-3.5 h-3.5" /> 最佳最高分: {highScore.toString().padStart(5, '0')}
              </span>
            </div>
          </div>

          {/* Canvas Engine */}
          <RetroGameCanvas
            ref={canvasHandleRef}
            crtFilter={crtFilter}
            soundEnabled={soundEnabled}
            onStateChange={handleStateChange}
          />

          {/* Cabinet Status Quick Bar */}
          <div className="w-full mt-2.5 px-3 py-1.5 bg-[#140c08] border border-[#3d2719] rounded flex items-center justify-between text-xs text-[#d1b88a]">
            <div className="flex items-center gap-3 sm:gap-6">
              <span className="flex items-center gap-1 text-[#ffbe53]">
                <span>SCORE:</span>
                <strong className="text-white font-bold">{gameStats.score.toString().padStart(5, '0')}</strong>
              </span>
              <span className="flex items-center gap-1 text-red-400">
                <Heart className="w-3.5 h-3.5 fill-red-500" />
                <span>{gameStats.lives}</span>
              </span>
              <span className="text-cyan-400">
                <span>ROOM:</span>
                <strong>{gameStats.room}/2</strong>
              </span>
              {gameStats.room === 1 && (
                <span className={`flex items-center gap-1 ${gameStats.hasKey ? 'text-green-400 font-bold' : 'text-stone-500'}`}>
                  <Key className="w-3.5 h-3.5" />
                  <span>{gameStats.hasKey ? 'KEY FOUND' : 'NO KEY'}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#8fa1b3]">
                {gameStats.gameState === 'PLAYING'
                  ? '狀態: 戰鬥中'
                  : gameStats.gameState === 'PAUSED'
                  ? '狀態: 已暫停'
                  : gameStats.gameState === 'VICTORY'
                  ? '狀態: 破關勝利！'
                  : '狀態: 陣亡'}
              </span>
            </div>
          </div>
        </div>

        {/* Virtual Gamepad for touch & quick interaction */}
        <VirtualGamepad
          onPress={(code) => canvasHandleRef.current?.pressKey(code)}
          onRelease={(code) => canvasHandleRef.current?.releaseKey(code)}
          onThrow={() => canvasHandleRef.current?.throwWeapon()}
          onRestart={() => canvasHandleRef.current?.restart()}
          onTogglePause={() => canvasHandleRef.current?.togglePause()}
          isPaused={gameStats.gameState === 'PAUSED'}
        />

        {/* Instructions & Keyboard Key Guide */}
        <div className="w-full max-w-[680px] mt-3 p-3 bg-[#171210] border border-[#4a3424] rounded-lg text-xs leading-relaxed text-[#cbb494]">
          <div className="font-bold text-[#e27b38] mb-1 flex items-center justify-between">
            <span>【操作指南 (CONTROLS)】</span>
            <span className="text-[11px] text-[#8fa1b3]">支援鍵盤、觸控面板與滑鼠操作</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center mt-2">
            <div className="bg-[#241913] p-1.5 rounded border border-[#3b281d]">
              <span className="text-[#8fa1b3] block text-[10px]">左右移動</span>
              <strong className="text-[#ffbe53]">A / D 或 ← / →</strong>
            </div>
            <div className="bg-[#241913] p-1.5 rounded border border-[#3b281d]">
              <span className="text-[#8fa1b3] block text-[10px]">跳躍</span>
              <strong className="text-[#ffbe53]">W / ↑ / 空白鍵</strong>
            </div>
            <div className="bg-[#241913] p-1.5 rounded border border-[#3b281d]">
              <span className="text-[#8fa1b3] block text-[10px]">迴旋飛刀</span>
              <strong className="text-[#ffbe53]">J 或 X 鍵</strong>
            </div>
            <div className="bg-[#241913] p-1.5 rounded border border-[#3b281d]">
              <span className="text-[#8fa1b3] block text-[10px]">重試 / 暫停</span>
              <strong className="text-[#ffbe53]">R 鍵 / P 鍵</strong>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-4xl mt-4 pt-3 border-t border-[#302119] flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#786352] gap-2">
        <div>
          <span>Tribute to <strong>Conan: Hall of Volta (1984, Datasoft)</strong></span>
        </div>
        <div className="flex items-center gap-4">
          <a
            href="/conan_game.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#9e836b] hover:text-[#e27b38] flex items-center gap-1 transition-colors"
          >
            <span>直接在新分頁開啟單檔 HTML</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </footer>

      {/* Retro Manual Modal */}
      <GameManualModal isOpen={showManual} onClose={() => setShowManual(false)} />
    </div>
  );
}
