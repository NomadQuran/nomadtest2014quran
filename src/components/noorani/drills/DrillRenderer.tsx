import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { HarakatMatrixDrill } from "./HarakatMatrixDrill";
import { JoiningFormsDrill } from "./JoiningFormsDrill";
import { LetterRecognitionDrill } from "./LetterRecognitionDrill";
import { MaddDurationDrill } from "./MaddDurationDrill";
import { MakhrajMapDrill } from "./MakhrajMapDrill";
import { MarkSoundDrill } from "./MarkSoundDrill";
import { MistakeSpottingDrill } from "./MistakeSpottingDrill";
import { TajweedColorDrill } from "./TajweedColorDrill";
import { WaqfDrill } from "./WaqfDrill";

interface DrillRendererProps {
  drill: NooraniDrill;
  lessonId: number;
  onComplete?: ((score: number) => void) | undefined;
}

export const DRILL_LABEL: Record<NooraniDrill["kind"], string> = {
  "letter-recognition": "Letter recognition",
  "harakat-matrix": "Harakat matrix",
  "joining-forms": "Joining forms",
  "mark-sound": "Mark & sound",
  "madd-duration": "Madd timing",
  "makhraj-map": "Makhraj practice",
  "mistake-spotting": "Spot the mistake",
  "tajweed-color": "Tajweed colours",
  waqf: "Waqf — stopping",
};

export function DrillRenderer({ drill, lessonId, onComplete }: DrillRendererProps) {
  switch (drill.kind) {
    case "letter-recognition":
      return <LetterRecognitionDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "harakat-matrix":
      return <HarakatMatrixDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "joining-forms":
      return <JoiningFormsDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "mark-sound":
      return <MarkSoundDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "madd-duration":
      return <MaddDurationDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "makhraj-map":
      return <MakhrajMapDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "mistake-spotting":
      return <MistakeSpottingDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "tajweed-color":
      return <TajweedColorDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    case "waqf":
      return <WaqfDrill drill={drill} lessonId={lessonId} onComplete={onComplete} />;
    default:
      return null;
  }
}
