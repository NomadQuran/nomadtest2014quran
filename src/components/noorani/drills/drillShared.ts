import { recordReviewAnswer } from "@/lib/nooraniReview";

export interface DrillProps<T> {
  drill: T;
  lessonId: number;
  /** Called with the earned points once the drill is finished. */
  onComplete?: ((score: number) => void) | undefined;
}

/** Records a drill answer into the weak-item review queue. */
export function reportAnswer(input: {
  kind: string;
  item: string;
  label: string;
  lessonId: number;
  correct: boolean;
}) {
  recordReviewAnswer({
    key: `${input.kind}:${input.item}`,
    label: input.label,
    lessonId: input.lessonId,
    correct: input.correct,
  });
}

export const shuffle = <T,>(items: T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};
