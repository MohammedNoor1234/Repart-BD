'use client';

import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { BatteryCharging, Camera, Cpu, Monitor, Layers } from 'lucide-react';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';

const FLOATING_SPECS = [
  {
    id: 'display',
    label: 'Display Panel',
    title: '6.67" OLED Module',
    meta: 'Grade B · Sample',
    price: '৳3,400',
    dot: 'bg-[#849B83]',
    icon: Monitor,
    position: 'top-2 -left-2 lg:-left-10',
    delay: 0.25,
    floatY: [-4, 4],
    duration: 5.4,
  },
  {
    id: 'camera',
    label: 'Camera Array',
    title: '108MP Sensor Unit',
    meta: 'Grade A · Sample',
    price: '৳1,950',
    dot: 'bg-[#849B83]',
    icon: Camera,
    position: 'top-12 -right-2 lg:-right-8',
    delay: 0.35,
    floatY: [4, -4],
    duration: 6.1,
  },
  {
    id: 'board',
    label: 'Circuit Board',
    title: 'Logic Board (Donor)',
    meta: 'Grade D · Sample',
    price: '৳950',
    dot: 'bg-[#A83D42]',
    icon: Cpu,
    position: 'bottom-28 -left-2 lg:-left-12',
    delay: 0.45,
    floatY: [-3, 5],
    duration: 6.6,
  },
  {
    id: 'battery',
    label: 'Battery Pack',
    title: '5000mAh Li-Po (82%)',
    meta: 'Grade B · Sample',
    price: '৳1,150',
    dot: 'bg-[#C65B60]',
    icon: BatteryCharging,
    position: 'bottom-16 -right-2 lg:-right-10',
    delay: 0.55,
    floatY: [5, -3],
    duration: 5.8,
  },
];

