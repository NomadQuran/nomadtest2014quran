/** A pointer from a Noorani curriculum audio key into real Qur'an recitation. */
export type NooraniAudioRef =
  | { type: "words"; surah: number; ayah: number; from: number; to: number }
  | { type: "ayah"; surah: number; ayah: number };
