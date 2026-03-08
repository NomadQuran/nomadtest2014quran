import { Reciter } from '@/types/quran';

export const reciters: Reciter[] = [
  {
    id: 'mishary',
    name: 'Mishary Rashid Alafasy',
    style: 'Murattal',
    subfolder: 'ar.alafasy',
  },
  {
    id: 'ayub',
    name: 'Muhammad Ayub',
    style: 'Murattal',
    subfolder: 'ar.muhammadayyoub',
  },
  {
    id: 'sudais',
    name: 'Abdul Rahman Al-Sudais',
    style: 'Murattal',
    subfolder: 'ar.abdurrahmaansudais',
    bitrate: 64,
  },
  {
    id: 'minshawi',
    name: 'Mohamed Siddiq Al-Minshawi',
    style: 'Mujawwad',
    subfolder: 'ar.minshawimujawwad',
    bitrate: 64,
  },
  {
    id: 'husary',
    name: 'Mahmoud Khalil Al-Husary',
    style: 'Murattal',
    subfolder: 'ar.husary',
  },
  {
    id: 'abdulbasit',
    name: 'Abdul Basit Abdul Samad',
    style: 'Murattal',
    subfolder: 'ar.abdulsamad',
    bitrate: 64,
  },
  {
    id: 'maher',
    name: 'Maher Al Muaiqly',
    style: 'Murattal',
    subfolder: 'ar.mahermuaiqly',
  },
  {
    id: 'shatri',
    name: 'Abu Bakr Ash-Shatri',
    style: 'Murattal',
    subfolder: 'ar.shaatree',
  },
  {
    id: 'hanirifai',
    name: 'Hani Ar-Rifai',
    style: 'Murattal',
    subfolder: 'ar.hanirifai',
    bitrate: 64,
  },
  {
    id: 'ahmedajamy',
    name: 'Ahmed Al-Ajamy',
    style: 'Murattal',
    subfolder: 'ar.ahmedajamy',
  },
  {
    id: 'hudhaify',
    name: 'Ali Al-Hudhaify',
    style: 'Murattal',
    subfolder: 'ar.hudhaify',
  },
  {
    id: 'muhammadjibreel',
    name: 'Muhammad Jibreel',
    style: 'Murattal',
    subfolder: 'ar.muhammadjibreel',
  },
  {
    id: 'husarymujawwad',
    name: 'Mahmoud Khalil Al-Husary',
    style: 'Mujawwad',
    subfolder: 'ar.husarymujawwad',
  },
  {
    id: 'shuraym',
    name: 'Saud Ash-Shuraym',
    style: 'Murattal',
    subfolder: 'ar.saoodshuraym',
    bitrate: 64,
  },
  {
    id: 'abdulbasitmurattal',
    name: 'Abdul Basit Abdul Samad',
    style: 'Murattal',
    subfolder: 'ar.abdulbasitmurattal',
    bitrate: 64,
  },
  {
    id: 'abdullahbasfar',
    name: 'Abdullah Basfar',
    style: 'Murattal',
    subfolder: 'ar.abdullahbasfar',
    bitrate: 64,
  },
  {
    id: 'minshawi',
    name: 'Mohamed Siddiq Al-Minshawi',
    style: 'Murattal',
    subfolder: 'ar.minshawi',
  },
  {
    id: 'aymanswoaid',
    name: 'Ayman Sowaid',
    style: 'Murattal',
    subfolder: 'ar.aymanswoaid',
    bitrate: 64,
  },
];

// Calculate global ayah number from surah and ayah number
const ayahCountBySurah = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
  89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
  12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
  30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6
];

export const getGlobalAyahNumber = (surahNumber: number, ayahNumber: number): number => {
  let globalNumber = 0;
  for (let i = 0; i < surahNumber - 1; i++) {
    globalNumber += ayahCountBySurah[i];
  }
  return globalNumber + ayahNumber;
};

export const getAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  const reciter = reciters.find(r => r.id === reciterId);
  if (!reciter) return '';
  
  const globalAyahNumber = getGlobalAyahNumber(surahNumber, ayahNumber);
  const bitrate = reciter.bitrate || 128;
  
  return `https://cdn.islamic.network/quran/audio/${bitrate}/${reciter.subfolder}/${globalAyahNumber}.mp3`;
};
