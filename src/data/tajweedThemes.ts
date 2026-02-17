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
];

export const getThemeById = (id: string): TajweedTheme => {
  return tajweedThemes[0];
};
