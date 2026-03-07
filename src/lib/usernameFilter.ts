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
];

export const isUsernameClean = (username: string): boolean => {
  const lower = username.toLowerCase();
  return !BLOCKED_WORDS.some(word => lower.includes(word));
};
