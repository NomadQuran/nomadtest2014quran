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
    maddObligatory: string;
    laamShamsiyah: string;
    silent: string;
    hamzaWasl: string;
  };
}

export const tajweedThemes: TajweedTheme[] = [
  {
    id: 'dar-al-marefa',
    name: 'Dar Al-Marefa',
    description: 'Classic Hafs Mushaf color scheme',
    colors: {
      ghunnah: '#DD7B2C',
      ikhfa: '#DD7B2C',
      idghamGhunnah: '#DD7B2C',
      idghamNoGhunnah: '#AAAAAA',
      iqlab: '#DD7B2C',
      qalqalah: '#4A6EE2',
      maddNormal: '#4A90D9',
      maddObligatory: '#1A5FB4',
      laamShamsiyah: '#AAAAAA',
      silent: '#AAAAAA',
      hamzaWasl: '#AAAAAA',
    },
  },
  {
    id: 'madina-mushaf',
    name: 'Madina Mushaf',
    description: 'King Fahd Complex edition colors',
    colors: {
      ghunnah: '#228B22',
      ikhfa: '#4169E1',
      idghamGhunnah: '#FF8C00',
      idghamNoGhunnah: '#FF6347',
      iqlab: '#9932CC',
      qalqalah: '#0066CC',
      maddNormal: '#DC143C',
      maddObligatory: '#B22222',
      laamShamsiyah: '#A0522D',
      silent: '#A9A9A9',
      hamzaWasl: '#808080',
    },
  },
  {
    id: 'modern-blue',
    name: 'Modern Blue',
    description: 'Contemporary blue-focused palette',
    colors: {
      ghunnah: '#10B981',
      ikhfa: '#3B82F6',
      idghamGhunnah: '#F59E0B',
      idghamNoGhunnah: '#D97706',
      iqlab: '#EC4899',
      qalqalah: '#6366F1',
      maddNormal: '#EF4444',
      maddObligatory: '#DC2626',
      laamShamsiyah: '#78716C',
      silent: '#9CA3AF',
      hamzaWasl: '#6B7280',
    },
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    description: 'Enhanced visibility for accessibility',
    colors: {
      ghunnah: '#00FF00',
      ikhfa: '#00BFFF',
      idghamGhunnah: '#FFA500',
      idghamNoGhunnah: '#FF4500',
      iqlab: '#FF00FF',
      qalqalah: '#1E90FF',
      maddNormal: '#FF0000',
      maddObligatory: '#DC143C',
      laamShamsiyah: '#CD853F',
      silent: '#C0C0C0',
      hamzaWasl: '#A0A0A0',
    },
  },
  {
    id: 'warm-earth',
    name: 'Warm Earth',
    description: 'Soft, earthy tones for comfortable reading',
    colors: {
      ghunnah: '#2D6A4F',
      ikhfa: '#457B9D',
      idghamGhunnah: '#E07A5F',
      idghamNoGhunnah: '#BC6C54',
      iqlab: '#9C6644',
      qalqalah: '#1D3557',
      maddNormal: '#A4161A',
      maddObligatory: '#660708',
      laamShamsiyah: '#7F5539',
      silent: '#8B8B8B',
      hamzaWasl: '#6B6B6B',
    },
  },
];

export const getThemeById = (id: string): TajweedTheme => {
  return tajweedThemes.find(t => t.id === id) || tajweedThemes[0];
};
