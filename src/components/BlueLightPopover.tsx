import React, { useEffect, useRef } from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';
import {
  BLUE_LIGHT_PRESETS,
  type AppSettings,
  type BlueLightPreset,
} from '../types';

interface BlueLightPopoverProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

const PRESET_ORDER: BlueLightPreset[] = ['off', 'soft', 'reading', 'amber', 'night'];

export const BlueLightPopover: React.FC<BlueLightPopoverProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', onDown);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const applyPreset = (preset: BlueLightPreset) => {
    const cfg = BLUE_LIGHT_PRESETS[preset];
    onUpdate({
      blueLightPreset: preset,
      blueLightEnabled: preset !== 'off',
      blueLightWarmth: cfg.warmth,
      blueLightBrightness: cfg.brightness,
    });
  };

  const resetDefaults = () => {
    applyPreset('soft');
    onUpdate({ tintEntireWindow: true });
  };

  const brightnessPct = Math.round(((settings.blueLightBrightness - 50) / 50) * 100);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Blue Light Filter"
      className="fixed top-[50px] right-[72px] z-40 w-[288px] rounded-[14px] border border-[var(--border-color)] bg-[#f7f4ef] p-4 shadow-[0_14px_38px_rgba(0,0,0,0.18)] dark:bg-[#25262b] dark:shadow-[0_16px_44px_rgba(0,0,0,0.58)]"
    >
      {/* Header: Orange Eye + Blue Light Filter + Orange Toggle Switch */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Eye className="h-[16px] w-[16px] text-[#f97316]" strokeWidth={2.2} />
          <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
            Blue Light Filter
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.blueLightEnabled}
          onClick={() => {
            const next = !settings.blueLightEnabled;
            if (next && settings.blueLightPreset === 'off') {
              applyPreset('soft');
            } else {
              onUpdate({ blueLightEnabled: next });
            }
          }}
          className={`relative h-[22px] w-[38px] shrink-0 cursor-pointer rounded-full transition-colors ${
            settings.blueLightEnabled ? 'bg-[#f97316]' : 'bg-[#c9c3b9] dark:bg-[#454852]'
          }`}
        >
          <span
            className={`absolute top-[2px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${
              settings.blueLightEnabled ? 'left-[18px]' : 'left-[2px]'
            }`}
          />
        </button>
      </div>

      {/* Presets Segmented Bar: Off | Soft | Reading | Amber | Night */}
      <div className="mt-3.5 grid grid-cols-5 gap-0.5 rounded-[8px] bg-[#ebe7e0] p-[3px] dark:bg-[#1b1c20]">
        {PRESET_ORDER.map((preset) => {
          const active = settings.blueLightEnabled
            ? settings.blueLightPreset === preset
            : preset === 'off';
          return (
            <button
              key={preset}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`cursor-pointer rounded-[6px] py-1.5 text-[11px] transition-all ${
                active
                  ? 'bg-white font-bold text-[var(--text-primary)] shadow-sm dark:bg-[#34363d]'
                  : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {BLUE_LIGHT_PRESETS[preset].label}
            </button>
          );
        })}
      </div>

      {/* Warmth Slider (orange filled track) */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--text-secondary)]">Warmth</span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {settings.blueLightWarmth}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={settings.blueLightWarmth}
          onChange={(e) =>
            onUpdate({
              blueLightWarmth: Number(e.target.value),
              blueLightEnabled: true,
              blueLightPreset: Number(e.target.value) === 0 ? 'off' : settings.blueLightPreset,
            })
          }
          style={{
            background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${settings.blueLightWarmth}%, var(--border-color) ${settings.blueLightWarmth}%, var(--border-color) 100%)`,
          }}
          className="jr-slider cursor-pointer"
        />
      </div>

      {/* Brightness Slider (gray filled track) */}
      <div className="mt-3.5 space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--text-secondary)]">Brightness</span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {settings.blueLightBrightness}%
          </span>
        </div>
        <input
          type="range"
          min={50}
          max={100}
          value={settings.blueLightBrightness}
          onChange={(e) =>
            onUpdate({
              blueLightBrightness: Number(e.target.value),
              blueLightEnabled: true,
            })
          }
          style={{
            background: `linear-gradient(to right, #6b7280 0%, #6b7280 ${brightnessPct}%, var(--border-color) ${brightnessPct}%, var(--border-color) 100%)`,
          }}
          className="jr-slider cursor-pointer"
        />
      </div>

      {/* Footer: Orange checkbox Tint entire window + Reset */}
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onUpdate({ tintEntireWindow: !settings.tintEntireWindow })}
          className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--text-primary)]"
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${
              settings.tintEntireWindow
                ? 'border-[#f97316] bg-[#f97316] text-white'
                : 'border-[var(--border-color)] bg-transparent'
            }`}
          >
            {settings.tintEntireWindow && <Check className="h-3 w-3" strokeWidth={3} />}
          </span>
          <span>Tint entire window</span>
        </button>

        <button
          type="button"
          onClick={resetDefaults}
          className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
    </div>
  );
};
