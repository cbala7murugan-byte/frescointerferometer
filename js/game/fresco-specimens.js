(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  Fresco.SPECIMENS = [
    {
      id: 'botanical',
      title: 'San Lorenzo Vault',
      subtitle: 'Botanical Medallion',
      era: 'c. 1468 · Florence',
      difficulty: 'Apprentice',
      imageKey: 'botanical',
      imageSrc: 'images/fresco-botanical.jpg',
      palette: {
        base: '#c7b08e',
        accent: '#6b8558',
        secondary: '#a85a3a',
        gold: '#d8b467'
      },
      ambientDrift: 0.14,
      description: 'An early Renaissance lime-plaster medallion exhibiting moisture-induced detachment pockets around its gilded border.',
      defects: [
        {
          id: 'b1',
          type: 'detachment',
          label: 'Upper-Left Plaster Blister',
          u: 0.27,
          v: 0.34,
          rx: 0.105,
          ry: 0.125,
          angle: 0.25,
          strength: 1.05
        },
        {
          id: 'b2',
          type: 'detachment',
          label: 'Central Medallion Separation',
          u: 0.56,
          v: 0.58,
          rx: 0.12,
          ry: 0.11,
          angle: -0.2,
          strength: 1.25
        },
        {
          id: 'b3',
          type: 'detachment',
          label: 'Lower-Right Rim Pocket',
          u: 0.78,
          v: 0.72,
          rx: 0.085,
          ry: 0.095,
          angle: 0.4,
          strength: 0.92
        }
      ]
    },
    {
      id: 'celestial',
      title: 'Chapel of the Azure Dome',
      subtitle: 'Celestial Astrolabe',
      era: 'c. 1512 · Siena',
      difficulty: 'Conservator',
      imageKey: 'celestial',
      imageSrc: 'images/fresco-celestial.jpg',
      palette: {
        base: '#213a63',
        accent: '#d9b563',
        secondary: '#456fa0',
        gold: '#f0d48a'
      },
      ambientDrift: 0.22,
      description: 'A lapis lazuli vault fresco with suspected thermal-cycling detachments and a concealed masonry crack crossing the outer astrolabe ring.',
      defects: [
        {
          id: 'c1',
          type: 'detachment',
          label: 'West Horizon Delamination',
          u: 0.23,
          v: 0.54,
          rx: 0.11,
          ry: 0.12,
          angle: 0.1,
          strength: 1.15
        },
        {
          id: 'c2',
          type: 'crack',
          label: 'Meridian Hairline Fracture',
          u: 0.54,
          v: 0.34,
          u2: 0.69,
          v2: 0.56,
          length: 0.26,
          strength: 1.15
        },
        {
          id: 'c3',
          type: 'void',
          label: 'Lower Starfield Cavity',
          u: 0.46,
          v: 0.77,
          rx: 0.09,
          ry: 0.07,
          angle: -0.35,
          strength: 1.48
        },
        {
          id: 'c4',
          type: 'detachment',
          label: 'East Crest Lifting',
          u: 0.8,
          v: 0.31,
          rx: 0.088,
          ry: 0.095,
          angle: 0.5,
          strength: 0.96
        }
      ]
    },
    {
      id: 'archway',
      title: 'Piazza Annunciation Lunette',
      subtitle: 'Gilded Archway Vista',
      era: 'c. 1495 · Umbria',
      difficulty: 'Master',
      imageKey: 'archway',
      imageSrc: 'images/fresco-archway.jpg',
      palette: {
        base: '#c9b497',
        accent: '#7ca2c0',
        secondary: '#9d5940',
        gold: '#e0bc70'
      },
      ambientDrift: 0.28,
      description: 'An architectural trompe-l’oeil fresco anchored to brick masonry. Deep air voids and twin settling fissures threaten the painted vault.',
      defects: [
        {
          id: 'a1',
          type: 'void',
          label: 'Left Spandrel Void',
          u: 0.2,
          v: 0.3,
          rx: 0.088,
          ry: 0.068,
          angle: 0.55,
          strength: 1.55
        },
        {
          id: 'a2',
          type: 'crack',
          label: 'Column Shear Crack',
          u: 0.36,
          v: 0.52,
          u2: 0.43,
          v2: 0.82,
          strength: 1.25
        },
        {
          id: 'a3',
          type: 'detachment',
          label: 'Horizon Plaster Bubble',
          u: 0.55,
          v: 0.44,
          rx: 0.09,
          ry: 0.1,
          angle: -0.15,
          strength: 1.05
        },
        {
          id: 'a4',
          type: 'crack',
          label: 'Vault Keystone Fissure',
          u: 0.65,
          v: 0.19,
          u2: 0.82,
          v2: 0.33,
          strength: 1.1
        },
        {
          id: 'a5',
          type: 'detachment',
          label: 'Right Plinth Separation',
          u: 0.78,
          v: 0.72,
          rx: 0.11,
          ry: 0.09,
          angle: -0.3,
          strength: 1.18
        }
      ]
    },
    {
      id: 'hypogeum',
      title: 'Hypogeum Nocturne Wall',
      subtitle: 'Sunken Sun Fresco',
      era: 'c. 340 BCE · Tarquinia',
      difficulty: 'Grand Master',
      imageKey: 'hypogeum',
      imageSrc: 'images/fresco-hypogeum.jpg',
      palette: {
        base: '#2b3038',
        accent: '#c2513d',
        secondary: '#b89452',
        gold: '#e6b86a'
      },
      ambientDrift: 0.36,
      description: 'An ancient subterranean chamber mural under high humidity and micro-seismic drift. Tune wavelength and carrier tilt carefully to separate twin voids.',
      defects: [
        {
          id: 'h1',
          type: 'void',
          label: 'Twin Cavity West',
          u: 0.31,
          v: 0.4,
          rx: 0.072,
          ry: 0.06,
          angle: 0.2,
          strength: 1.62
        },
        {
          id: 'h2',
          type: 'void',
          label: 'Twin Cavity East',
          u: 0.46,
          v: 0.37,
          rx: 0.07,
          ry: 0.058,
          angle: -0.4,
          strength: 1.45
        },
        {
          id: 'h3',
          type: 'crack',
          label: 'Diagonal Stratum Fault',
          u: 0.18,
          v: 0.65,
          u2: 0.38,
          v2: 0.84,
          strength: 1.3
        },
        {
          id: 'h4',
          type: 'detachment',
          label: 'Solar Disc Lifting',
          u: 0.67,
          v: 0.48,
          rx: 0.1,
          ry: 0.11,
          angle: 0.1,
          strength: 1.02
        },
        {
          id: 'h5',
          type: 'crack',
          label: 'Right Meander Fracture',
          u: 0.72,
          v: 0.21,
          u2: 0.88,
          v2: 0.39,
          strength: 1.15
        },
        {
          id: 'h6',
          type: 'detachment',
          label: 'Lower Amphora Delamination',
          u: 0.64,
          v: 0.8,
          rx: 0.095,
          ry: 0.075,
          angle: 0.3,
          strength: 0.98
        }
      ]
    }
  ];
})(window);
