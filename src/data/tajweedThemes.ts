export interface TajweedTheme {
  id: string;
  name: string;
  description: string;
  colors: {
    ghunnah: string;
    ikhfa: string;
    idghamGhunnah: string;
    idghamNoGhunnah: string;
    iqlab: string;
    qalqalah: string;
    maddNormal: string;
    maddPermissible: string;
    maddObligatory: string;
    maddNecessary: string;
    laamShamsiyah: string;
    silent: string;
    hamzaWasl: string;
    tafkhim: string;
  };
}

export const tajweedThemes: TajweedTheme[] = [
  {
    id: 'dar-al-marefa',
    name: 'Dar Al-Marefa',
    description: 'Quran.com Tajweed color scheme',
    colors: {
      ghunnah: '#2E7D32',
      ikhfa: '#2E7D32',
      idghamGhunnah: '#2E7D32',
      idghamNoGhunnah: '#AAAAAA',
      iqlab: '#2E7D32',
      qalqalah: '#42A5F5',
      maddNormal: '#C5A028',
      maddPermissible: '#E8870E',
      maddObligatory: '#D93025',
      maddNecessary: '#B71C1C',
      laamShamsiyah: '#AAAAAA',
      silent: '#AAAAAA',
      hamzaWasl: '#AAAAAA',
      tafkhim: '#3949AB',
    },
  },
  {
    id: 'madina-mushaf',
    name: 'Madina Mushaf',
    description: 'King Fahd Complex edition colors',
    colors: {
      ghunnah: '#228B22',
      ikhfa: '#228B22',
      idghamGhunnah: '#228B22',
      idghamNoGhunnah: '#A9A9A9',
      iqlab: '#228B22',
      qalqalah: '#4169E1',
      maddNormal: '#DAA520',
      maddPermissible: '#FF8C00',
      maddObligatory: '#DC143C',
      maddNecessary: '#B22222',
      laamShamsiyah: '#A9A9A9',
      silent: '#A9A9A9',
      hamzaWasl: '#808080',
      tafkhim: '#3F51B5',
    },
  },
  {
    id: 'modern-blue',
    name: 'Modern Blue',
    description: 'Contemporary blue-focused palette',
    colors: {
      ghunnah: '#10B981',
      ikhfa: '#10B981',
      idghamGhunnah: '#10B981',
      idghamNoGhunnah: '#9CA3AF',
      iqlab: '#10B981',
      qalqalah: '#6366F1',
      maddNormal: '#F59E0B',
      maddPermissible: '#F97316',
      maddObligatory: '#EF4444',
      maddNecessary: '#DC2626',
      laamShamsiyah: '#9CA3AF',
      silent: '#9CA3AF',
      hamzaWasl: '#6B7280',
      tafkhim: '#4F46E5',
    },
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    description: 'Enhanced visibility for accessibility',
    colors: {
      ghunnah: '#00E676',
      ikhfa: '#00E676',
      idghamGhunnah: '#00E676',
      idghamNoGhunnah: '#C0C0C0',
      iqlab: '#00E676',
      qalqalah: '#40C4FF',
      maddNormal: '#FFD600',
      maddPermissible: '#FF9100',
      maddObligatory: '#FF1744',
      maddNecessary: '#D50000',
      laamShamsiyah: '#C0C0C0',
      silent: '#C0C0C0',
      hamzaWasl: '#A0A0A0',
      tafkhim: '#536DFE',
    },
  },
  {
    id: 'warm-earth',
    name: 'Warm Earth',
    description: 'Soft, earthy tones for comfortable reading',
    colors: {
      ghunnah: '#2D6A4F',
      ikhfa: '#2D6A4F',
      idghamGhunnah: '#2D6A4F',
      idghamNoGhunnah: '#8B8B8B',
      iqlab: '#2D6A4F',
      qalqalah: '#457B9D',
      maddNormal: '#B8860B',
      maddPermissible: '#E07A5F',
      maddObligatory: '#A4161A',
      maddNecessary: '#660708',
      laamShamsiyah: '#8B8B8B',
      silent: '#8B8B8B',
      hamzaWasl: '#6B6B6B',
      tafkhim: '#1D3557',
    },
  },
];

export const getThemeById = (id: string): TajweedTheme => {
  return tajweedThemes.find(t => t.id === id) || tajweedThemes[0];
};
