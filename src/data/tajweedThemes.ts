export interface TajweedPalette {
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
}

export interface TajweedTheme {
  id: string;
  name: string;
  description: string;
  /** Light palette (QCF V4 COLRv1 default — quran.com light theme). */
  colors: TajweedPalette;
  /** Dark palette (QCF V4 COLRv2 base-palette 1 — quran.com dark theme). */
  darkColors: TajweedPalette;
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
    darkColors: {
      ghunnah: '#7BD389',
      ikhfa: '#7BD389',
      idghamGhunnah: '#7BD389',
      idghamNoGhunnah: '#CFCFCF',
      iqlab: '#7BD389',
      qalqalah: '#5EE4F0',
      maddNormal: '#F472B6',
      maddPermissible: '#FB923C',
      maddObligatory: '#F87171',
      maddNecessary: '#FB7185',
      laamShamsiyah: '#CFCFCF',
      silent: '#CFCFCF',
      hamzaWasl: '#CFCFCF',
      tafkhim: '#93A8FF',
    },
  },
];

export const getThemeById = (id: string): TajweedTheme => {
  return tajweedThemes[0];
};
