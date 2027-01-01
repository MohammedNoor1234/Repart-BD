'use client';

import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { BatteryCharging, Camera, Cpu, Layers, Monitor } from 'lucide-react';
import { EDITORIAL_EASE, useHydratedReducedMotion } from '@/components/motion/MotionPrimitives';

type LayerId = 'display' | 'camera' | 'board' | 'battery';

const FLOATING_SPECS: {
  id: LayerId;
  index: string;
  label: string;
  title: string;
  meta: string;
  price: string;
  dot: string;
  icon: typeof Monitor;
  position: string;
  delay: number;
  floatY: number[];
  duration: number;
}[] = [
  {
    id: 'display',
    index: '01',
    label: 'Display Panel',
    title: '6.67" OLED Module',
    meta: 'Grade B · Sample',
    price: '৳3,400',
    dot: 'bg-[#849B83]',
    icon: Monitor,
    position: 'top-2 left-1 xl:-left-8',
    delay: 0.25,
    floatY: [-4, 4],
    duration: 5.4,
  },
  {
    id: 'camera',
    index: '02',
    label: 'Camera Array',
    title: '108MP Sensor Unit',
    meta: 'Grade A · Sample',
    price: '৳1,950',
    dot: 'bg-[#849B83]',
    icon: Camera,
    position: 'top-10 right-1 xl:-right-6',
    delay: 0.35,
    floatY: [4, -4],
    duration: 6.1,
  },
  {
    id: 'board',
    index: '03',
    label: 'Circuit Board',
    title: 'Logic Board (Donor)',
    meta: 'Grade D · Sample',
    price: '৳950',
    dot: 'bg-[#A83D42]',
    icon: Cpu,
    position: 'bottom-24 left-1 xl:-left-10',
    delay: 0.45,
    floatY: [-3, 5],
    duration: 6.6,
  },
  {
    id: 'battery',
    index: '04',
    label: 'Battery Pack',
    title: '5000mAh Li-Po (82%)',
    meta: 'Grade B · Sample',
    price: '৳1,150',
    dot: 'bg-[#C65B60]',
    icon: BatteryCharging,
    position: 'bottom-12 right-1 xl:-right-8',
    delay: 0.55,
    floatY: [5, -3],
    duration: 5.8,
  },
];

