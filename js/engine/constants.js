(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  Fresco.CONSTANTS = {
    FIELD_W: 264,
    FIELD_H: 162,
    AMBIENT_TEMP_C: 21.0,
    MAX_SAFE_TEMP_C: 42.0,
    MIN_PIN_MATCH_DIST: 0.085,
    MAX_DT: 0.05,

    WAVELENGTHS: {
      '457': { nm: 457, label: '457 nm', name: 'Diode Blue', rgb: [85, 168, 255], hex: '#55a8ff' },
      '532': { nm: 532, label: '532 nm', name: 'Nd:YAG Green', rgb: [78, 242, 158], hex: '#4ef29e' },
      '589': { nm: 589, label: '589 nm', name: 'Sodium Amber', rgb: [255, 188, 66], hex: '#ffbc42' },
      '632.8': { nm: 632.8, label: '632.8 nm', name: 'He-Ne Red', rgb: [255, 85, 112], hex: '#ff5570' }
    },

    VIEWS: {
      VISIBLE: 'visible',
      FRINGE: 'fringe',
      SPLIT: 'split',
      PHASE: 'phase',
      BENCH: 'bench'
    },

    TOOLS: {
      INSPECT: 'inspect',
      THERMAL: 'thermal',
      PIEZO: 'piezo',
      PIN_DETACHMENT: 'pin-detachment',
      PIN_CRACK: 'pin-crack',
      PIN_VOID: 'pin-void',
      ERASE: 'erase'
    },

    DEFECT_TYPES: {
      detachment: { id: 'detachment', label: 'Detachment', color: '#ffab4c', sprite: 'pinDetachment' },
      crack: { id: 'crack', label: 'Crack', color: '#ff5570', sprite: 'pinCrack' },
      void: { id: 'void', label: 'Deep Void', color: '#5ce1e6', sprite: 'pinVoid' }
    },

    VIEW_HINTS: {
      visible: 'Visible light inspection — delicate surface clues only. Switch to Interferogram (2) or Split (3) to reveal subsurface stress.',
      fringe: 'Hold & sweep the Thermal Lamp across the mural to reveal detachments (concentric rings), voids (dense ellipses), and cracks (kinked lines).',
      split: 'Drag the central brass curtain slider to compare visible lime plaster against the live speckle-pattern interferogram.',
      phase: 'Wrapped phase map (−π to +π) showing exact out-of-plane thermal expansion topography. Try +π/2 phase stepping (Space).',
      bench: 'Drag the Reference Mirror, Object Mirror, or Beam Splitter to align the interferometer and push Fringe Visibility toward 100%.'
    }
  };
})(window);
