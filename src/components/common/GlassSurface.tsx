import React, { useEffect, useMemo, useRef, useState } from 'react';
import LiquidGlass from 'liquid-glass-react';
import { useTheme } from '../../contexts/ThemeContext';

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /**
   * Opt-in true SVG refraction lens powered by `liquid-glass-react` on Chromium browsers.
   * Falls back cleanly to Apple Liquid Glass CSS on Safari/iOS/Firefox or reduced motion.
   */
  optical?: boolean;
  cornerRadius?: number;
  displacementScale?: number;
  blurAmount?: number;
  elasticity?: number;
  padding?: string;
}

function supportsOpticalLiquidGlass(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const ua = navigator.userAgent.toLowerCase();
  const isChromium = ua.includes('chrome') || ua.includes('edg') || ua.includes('crios');
  const isFirefox = ua.includes('firefox');
  const isSafariOnly = ua.includes('safari') && !isChromium;
  return isChromium && !isFirefox && !isSafariOnly;
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  optical = false,
  cornerRadius = 24,
  displacementScale = 48,
  blurAmount = 0.08,
  elasticity = 0.12,
  padding = '12px 20px',
  className = '',
  style,
  ...rest
}) => {
  const { isDark } = useTheme();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const useOptical = useMemo(() => optical && supportsOpticalLiquidGlass(), [optical]);

  useEffect(() => {
    if (!useOptical || !measureRef.current) return;
    const node = measureRef.current;
    const update = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: Math.ceil(rect.width), h: Math.ceil(rect.height) });
      }
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(node);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [useOptical]);

  if (!useOptical) {
    return (
      <div className={`glass-panel ${className}`.trim()} style={style} {...rest}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`lg-optical-host ${className}`.trim()}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: size.w ? `${size.w}px` : undefined,
        minHeight: size.h ? `${size.h}px` : undefined,
        ...style,
      }}
      {...rest}
    >
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{
          visibility: 'hidden',
          pointerEvents: 'none',
          padding,
          display: 'inline-flex',
          alignItems: 'center',
        }}
      >
        {children}
      </div>

      <LiquidGlass
        cornerRadius={cornerRadius}
        displacementScale={displacementScale}
        blurAmount={blurAmount}
        saturation={145}
        aberrationIntensity={1.5}
        elasticity={elasticity}
        padding={padding}
        overLight={!isDark}
        mouseContainer={hostRef}
        style={{ position: 'absolute', top: '50%', left: '50%' }}
      >
        <div className="lg-optical-content">{children}</div>
      </LiquidGlass>
    </div>
  );
};