export function ExplodedDeviceHero({ theme = 'light' }: { theme?: 'light' | 'dark' } = {}) {
  const isDark = theme === 'dark';
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeLayer, setActiveLayer] = useState<LayerId | null>(null);
  const shouldReduceMotion = useHydratedReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  // Gentle scroll-driven layer separation (disabled when user prefers reduced motion)
  const layerDisplayY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : -28]);
  const layerCameraY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : -14]);
  const layerBoardY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 6]);
  const layerBatteryY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 22]);
  const layerChassisY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 38]);

  const layerOpacity = (id: LayerId) =>
    activeLayer === null || activeLayer === id ? 1 : 0.42;

  return (
    <div ref={containerRef} className="relative mx-auto w-full max-w-[560px] overflow-x-clip pt-4 pb-6 lg:overflow-visible lg:py-6">
      {/* Subtle ambient light pools */}
      <div
        className="pointer-events-none absolute inset-6 -z-10 rounded-full opacity-65"
        style={{
          background:
            'radial-gradient(circle at 38% 35%, rgba(168, 61, 66, 0.15), transparent 55%), radial-gradient(circle at 68% 65%, rgba(132, 155, 131, 0.18), transparent 52%)',
        }}
        aria-hidden="true"
      />

      {/* Exploded hardware composition stage */}
      <div className="relative flex h-[370px] items-center justify-center sm:h-[430px]">
        {/* Architectural orbit rings */}
        <div
          className={`pointer-events-none absolute h-[296px] w-[296px] rounded-full border sm:h-[348px] sm:w-[348px] ${
            isDark ? 'border-white/[0.12]' : 'border-[#E8E3DC]'
          }`}
          aria-hidden="true"
        />
        <motion.div
          animate={shouldReduceMotion ? { rotate: 0 } : { rotate: 360 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 60, repeat: Infinity, ease: 'linear' }
          }
          className={`pointer-events-none absolute h-[226px] w-[226px] rounded-full border border-dashed sm:h-[268px] sm:w-[268px] ${
            isDark ? 'border-[#D0666B]/35' : 'border-[#A83D42]/24'
          }`}
          aria-hidden="true"
        />

        {/* Layer 5 (Bottom): Anodized Aluminum Chassis */}
        <motion.svg
          style={{ y: layerChassisY, opacity: activeLayer ? 0.55 : 1 }}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: activeLayer ? 0.55 : 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.75, delay: 0.35, ease: EDITORIAL_EASE }
          }
          viewBox="0 0 280 120"
          className="absolute bottom-[14%] h-auto w-[235px] transition-opacity duration-200 sm:w-[275px]"
          aria-hidden="true"
        >
          <path
            d="M140 16 L256 54 L140 94 L24 54 Z"
            fill="#171717"
            stroke="#242323"
            strokeWidth="1.5"
          />
          <path d="M24 54 L140 94 L140 105 L24 65 Z" fill="#242323" />
          <path d="M256 54 L140 94 L140 105 L256 65 Z" fill="#0F0F0F" />
          <path
            d="M140 24 L238 54 L140 86 L42 54 Z"
            fill="none"
            stroke="#F8F6F2"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
        </motion.svg>

        {/* Layer 4: Li-Ion Battery Pack */}
        <motion.svg
          style={{ y: layerBatteryY }}
          initial={{ opacity: 0, y: 26 }}
          animate={{
            opacity: layerOpacity('battery'),
            scale: activeLayer === 'battery' ? 1.045 : 1,
            y: 0,
          }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.45, delay: activeLayer ? 0 : 0.28, ease: EDITORIAL_EASE }
          }
          viewBox="0 0 280 110"
          className="absolute bottom-[27%] h-auto w-[225px] sm:w-[265px]"
          aria-hidden="true"
        >
          <path
            d="M140 18 L236 50 L140 82 L44 50 Z"
            fill="#242323"
            stroke={activeLayer === 'battery' ? '#C65B60' : '#77736F'}
            strokeOpacity={activeLayer === 'battery' ? 0.95 : 0.45}
            strokeWidth={activeLayer === 'battery' ? 1.8 : 1.2}
          />
          <path d="M44 50 L140 82 L140 90 L44 58 Z" fill="#1A1919" />
          <path d="M236 50 L140 82 L140 90 L236 58 Z" fill="#111111" />
          <path
            d="M140 31 L194 49 L140 67 L86 49 Z"
            fill="none"
            stroke="#849B83"
            strokeOpacity="0.7"
            strokeWidth="1.2"
          />
          <circle cx="140" cy="49" r="3.5" fill="#849B83" fillOpacity="0.85" />
        </motion.svg>

        {/* Layer 3: Logic Board / PCB */}
        <motion.svg
          style={{ y: layerBoardY }}
          initial={{ opacity: 0, y: 12 }}
          animate={{
            opacity: layerOpacity('board'),
            scale: activeLayer === 'board' ? 1.045 : 1,
            y: 0,
          }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.45, delay: activeLayer ? 0 : 0.2, ease: EDITORIAL_EASE }
          }
          viewBox="0 0 280 110"
          className="absolute bottom-[40%] h-auto w-[225px] sm:w-[265px]"
          aria-hidden="true"
        >
          <path
            d="M140 18 L234 49 L140 80 L46 49 Z"
            fill="#2F3B30"
            stroke={activeLayer === 'board' ? '#C65B60' : '#849B83'}
            strokeOpacity="0.9"
            strokeWidth={activeLayer === 'board' ? 1.8 : 1.3}
          />
          <path d="M46 49 L140 80 L140 86 L46 55 Z" fill="#1F2820" />
          <path d="M234 49 L140 80 L140 86 L234 55 Z" fill="#171E18" />
          <path
            d="M140 35 L168 44 L140 53 L112 44 Z"
            fill="#171717"
            stroke="#E8E3DC"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
          <path
            d="M112 44 L80 48 M168 44 L204 49 M140 53 L140 70"
            stroke="#C65B60"
            strokeWidth="1.2"
            strokeOpacity="0.85"
          />
          <circle cx="80" cy="48" r="2.2" fill="#E8E3DC" />
          <circle cx="204" cy="49" r="2.2" fill="#E8E3DC" />
          <rect
            x="92"
            y="54"
            width="14"
            height="6"
            rx="1"
            fill="#171717"
            transform="rotate(18 99 57)"
          />
          <rect
            x="172"
            y="54"
            width="14"
            height="6"
            rx="1"
            fill="#171717"
            transform="rotate(-18 179 57)"
          />
        </motion.svg>

        {/* Layer 2: Precision Camera & Sensor Array */}
        <motion.svg
          style={{ y: layerCameraY }}
          initial={{ opacity: 0, y: -4 }}
          animate={{
            opacity: layerOpacity('camera'),
            scale: activeLayer === 'camera' ? 1.045 : 1,
            y: 0,
          }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.45, delay: activeLayer ? 0 : 0.14, ease: EDITORIAL_EASE }
          }
          viewBox="0 0 280 100"
          className="absolute bottom-[53%] h-auto w-[215px] sm:w-[255px]"
          aria-hidden="true"
        >
          <path
            d="M140 20 L226 48 L140 76 L54 48 Z"
            fill="#F8F6F2"
            fillOpacity="0.88"
            stroke={activeLayer === 'camera' ? '#A83D42' : '#171717'}
            strokeOpacity={activeLayer === 'camera' ? 0.85 : 0.22}
            strokeWidth={activeLayer === 'camera' ? 1.8 : 1.2}
          />
          <ellipse
            cx="118"
            cy="46"
            rx="14"
            ry="8"
            fill="#171717"
            stroke="#A83D42"
            strokeWidth="1.6"
          />
          <ellipse cx="118" cy="46" rx="6" ry="3.5" fill="#242323" />
          <ellipse
            cx="152"
            cy="42"
            rx="10"
            ry="5.5"
            fill="#171717"
            stroke="#849B83"
            strokeWidth="1.4"
          />
          <ellipse cx="152" cy="54" rx="7" ry="4" fill="#171717" stroke="#77736F" strokeWidth="1" />
        </motion.svg>

        {/* Layer 1 (Top): Frosted OLED Display Assembly */}
        <motion.svg
          style={{ y: layerDisplayY }}
          initial={{ opacity: 0, y: -22 }}
          animate={{
            opacity: layerOpacity('display'),
            scale: activeLayer === 'display' ? 1.045 : 1,
            y: 0,
          }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.45, delay: activeLayer ? 0 : 0.06, ease: EDITORIAL_EASE }
          }
          viewBox="0 0 280 118"
          className="absolute bottom-[64%] h-auto w-[235px] sm:w-[275px]"
          aria-hidden="true"
        >
          <path
            d="M140 12 L254 50 L140 88 L26 50 Z"
            fill="#FFFFFF"
            fillOpacity="0.82"
            stroke="#A83D42"
            strokeOpacity={activeLayer === 'display' ? 0.95 : 0.55}
            strokeWidth={activeLayer === 'display' ? 1.9 : 1.4}
          />
          <path
            d="M140 20 L240 50 L140 80 L40 50 Z"
            fill="#171717"
            fillOpacity="0.06"
            stroke="#171717"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <path d="M90 36 L160 22 L182 29 L112 43 Z" fill="#FFFFFF" fillOpacity="0.88" />
          <circle cx="140" cy="27" r="2.2" fill="#A83D42" />
        </motion.svg>

        {/* Desktop interactive floating liquid-glass component cards */}
        {FLOATING_SPECS.map((card) => {
          const Icon = card.icon;
          const isFocused = activeLayer === card.id;
          return (
            <motion.button
              type="button"
              key={card.id}
              onMouseEnter={() => setActiveLayer(card.id)}
              onMouseLeave={() => setActiveLayer(null)}
              onFocus={() => setActiveLayer(card.id)}
              onBlur={() => setActiveLayer(null)}
              onClick={() => setActiveLayer((prev) => (prev === card.id ? null : card.id))}
              aria-pressed={isFocused}
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={
                shouldReduceMotion
                  ? { opacity: 1, scale: isFocused ? 1.03 : 1, y: 0 }
                  : { opacity: 1, scale: isFocused ? 1.03 : 1, y: card.floatY }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 0.55, delay: card.delay, ease: EDITORIAL_EASE },
                      scale: { duration: 0.22, ease: EDITORIAL_EASE },
                      y: {
                        duration: card.duration,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        ease: 'easeInOut',
                        delay: card.delay,
                      },
                    }
              }
              className={`absolute z-10 hidden w-[166px] cursor-pointer rounded-2xl border p-2.5 text-left backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-[#A83D42] sm:block xl:w-[184px] xl:p-3 ${
                isDark
                  ? 'border-white/[0.12] bg-[#1E1F1C]/88 shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
                  : 'glass-floating-card'
              } ${card.position} ${
                isFocused ? 'border-[#A83D42]/70 ring-1 ring-[#A83D42]/30' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em] ${
                    isDark ? 'text-[#F6F4EF]/62' : 'text-[#77736F]'
                  }`}
                >
                  <Icon
                    className={`h-3 w-3 ${isDark ? 'text-[#D0666B]' : 'text-[#A83D42]'}`}
                    aria-hidden="true"
                  />
                  {card.label}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
              </div>
              <p
                className={`mt-1.5 text-[12px] font-semibold leading-snug ${
                  isDark ? 'text-[#F6F4EF]' : 'text-[#171717]'
                }`}
              >
                {card.title}
              </p>
              <div
                className={`mt-2 flex items-center justify-between border-t pt-1.5 ${
                  isDark ? 'border-white/[0.1]' : 'border-[#E8E3DC]/80'
                }`}
              >
                <span className={`text-[10px] ${isDark ? 'text-[#F6F4EF]/58' : 'text-[#77736F]'}`}>
                  {card.index} · {card.meta}
                </span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    isDark ? 'text-[#F6F4EF]' : 'text-[#171717]'
                  }`}
                >
                  {card.price}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Compact mobile component pills */}
      <div className="mt-2 flex flex-wrap justify-center gap-2 sm:hidden">
        {FLOATING_SPECS.map((card) => {
          const isFocused = activeLayer === card.id;
          return (
            <button
              type="button"
              key={card.id}
              onClick={() => setActiveLayer((prev) => (prev === card.id ? null : card.id))}
              aria-pressed={isFocused}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition-colors ${
                isDark
                  ? 'border-white/[0.14] bg-[#1E1F1C]/90 text-[#F6F4EF]'
                  : 'glass-pill text-[#171717]'
              } ${isFocused ? 'border-[#A83D42]' : ''}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
              <span className="font-medium">{card.label}</span>
              <span className={`font-mono text-[10px] ${isDark ? 'text-[#F6F4EF]/60' : 'text-[#77736F]'}`}>
                {card.price}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex justify-center">
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${
            isDark
              ? 'border-white/[0.12] bg-[#1E1F1C]/85 text-[#F6F4EF]/68'
              : 'glass-pill text-[#77736F]'
          }`}
        >
          <Layers
            className={`h-3 w-3 ${isDark ? 'text-[#D0666B]' : 'text-[#A83D42]'}`}
            aria-hidden="true"
          />
          <span>Interactive exploded diagram · Sample demo labels</span>
        </div>
      </div>
    </div>
  );
}
