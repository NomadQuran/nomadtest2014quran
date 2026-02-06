import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  Droplets, 
  RefreshCw,
  Star,
  Info,
  CheckCircle2,
  X
} from "lucide-react";
import { wuduSteps, wuduNullifiers } from "@/data/wuduSteps";

interface WuduCourseProps {
  onBack: () => void;
  onComplete?: (xp: number) => void;
}

const WuduCourse = ({ onBack, onComplete }: WuduCourseProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [showNullifiers, setShowNullifiers] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  const step = wuduSteps[currentStep];
  const progress = (completedSteps.length / wuduSteps.length) * 100;

  // Scroll to top on mount and when step/mode changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [currentStep, quizMode, quizStep]);

  const markCompleted = () => {
    if (!completedSteps.includes(step.id)) {
      setCompletedSteps([...completedSteps, step.id]);
    }
    if (currentStep < wuduSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const generateQuizOptions = (correctStep: typeof step) => {
    const otherSteps = wuduSteps.filter(s => s.id !== correctStep.id);
    const shuffled = otherSteps.sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [...shuffled, correctStep].sort(() => Math.random() - 0.5);
    return options;
  };

  const [quizOptions, setQuizOptions] = useState(() => generateQuizOptions(wuduSteps[0]));

  const startQuiz = () => {
    setQuizMode(true);
    setQuizStep(0);
    setQuizScore(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setQuizOptions(generateQuizOptions(wuduSteps[0]));
  };

  const handleQuizAnswer = (index: number) => {
    setSelectedAnswer(index);
    setShowResult(true);
    if (quizOptions[index].id === wuduSteps[quizStep].id) {
      setQuizScore(quizScore + 1);
    }
  };

  const nextQuizQuestion = () => {
    if (quizStep < wuduSteps.length - 1) {
      const nextStep = quizStep + 1;
      setQuizStep(nextStep);
      setQuizOptions(generateQuizOptions(wuduSteps[nextStep]));
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      const earnedXP = quizScore * 15;
      onComplete?.(earnedXP);
      setQuizMode(false);
    }
  };

  // Nullifiers View
  if (showNullifiers) {
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col">
        <div className="p-4 border-b flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setShowNullifiers(false)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h2 className="font-semibold">Nullifiers of Wudu</h2>
            <p className="text-sm text-muted-foreground">Things that break your wudu</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-none p-4 pb-24">
          <Card className="border-destructive/20 bg-destructive/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <Info className="w-5 h-5" />
                Things That Nullify Wudu
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {wuduNullifiers.map((nullifier, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-destructive font-bold">{index + 1}.</span>
                    <span className="text-foreground/80">{nullifier}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Quiz View
  if (quizMode) {
    const currentQuizStep = wuduSteps[quizStep];
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col overflow-hidden">
        <div className="p-4 border-b flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setQuizMode(false)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <Progress value={((quizStep + 1) / wuduSteps.length) * 100} />
          </div>
          <Badge variant="secondary">
            {quizStep + 1}/{wuduSteps.length}
          </Badge>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <div className="px-4 py-6 pb-32 flex flex-col items-center gap-6">
            <div className="text-center w-full max-w-md">
              <p className="text-muted-foreground mb-4">What is step #{quizStep + 1} of Wudu?</p>
              <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                Hint: {currentQuizStep.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 w-full max-w-md">
              {quizOptions.map((option, index) => (
                <Button
                  key={option.id}
                  variant={
                    showResult
                      ? option.id === currentQuizStep.id
                        ? "default"
                        : selectedAnswer === index
                        ? "destructive"
                        : "outline"
                      : "outline"
                  }
                  className="h-auto py-3 flex items-center justify-start text-left gap-2"
                  onClick={() => !showResult && handleQuizAnswer(index)}
                  disabled={showResult}
                >
                  <span className="text-right font-arabic text-lg">
                    {option.nameArabic}
                  </span>
                  <span className="mx-2">-</span>
                  <span className="flex-1">{option.name}</span>
                  {showResult && option.id === currentQuizStep.id && (
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                  )}
                </Button>
              ))}
            </div>

            <div className="text-center text-muted-foreground">
              Score: {quizScore} / {quizStep + (showResult ? 1 : 0)}
            </div>
          </div>
        </div>

        {showResult && (
          <div className="shrink-0 border-t border-border bg-background p-4">
            <div className="max-w-md mx-auto">
              <Button onClick={nextQuizQuestion} className="w-full">
                {quizStep < wuduSteps.length - 1 ? "Next Question" : `Finish (${quizScore * 15} XP)`}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Main Learn View
  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      <div className="p-4 border-b flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h2 className="font-semibold">Wudu (Ablution)</h2>
          <p className="text-sm text-muted-foreground">Step {step.id} of {wuduSteps.length}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowNullifiers(true)}>
            <Info className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={startQuiz}>
            <Star className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Progress */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Progress</span>
          <span className="text-sm text-muted-foreground">
            {completedSteps.length}/{wuduSteps.length} completed
          </span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scrollbar-none">
        <div className="p-4 pb-8 max-w-lg mx-auto space-y-4">
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-primary/20 to-primary/10 pb-6">
              <div className="flex items-center justify-between">
                <Badge variant={step.sunnah ? "secondary" : "default"}>
                  {step.sunnah ? "Sunnah" : "Obligatory"}
                </Badge>
                <Badge variant="outline" className="flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" />
                  ×{step.repetitions}
                </Badge>
              </div>
              <div className="text-center mt-4">
                <p className="text-4xl font-arabic mb-2">{step.nameArabic}</p>
                <CardTitle className="text-xl">{step.name}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                <Droplets className="w-5 h-5 text-primary mt-0.5" />
                <p className="text-foreground/90">{step.description}</p>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">Details:</h4>
                <ul className="space-y-2">
                  {step.details.map((detail, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                      <span className={detail.includes("أ") ? "font-arabic text-lg" : ""}>
                        {detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {completedSteps.includes(step.id) && (
                <div className="flex items-center gap-2 text-primary bg-primary/10 p-2 rounded-lg">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">Step Completed</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step indicators */}
          <div className="flex justify-center gap-1 flex-wrap">
            {wuduSteps.map((s, index) => (
              <button
                key={s.id}
                onClick={() => setCurrentStep(index)}
                className={`w-8 h-8 rounded-full text-xs font-medium transition-all ${
                  currentStep === index
                    ? "bg-primary text-primary-foreground"
                    : completedSteps.includes(s.id)
                    ? "bg-primary/20 text-primary"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {s.id}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sticky Footer */}
      <div className="shrink-0 border-t border-border bg-background p-4">
        <div className="max-w-lg mx-auto flex gap-3">
          <Button
            variant="outline"
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            disabled={currentStep === 0}
            className="flex-1"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>
          <Button
            onClick={markCompleted}
            className="flex-1"
          >
            {completedSteps.includes(step.id) ? (
              currentStep < wuduSteps.length - 1 ? (
                <>Next <ArrowRight className="w-4 h-4 ml-2" /></>
              ) : (
                "Complete!"
              )
            ) : (
              <>Mark Complete <Check className="w-4 h-4 ml-2" /></>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default WuduCourse;