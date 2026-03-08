// Blocklist for client-side username validation
const BLOCKED_WORDS = [
  'fuck','shit','ass','bitch','dick','cock','pussy','cunt','nigger','nigga',
  'faggot','fag','whore','slut','bastard','damn','hell','penis','vagina',
  'retard','rape','nazi','hitler','porn','sex','nude','naked','anus',
  'dildo','boob','tits','wank','cum','jizz','hentai','milf','thot',
  'onlyfans','xnxx','pornhub','xvideos','brazzers',
  'kaffir','kafir','haram_user','shaitan','iblis',
  'admin','moderator','system','support','official','staff',
  'prophet','mohamed','mohammad','mohammed','muhammad','muhammed','muhamad',
  'aisha','ayesha','aysha','aesha',
  'pbuh','pdf',
  'yearold','years','year','yrs','yr',
  'old','olde',
  'six','6ix','s1x',
  'nine','n1ne','9ine',
  'marry','married','marriage','marries','marrying',
  'consummate','consumate','consummated','consumated','consummation',
  'sex','sexx','s3x',
  'momo','m0m0','m0mo','mom0','moe','m0e',
  'pedo','p3do','ped0','p3d0','pedophile','pedofile','pedofil','pedophil',
  'phile','phil3','ph1le','ph1l3','f1le','fil3','f1l3','file',
  'pdffile','pdf file',
  'virgin','v1rgin','virg1n','v1rg1n','virgen','vergine',
  'slave','slav3','sl4ve','sl4v3',
  'captive','capt1ve','c4ptive','c4pt1ve',
];

export const isUsernameClean = (username: string): boolean => {
  const lower = username.toLowerCase();
  const stripped = lower.replace(/[^a-z]/g, ''); // letters only for bypass detection
  
  if (/[69]/.test(lower)) return false;
  
  return !BLOCKED_WORDS.some(word => lower.includes(word) || stripped.includes(word));
};