export function ExplodedDeviceHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  // Gentle scroll-driven layer separation (exploded view parallax)
  const layerDisplayY = useTransform(scrollYProgress, [0, 1], [0, -28]);
  const layerCameraY = useTransform(scrollYProgress, [0, 1], [0, -14]);
  const layerBoardY = useTransform(scrollYProgress, [0, 1], [0, 6]);
  const layerBatteryY = useTransform(scrollYProgress, [0, 1], [0, 22]);
  const layerChassisY = useTransform(scrollYProgress, [0, 1], [0, 38]);

  return (
    <div ref={containerRef} className="relative mx-auto w-full max-w-[560px] pt-4 pb-6 lg:py-6">
      {/* Subtle ambient light pools (lightweight radial gradients, zero giant blur lag) */}
      <div
        className="pointer-events-none absolute inset-6 -z-10 rounded-full opacity-60"
        style={{
          background:
            'radial-gradient(circle at 38% 35%, rgba(168, 61, 66, 0.14), transparent 55%), radial-gradient(circle at 68% 65%, rgba(132, 155, 131, 0.16), transparent 52%)',
        }}
        aria-hidden="true"
      />

      {/* Exploded hardware composition stage */}
      <div className="relative flex h-[370px] items-center justify-center sm:h-[430px]">
        {/* Architectural orbit ring */}
        <div
          className="pointer-events-none absolute h-[290px] w-[290px] rounded-full border border-[#E8E3DC] sm:h-[340px] sm:w-[340px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute h-[220px] w-[220px] rounded-full border border-dashed border-[#A83D42]/22 sm:h-[260px] sm:w-[260px]"
          aria-hidden="true"
        />

        {/* Layer 5 (Bottom): Anodized Aluminum Chassis */}
        <motion.svg
          style={{ y: layerChassisY }}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.35, ease: EDITORIAL_EASE }}
          viewBox="0 0 280 120"
          className="absolute bottom-[14%] h-auto w-[235px] sm:w-[275px]"
          aria-hidden="true"
        >
          <path
            d="M140 16 L256 54 L140 94 L24 54 Z"
            fill="#171717"
            stroke="#242323"
            strokeWidth="1.5"
          />
          <path
            d="M24 54 L140 94 L140 105 L24 65 Z"
            fill="#242323"
          />
          <path
            d="M256 54 L140 94 L140 105 L256 65 Z"
            fill="#0F0F0F"
          />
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
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72, delay: 0.28, ease: EDITORIAL_EASE }}
          viewBox="0 0 280 110"
          className="absolute bottom-[27%] h-auto w-[225px] sm:w-[265px]"
          aria-hidden="true"
        >
          <path
            d="M140 18 L236 50 L140 82 L44 50 Z"
            fill="#242323"
            stroke="#77736F"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <path d="M44 50 L140 82 L140 90 L44 58 Z" fill="#1A1919" />
          <path d="M236 50 L140 82 L140 90 L236 58 Z" fill="#111111" />
          {/* Cell accent stripe */}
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
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: EDITORIAL_EASE }}
          viewBox="0 0 280 110"
          className="absolute bottom-[40%] h-auto w-[225px] sm:w-[265px]"
          aria-hidden="true"
        >
          <path
            d="M140 18 L234 49 L140 80 L46 49 Z"
            fill="#2F3B30"
            stroke="#849B83"
            strokeOpacity="0.8"
            strokeWidth="1.3"
          />
          <path d="M46 49 L140 80 L140 86 L46 55 Z" fill="#1F2820" />
          <path d="M234 49 L140 80 L140 86 L234 55 Z" fill="#171E18" />
          {/* SoC IC chip */}
          <path d="M140 35 L168 44 L140 53 L112 44 Z" fill="#171717" stroke="#E8E3DC" strokeOpacity="0.5" strokeWidth="1" />
          {/* Subtle copper/crimson traces */}
          <path d="M112 44 L80 48 M168 44 L204 49 M140 53 L140 70" stroke="#C65B60" strokeWidth="1.2" strokeOpacity="0.85" />
          <circle cx="80" cy="48" r="2.2" fill="#E8E3DC" />
          <circle cx="204" cy="49" r="2.2" fill="#E8E3DC" />
          <rect x="92" y="54" width="14" height="6" rx="1" fill="#171717" transform="rotate(18 99 57)" />
          <rect x="172" y="54" width="14" height="6" rx="1" fill="#171717" transform="rotate(-18 179 57)" />
        </motion.svg>

        {/* Layer 2: Precision Camera & Sensor Array */}
        <motion.svg
          style={{ y: layerCameraY }}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.68, delay: 0.14, ease: EDITORIAL_EASE }}
          viewBox="0 0 280 100"
          className="absolute bottom-[53%] h-auto w-[215px] sm:w-[255px]"
          aria-hidden="true"
        >
          <path
            d="M140 20 L226 48 L140 76 L54 48 Z"
            fill="#F8F6F2"
            fillOpacity="0.88"
            stroke="#171717"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <ellipse cx="118" cy="46" rx="14" ry="8" fill="#171717" stroke="#A83D42" strokeWidth="1.6" />
          <ellipse cx="118" cy="46" rx="6" ry="3.5" fill="#242323" />
          <ellipse cx="152" cy="42" rx="10" ry="5.5" fill="#171717" stroke="#849B83" strokeWidth="1.4" />
          <ellipse cx="152" cy="54" rx="7" ry="4" fill="#171717" stroke="#77736F" strokeWidth="1" />
        </motion.svg>

        {/* Layer 1 (Top): Frosted OLED Display Assembly */}
        <motion.svg
          style={{ y: layerDisplayY }}
          initial={{ opacity: 0, y: -22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.78, delay: 0.06, ease: EDITORIAL_EASE }}
          viewBox="0 0 280 118"
          className="absolute bottom-[64%] h-auto w-[235px] sm:w-[275px]"
          aria-hidden="true"
        >
          <path
            d="M140 12 L254 50 L140 88 L26 50 Z"
            fill="#FFFFFF"
            fillOpacity="0.78"
            stroke="#A83D42"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <path
            d="M140 20 L240 50 L140 80 L40 50 Z"
            fill="#171717"
            fillOpacity="0.06"
            stroke="#171717"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Subtle glass reflection diagonal */}
          <path
            d="M90 36 L160 22 L182 29 L112 43 Z"
            fill="#FFFFFF"
            fillOpacity="0.85"
          />
          <circle cx="140" cy="27" r="2.2" fill="#A83D42" />
        </motion.svg>

        {/* Desktop floating liquid-glass component cards */}
        {FLOATING_SPECS.map((card) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: card.floatY }}
              transition={{
                opacity: { duration: 0.55, delay: card.delay, ease: EDITORIAL_EASE },
                scale: { duration: 0.55, delay: card.delay, ease: EDITORIAL_EASE },
                y: {
                  duration: card.duration,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  ease: 'easeInOut',
                  delay: card.delay,
                },
              }}
              className={`glass-floating-card absolute z-10 hidden w-[178px] rounded-2xl p-3 sm:block ${card.position}`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#77736F]">
                  <Icon className="h-3 w-3 text-[#A83D42]" aria-hidden="true" />
                  {card.label}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-[12px] font-semibold leading-snug text-[#171717]">
                {card.title}
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-[#E8E3DC]/80 pt-1.5">
                <span className="text-[10px] text-[#77736F]">{card.meta}</span>
                <span className="font-mono text-[11px] font-semibold text-[#171717]">
                  {card.price}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Bottom disclosure pill + compact mobile card row */}
      <div className="mt-2 flex flex-wrap justify-center gap-2 sm:hidden">
        {FLOATING_SPECS.map((card) => (
          <span
            key={card.id}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-[#171717]"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} aria-hidden="true" />
            <span className="font-medium">{card.label}</span>
            <span className="font-mono text-[10px] text-[#77736F]">{card.price}</span>
          </span>
        ))}
      </div>

      <div className="mt-3 flex justify-center">
        <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
          <Layers className="h-3 w-3 text-[#A83D42]" aria-hidden="true" />
          <span>Exploded recovery illustration · Sample demo labels</span>
        </div>
      </div>
    </div>
  );
}
