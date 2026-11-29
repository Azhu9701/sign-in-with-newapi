import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, MONO } from './theme';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const fadeIn = (frame: number, start: number, dur = 15) =>
  interpolate(frame, [start, start + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

export const rise = (frame: number, start: number, dur = 18, distance = 36) => {
  const p = interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const eased = 1 - Math.pow(1 - p, 3);
  return { opacity: p, transform: `translateY(${(1 - eased) * distance}px)` };
};

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.05 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      opacity,
      backgroundImage:
        'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.12) 0 1px, transparent 1px), radial-gradient(circle at 70% 60%, rgba(255,255,255,0.09) 0 1px, transparent 1px)',
      backgroundSize: '3px 3px, 5px 5px',
      mixBlendMode: 'overlay',
    }}
  />
);

export const SiwnaMark: React.FC<{ size?: number; color?: string; glow?: boolean }> = ({
  size = 34, color = C.accent, glow = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ filter: glow ? `drop-shadow(0 0 18px ${color}66)` : undefined }}>
    <rect x="12" y="12" width="76" height="76" rx="22" stroke={color} strokeWidth="6" fill="none" opacity="0.9" />
    <circle cx="40" cy="50" r="11" stroke={color} strokeWidth="6" fill="none" />
    <path d="M51 50 H75 M67 50 V61" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const BrandTag: React.FC<{ label?: string }> = ({ label = 'SIWNA · SIGN IN WITH NEW API' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: C.muted, fontFamily: FONT, fontSize: 19, letterSpacing: 3 }}>
    <SiwnaMark size={30} color={C.accent} />
    <span>{label}</span>
  </div>
);

export const Kicker: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.accent }) => (
  <div style={{
    display: 'inline-flex', alignItems: 'center', gap: 10,
    padding: '8px 18px', border: `1px solid ${color}55`, borderRadius: 999,
    color, fontFamily: MONO, fontSize: 18, letterSpacing: 2, textTransform: 'uppercase',
  }}>
    <span style={{ width: 8, height: 8, borderRadius: 99, background: color, display: 'inline-block' }} />
    {children}
  </div>
);

export const PaperCard: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; rotate?: number }> = ({
  children, style, rotate = 0,
}) => (
  <div style={{
    background: `linear-gradient(160deg, ${C.paper}, ${C.paperDim})`,
    color: C.ink, borderRadius: 26,
    boxShadow: '0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.5)',
    transform: `rotate(${rotate}deg)`,
    ...style,
  }}>
    {children}
  </div>
);

export const PhoneFrame: React.FC<{ src?: string; children?: React.ReactNode; width?: number; style?: React.CSSProperties }> = ({
  src, children, width = 340, style,
}) => {
  const height = width * 1.72;
  return (
    <div style={{
      width, height, borderRadius: width * 0.13, background: '#050807', padding: width * 0.028,
      boxShadow: '0 36px 90px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.14)',
      ...style,
    }}>
      <div style={{ width: '100%', height: '100%', borderRadius: width * 0.105, overflow: 'hidden', position: 'relative', background: '#0A0F0E' }}>
        {src ? <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }} /> : children}
      </div>
    </div>
  );
};

export const Pop: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ delay = 0, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame: frame - delay, fps, config: { damping: 16, stiffness: 160, mass: 0.7 } });
  return <div style={{ opacity: clamp(scale), transform: `scale(${0.86 + scale * 0.14})`, ...style }}>{children}</div>;
};

export function splitSubtitles(text: string): string[] {
  const primary = text.split(/(?<=[。！？])/).map(s => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const s of primary) {
    if (s.length <= 24) out.push(s);
    else {
      const subs = s.split(/(?<=[，、：；])/).map(x => x.trim()).filter(Boolean);
      let buf = '';
      for (const part of subs) {
        if ((buf + part).length > 26 && buf) { out.push(buf); buf = part; }
        else buf += part;
      }
      if (buf) out.push(buf);
    }
  }
  return out.length ? out : [text];
}

export const SceneShell: React.FC<{
  children: React.ReactNode;
  narration: string;
  speechFrames: number;
  index: number;
  total: number;
  globalProgress: number;
}> = ({ children, narration, speechFrames, index, total, globalProgress }) => {
  const frame = useCurrentFrame();
  const lines = splitSubtitles(narration);
  const totalChars = lines.reduce((acc, s) => acc + Math.max(1, s.length), 0);
  let cursor = 0;
  let active = lines[lines.length - 1];
  for (const line of lines) {
    const span = Math.max(12, Math.round((line.length / totalChars) * speechFrames));
    if (frame < cursor + span) { active = line; break; }
    cursor += span;
  }
  const subOpacity = interpolate(frame, [0, 8, speechFrames, speechFrames + 10], [0, 0.94, 0.94, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{
      background: `radial-gradient(1200px 700px at 15% -10%, #14211C 0%, ${C.bg} 55%, #070B0A 100%)`,
      fontFamily: FONT, color: C.white, overflow: 'hidden',
    }}>
      <Grain />
      <div style={{ position: 'absolute', left: 96, top: 60 }}>
        <BrandTag />
      </div>
      <div style={{ position: 'absolute', right: 96, top: 64, color: C.dim, fontFamily: MONO, fontSize: 18, letterSpacing: 2 }}>
        {String(index).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </div>
      {children}
      <div style={{ position: 'absolute', left: 96, right: 96, bottom: 54, display: 'flex', justifyContent: 'center', opacity: subOpacity }}>
        <div style={{
          maxWidth: 1460, textAlign: 'center', color: '#D8E7E0', fontSize: 31,
          letterSpacing: 1.2, lineHeight: 1.45, textShadow: '0 2px 18px rgba(0,0,0,0.72)',
          padding: '8px 22px', borderRadius: 12, background: 'rgba(10, 15, 14, 0.62)',
        }}>{active}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 4, width: `${clamp(globalProgress) * 100}%`, background: `linear-gradient(90deg, ${C.accent}22, ${C.accent})` }} />
    </AbsoluteFill>
  );
};
