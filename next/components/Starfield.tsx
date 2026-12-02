'use client';
import { useEffect } from 'react';

export default function Starfield() {
  useEffect(() => {
    const el = document.getElementById('stars');
    if (!el || el.dataset.init) return;
    el.dataset.init = '1';
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = 0; i < 120; i++) {
      const s = document.createElement('div');
      const size = Math.random() * 2 + 0.5;
      Object.assign(s.style, {
        position: 'absolute',
        left: Math.random() * W + 'px',
        top: Math.random() * H + 'px',
        width: size + 'px',
        height: size + 'px',
        background: '#fff',
        borderRadius: '50%',
        opacity: String(Math.random() * 0.5 + 0.1),
        animation: `twinkle ${2 + Math.random() * 4}s ease-in-out infinite`,
        animationDelay: Math.random() * 4 + 's',
      });
      el.appendChild(s);
    }
  }, []);

  return (
    <div className="starfield" aria-hidden="true">
      <div id="stars" style={{ position: 'absolute', inset: 0 }} />
    </div>
  );
}
