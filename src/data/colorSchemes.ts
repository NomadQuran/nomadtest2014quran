export interface ColorScheme {
  id: string;
  name: string;
  description: string;
  preview: {
    primary: string;
    secondary: string;
    background: string;
  };
}

export const colorSchemes: ColorScheme[] = [
  {
    id: 'emerald-gold',
    name: 'Emerald Night',
    description: 'Deep emerald with gold accents',
    preview: {
      primary: '#34D399',
      secondary: '#D4A853',
      background: '#0D1F17',
    },
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Depths',
    description: 'Deep blue immersive theme',
    preview: {
      primary: '#38BDF8',
      secondary: '#0EA5E9',
      background: '#0C1929',
    },
  },
  {
    id: 'royal-purple',
    name: 'Royal Violet',
    description: 'Rich purple immersive theme',
    preview: {
      primary: '#A78BFA',
      secondary: '#8B5CF6',
      background: '#1A0F2E',
    },
  },
  {
    id: 'warm-brown',
    name: 'Amber Glow',
    description: 'Warm amber night theme',
    preview: {
      primary: '#FBBF24',
      secondary: '#F59E0B',
      background: '#1C1408',
    },
  },
  {
    id: 'forest-green',
    name: 'Forest Night',
    description: 'Deep forest immersive theme',
    preview: {
      primary: '#4ADE80',
      secondary: '#22C55E',
      background: '#0A1F0D',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    description: 'Deep midnight immersive theme',
    preview: {
      primary: '#60A5FA',
      secondary: '#3B82F6',
      background: '#0F172A',
    },
  },
  {
    id: 'rose-gold',
    name: 'Rose Gold',
    description: 'Elegant rose gold theme',
    preview: {
      primary: '#FB7185',
      secondary: '#F43F5E',
      background: '#1F0A10',
    },
  },
  {
    id: 'slate-grey',
    name: 'Slate Grey',
    description: 'Cool grey monochrome theme',
    preview: {
      primary: '#94A3B8',
      secondary: '#64748B',
      background: '#0F1318',
    },
  },
  {
    id: 'burnt-orange',
    name: 'Burnt Orange',
    description: 'Warm orange sunset theme',
    preview: {
      primary: '#F97316',
      secondary: '#EA580C',
      background: '#1A0E04',
    },
  },
  {
    id: 'earth-brown',
    name: 'Earth Brown',
    description: 'Rich earthy brown theme',
    preview: {
      primary: '#A0845C',
      secondary: '#8B6F47',
      background: '#1A1208',
    },
  },
  {
    id: 'warm-beige',
    name: 'Warm Beige',
    description: 'Soft warm beige theme',
    preview: {
      primary: '#D4B896',
      secondary: '#C4A882',
      background: '#1A1610',
    },
  },
  {
    id: 'nude-green',
    name: 'Sage Cream',
    description: 'Soft sage green with creamy tones',
    preview: {
      primary: '#8FAE8B',
      secondary: '#A3C09F',
      background: '#F5F2ED',
    },
  },
  {
    id: 'nude-blue',
    name: 'Dusty Blue',
    description: 'Muted dusty blue with warm cream',
    preview: {
      primary: '#7A9BB5',
      secondary: '#92ADBE',
      background: '#F4F1EC',
    },
  },
  {
    id: 'nude-yellow',
    name: 'Honey Cream',
    description: 'Soft honey yellow with ivory tones',
    preview: {
      primary: '#C9A96E',
      secondary: '#D4B87E',
      background: '#F6F3ED',
    },
  },
  {
    id: 'nude-orange',
    name: 'Apricot Blush',
    description: 'Muted apricot with creamy warmth',
    preview: {
      primary: '#C08B6C',
      secondary: '#CFA085',
      background: '#F5F1EB',
    },
  },
  {
    id: 'nude-pink',
    name: 'Rose Petal',
    description: 'Soft dusty rose with warm cream',
    preview: {
      primary: '#C0919A',
      secondary: '#CFA3AB',
      background: '#F5F1EF',
    },
  },
  {
    id: 'nude-brown',
    name: 'Mocha Cream',
    description: 'Warm mocha brown with soft ivory',
    preview: {
      primary: '#9E8674',
      secondary: '#B09A88',
      background: '#F4F0EA',
    },
  },
  {
    id: 'nude-beige',
    name: 'Almond Silk',
    description: 'Delicate almond beige with cream',
    preview: {
      primary: '#BBA78F',
      secondary: '#CCBAA4',
      background: '#F6F3EE',
    },
  },
  {
    id: 'nude-grey',
    name: 'Dove Grey',
    description: 'Soft dove grey with warm undertones',
    preview: {
      primary: '#9A9A9A',
      secondary: '#ABABAB',
      background: '#F4F2F0',
    },
  },
  {
    id: 'nude-baby-blue',
    name: 'Cloud Blue',
    description: 'Gentle baby blue with ivory cream',
    preview: {
      primary: '#8CB4CC',
      secondary: '#A0C4D6',
      background: '#F3F1ED',
    },
  },
  {
    id: 'nude-purple',
    name: 'Lavender Mist',
    description: 'Soft lavender with creamy warmth',
    preview: {
      primary: '#A08DB8',
      secondary: '#B2A0C7',
      background: '#F4F1EE',
    },
  },
];

export const getSchemeById = (id: string): ColorScheme => {
  return colorSchemes.find(s => s.id === id) || colorSchemes[0];
};