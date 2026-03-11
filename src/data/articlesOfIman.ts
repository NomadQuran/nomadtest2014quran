export interface ArticleOfIman {
  id: number;
  arabic: string;
  transliteration: string;
  name: string;
  description: string;
  details: string;
}

export const articlesOfIman: ArticleOfIman[] = [
  {
    id: 1,
    arabic: 'الإِيمَانُ بِاللَّه',
    transliteration: 'Al-Iman Billah',
    name: 'Belief in Allah',
    description: 'Believing in the Oneness of Allah (Tawheed) — His existence, lordship, names, attributes, and sole right to worship.',
    details: 'This is the cornerstone of Iman. It includes Tawheed ar-Rububiyyah (Lordship), Tawheed al-Uluhiyyah (Worship), and Tawheed al-Asma was-Sifat (Names and Attributes). Allah is the Creator, Sustainer, and sole Deity worthy of worship.',
  },
  {
    id: 2,
    arabic: 'الإِيمَانُ بِالمَلَائِكَة',
    transliteration: 'Al-Iman bil-Mala\'ika',
    name: 'Belief in Angels',
    description: 'Believing in the Angels as creations of Allah made from light, who carry out His commands.',
    details: 'Angels are created from light and obey Allah without question. Key angels include Jibreel (revelation), Mikael (sustenance), Israfeel (the trumpet), and Azrael (the angel of death). They record deeds, protect, and carry out divine duties.',
  },
  {
    id: 3,
    arabic: 'الإِيمَانُ بِالكُتُب',
    transliteration: 'Al-Iman bil-Kutub',
    name: 'Belief in the Books',
    description: 'Believing in the divinely revealed scriptures, including the Quran as the final and preserved revelation.',
    details: 'Muslims believe in all revealed scriptures: the Suhuf (scrolls of Ibrahim), Tawrat (Torah of Musa), Zabur (Psalms of Dawud), Injeel (Gospel of Isa), and the Quran (revealed to Muhammad ﷺ). The Quran is the final revelation and is preserved in its original form.',
  },
  {
    id: 4,
    arabic: 'الإِيمَانُ بِالرُّسُل',
    transliteration: 'Al-Iman bir-Rusul',
    name: 'Belief in the Messengers',
    description: 'Believing in all the Prophets and Messengers sent by Allah, from Adam to Muhammad ﷺ.',
    details: 'Muslims believe in all Prophets, including Adam, Nuh (Noah), Ibrahim (Abraham), Musa (Moses), Isa (Jesus), and Muhammad ﷺ as the final Messenger. They were sent to guide humanity to the worship of Allah alone.',
  },
  {
    id: 5,
    arabic: 'الإِيمَانُ بِاليَوْمِ الآخِر',
    transliteration: 'Al-Iman bil-Yawm il-Akhir',
    name: 'Belief in the Last Day',
    description: 'Believing in the Day of Judgment, when all will be held accountable for their deeds.',
    details: 'This includes belief in the signs of the Hour, the resurrection, the gathering, the reckoning, the Scale (Mizan), the Bridge (Sirat), Paradise (Jannah), and Hellfire (Jahannam). Every soul will be judged based on its deeds.',
  },
  {
    id: 6,
    arabic: 'الإِيمَانُ بِالقَدَر',
    transliteration: 'Al-Iman bil-Qadr',
    name: 'Belief in Divine Decree',
    description: 'Believing that everything occurs by Allah\'s will and decree — both good and bad.',
    details: 'Qadr encompasses four levels: Allah\'s Knowledge (He knows everything), His Writing (it is recorded in al-Lawh al-Mahfuz), His Will (nothing happens except by His will), and His Creation (He is the Creator of all things and actions).',
  },
];
