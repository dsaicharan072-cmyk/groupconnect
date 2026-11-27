// ============================================================
//  client/src/components/CreditsModal.tsx
//  Displays permissive art licenses and attributions
//  Universal LPC Character Layers (CC0, CC-BY, OGA-BY) & Kenney (CC0)
// ============================================================

import React from 'react';
import '../styles/CreditsModal.css';

interface CreditsModalProps {
  onClose: () => void;
}

export default function CreditsModal({ onClose }: CreditsModalProps) {
  return (
    <div className="credits-overlay" onClick={onClose}>
      <div className="credits-modal" onClick={(e) => e.stopPropagation()}>
        <div className="credits-header">
          <div>
            <span className="credits-badge">📜 Attributions & Licenses</span>
            <h2 className="credits-title">Asset Credits</h2>
          </div>
          <button className="credits-close-btn" onClick={onClose} aria-label="Close credits">
            ✕
          </button>
        </div>

        <div className="credits-content">
          <section className="credits-section">
            <h3 className="credits-section-title">Universal LPC Character Layers</h3>
            <p className="credits-license-tag">Permissive Only: CC0, CC-BY 3.0, OGA-BY 3.0</p>
            <p className="credits-desc">
              All avatar layers used in GroupConnect are strictly filtered from the Universal LPC
              Spritesheet Character Generator repository. SA (ShareAlike) and GPL layers have been
              excluded to guarantee license safety and commercial compatibility.
            </p>
            <div className="credits-authors-box">
              <p><strong>Primary LPC Artists & Contributors:</strong></p>
              <ul>
                <li><strong>Johannes Sjölund (wulax):</strong> Base bodies, walk animations, core layers (CC-BY-SA 3.0 / GPL 3.0 base, dual-licensed CC-BY).</li>
                <li><strong>Stephen Challener (Redshrike):</strong> Character designs, heads, expressions, hair sets (CC-BY 3.0 / OGA-BY 3.0).</li>
                <li><strong>Manuel Riecke (MrBeast):</strong> Hair styles, clothing designs, hats, and accessories (CC-BY 3.0 / OGA-BY 3.0).</li>
                <li><strong>Lanea Zimmerman (Sharm):</strong> Clothing pieces, tunics, shirts, dresses, pants (CC-BY 3.0 / CC0).</li>
                <li><strong>Sander Frenken:</strong> Universal LPC Spritesheet Character Generator tool author (MIT).</li>
                <li><strong>Eliza Wyatt (makrohn) & BlueCarrot16:</strong> Modular re-alignment, palette ramps, and clothing definitions (CC-BY 3.0 / OGA-BY 3.0).</li>
                <li><strong>Nila122, Charles Sanchez, Matthew Krohn:</strong> Additional modern outfits, jackets, and accessories (CC-BY 3.0 / OGA-BY 3.0).</li>
              </ul>
            </div>
          </section>

          <section className="credits-section">
            <h3 className="credits-section-title">World & Tileset Assets</h3>
            <p className="credits-license-tag">Kenney CC0 (Public Domain)</p>
            <p className="credits-desc">
              Office floors, walls, doors, desks, chairs, and indoor furniture are derived from
              Kenney Roguelike / RPG and Roguelike Indoors packs (CC0 1.0 Universal). Scaled 2x
              nearest-neighbor for crisp 32px rendering.
            </p>
            <p className="credits-desc">
              Custom modern tech sprites (computer monitors, laptops, water cooler, whiteboards,
              conference screens, printers, snack vending machines, and exit signage) designed in
              matching 32x32 pixel style for GroupConnect.
            </p>
          </section>
        </div>

        <div className="credits-footer">
          <button className="credits-ok-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
