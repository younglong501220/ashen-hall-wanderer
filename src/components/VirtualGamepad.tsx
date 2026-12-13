import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Zap, RotateCcw, Pause, Play } from 'lucide-react';

interface VirtualGamepadProps {
  onPress: (code: string) => void;
  onRelease: (code: string) => void;
  onThrow: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
  isPaused: boolean;
}

export const VirtualGamepad: React.FC<VirtualGamepadProps> = ({
  onPress,
  onRelease,
  onThrow,
  onRestart,
  onTogglePause,
  isPaused,
}) => {
  return (
    <div id="virtual-gamepad" data-lf="controls" className="w-full max-w-[680px] mt-4 flex items-center justify-between px-2 sm:px-4 py-3 bg-[#171210] border border-[#4a3424] rounded-lg shadow-inner">
      {/* Directional Pad */}
      <div className="flex items-center gap-2">
        <button
          id="btn-move-left"
          type="button"
          onPointerDown={() => onPress('ArrowLeft')}
          onPointerUp={() => onRelease('ArrowLeft')}
          onPointerLeave={() => onRelease('ArrowLeft')}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-[#2b1e16] active:bg-[#473123] border-2 border-[#6d4c33] rounded-lg text-[#ffd700] flex items-center justify-center font-bold text-lg shadow-md transition-transform active:scale-95 touch-none"
          title="向左走 (A / ←)"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <button
          id="btn-move-right"
          type="button"
          onPointerDown={() => onPress('ArrowRight')}
          onPointerUp={() => onRelease('ArrowRight')}
          onPointerLeave={() => onRelease('ArrowRight')}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-[#2b1e16] active:bg-[#473123] border-2 border-[#6d4c33] rounded-lg text-[#ffd700] flex items-center justify-center font-bold text-lg shadow-md transition-transform active:scale-95 touch-none"
          title="向右走 (D / →)"
        >
          <ArrowRight className="w-6 h-6" />
        </button>
      </div>

      {/* Middle Utility Buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-2">
        <button
          id="btn-toggle-pause"
          type="button"
          onClick={onTogglePause}
          className="px-3 py-2 bg-[#251b15] hover:bg-[#38281f] border border-[#523926] rounded text-[#cbb494] text-xs font-mono flex items-center gap-1.5 transition-colors"
          title="暫停遊戲 (P)"
        >
          {isPaused ? <Play className="w-3.5 h-3.5 text-green-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
          <span>{isPaused ? '繼續' : '暫停'}</span>
        </button>

        <button
          id="btn-restart-game"
          type="button"
          onClick={onRestart}
          className="px-3 py-2 bg-[#251b15] hover:bg-[#38281f] border border-[#523926] rounded text-[#cbb494] text-xs font-mono flex items-center gap-1.5 transition-colors"
          title="重新開始 (R)"
        >
          <RotateCcw className="w-3.5 h-3.5 text-red-400" />
          <span>重新挑戰</span>
        </button>
      </div>

      {/* Action Buttons: Jump & Throw */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Throw Blade */}
        <button
          id="btn-throw-blade"
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onThrow();
          }}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-[#6e221b] active:bg-[#8f2d24] border-2 border-[#d9534f] rounded-full text-[#ffffff] flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 touch-none"
          title="投擲飛刃 (J / X)"
        >
          <Zap className="w-5 h-5 text-yellow-300" />
          <span className="text-[10px] font-black leading-none mt-0.5 tracking-wider">THROW</span>
        </button>

        {/* Jump */}
        <button
          id="btn-jump-action"
          type="button"
          onPointerDown={() => onPress('Space')}
          onPointerUp={() => onRelease('Space')}
          onPointerLeave={() => onRelease('Space')}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-[#1f4a33] active:bg-[#2e6b4b] border-2 border-[#48a974] rounded-full text-[#ffffff] flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 touch-none"
          title="跳躍 (W / ↑ / Space)"
        >
          <ArrowUp className="w-5 h-5 text-green-200" />
          <span className="text-[10px] font-black leading-none mt-0.5 tracking-wider">JUMP</span>
        </button>
      </div>
    </div>
  );
};
