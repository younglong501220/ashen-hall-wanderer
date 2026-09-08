import React from 'react';
import { X, BookOpen, Sword, Skull, Sparkles, Key, ShieldAlert } from 'lucide-react';

interface GameManualModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GameManualModal: React.FC<GameManualModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#171210] border-2 border-[#6d4c33] rounded-xl shadow-2xl p-6 text-[#d1b88a] font-mono text-sm leading-relaxed">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#4a3424] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#e27b38]" />
            <h2 className="text-lg font-bold text-[#e27b38] tracking-wider uppercase">
              1984 Datasoft 《Conan: Hall of Volta》冒險手冊
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-[#38281f] rounded text-[#8fa1b3] hover:text-[#fff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4">
          <section className="bg-[#1f1714] p-3.5 border border-[#4a3424] rounded-lg">
            <h3 className="text-amber-400 font-bold mb-1.5 flex items-center gap-2 text-sm">
              <Sword className="w-4 h-4" /> 故事背景 (The Lore of Volta)
            </h3>
            <p className="text-[#bfa787] text-xs leading-relaxed">
              西元 1984 年，Datasoft 在 Apple II、Commodore 64 與 Atari 8-bit 家用電腦上推出了傳世經典《Conan: Hall of Volta》。野蠻人柯南深入邪惡大巫師伏爾塔（Volta）的神殿地牢，必須突破重重致命陷阱、消滅地牢魔物，並擊敗伏爾塔以解救被囚禁的生靈。
            </p>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#1f1714] p-3 border border-[#4a3424] rounded-lg">
              <h4 className="text-[#ffd700] font-bold text-xs flex items-center gap-1.5 mb-1.5">
                <Key className="w-3.5 h-3.5" /> 第一關：外殿地牢
              </h4>
              <p className="text-[#cbb494] text-xs">
                地牢內佈滿尖刺陷阱與巡邏的吸血紫翼蝙蝠。柯南需要精準跳躍，飛刀消滅蝙蝠，躍上左上方懸空石台獲取<strong>神殿金鑰</strong>，解鎖右方的大門通往深處。
              </p>
            </div>

            <div className="bg-[#1f1714] p-3 border border-[#4a3424] rounded-lg">
              <h4 className="text-[#00ffff] font-bold text-xs flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3.5 h-3.5" /> 第二關：伏爾塔巫師殿
              </h4>
              <p className="text-[#cbb494] text-xs">
                大巫師伏爾塔在神殿祭壇半空中上下浮動，並會朝柯南發射致命魔能火球。利用跳台避開火球與地表尖刺，以迴旋飛刀命中伏爾塔 <strong>3 次</strong> 即可粉碎巫師的詛咒！
              </p>
            </div>
          </section>

          <section className="bg-[#1f1714] p-3.5 border border-[#4a3424] rounded-lg">
            <h3 className="text-amber-400 font-bold mb-2 flex items-center gap-2 text-sm">
              <ShieldAlert className="w-4 h-4" /> 核心機制與進階技巧
            </h3>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-[#cbb494]">
              <li>
                <strong>招牌迴旋刀機制</strong>：武器擲出飛行一定距離後會如同迴旋鏢般折返回到柯南手中。若打中牆壁亦會彈回！
              </li>
              <li>
                <strong>同屏雙刀限制</strong>：柯南最多可在空中維持 2 把飛刀，適時回收或等待武器回到手中。
              </li>
              <li>
                <strong>跳台慣性控制</strong>：柯南在空中具有標準的拋物線重力加速度，跳躍中可微調左右方位閃避陷阱。
              </li>
              <li>
                <strong>8-Bit 音效合成</strong>：由 Web Audio API 原生振盪器即時合成方波與鋸齒波，重現當年 6502 聲效晶片的原味。
              </li>
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-[#4a3424] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#5a3d28] hover:bg-[#7a5337] text-[#fff] font-bold text-xs rounded transition-colors"
          >
            關閉手冊回到冒險
          </button>
        </div>
      </div>
    </div>
  );
};
