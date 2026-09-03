import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, ExternalLink, FileText, Globe, Headphones, Library } from "lucide-react";
import { cn } from "@/lib/utils";
import { NOORANI_RESOURCES, RESOURCE_KIND_LABEL, type NooraniResource } from "@/data/nooraniResources";

const KIND_ICON: Record<NooraniResource["kind"], typeof FileText> = {
  pdf: FileText,
  audio: Headphones,
  web: Globe,
};

/**
 * Free Noorani Qa'idah reference library — public-domain book scans and
 * online readers the learner can open or download alongside the lessons.
 */
export function ResourceLibrary() {
  const [open, setOpen] = useState(false);

  return (
    <Card className="bg-card/50 backdrop-blur-md border-border/40 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between p-4 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10">
            <Library className="w-4 h-4 text-primary" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Free Qa&apos;idah Library</h3>
            <p className="text-[11px] text-muted-foreground">
              The complete Qa&apos;idah book, included in the app
            </p>
          </div>
        </div>

        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      <div
        className={cn(
          "overflow-hidden transition-all duration-300",
          open ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="px-4 pb-4 space-y-3">
          {NOORANI_RESOURCES.map((res) => {
            const Icon = KIND_ICON[res.kind];
            return (
              <div
                key={res.id}
                className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                        <Icon className="w-3 h-3 mr-1" />
                        {RESOURCE_KIND_LABEL[res.kind]}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">{res.language}</span>
                    </div>
                    <h4 className="text-sm font-medium text-foreground leading-snug">{res.title}</h4>
                    {res.titleAr && (
                      <p className="text-xs text-muted-foreground font-arabic leading-loose" dir="rtl">
                        {res.titleAr}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">{res.publisher}</p>
                    {res.quality && (
                      <p className="text-[10px] text-primary/80 mt-0.5">{res.quality}</p>
                    )}
                  </div>
                </div>

                <p className="text-xs text-foreground/80 leading-relaxed">{res.description}</p>


                <div className="flex flex-wrap gap-2 pt-1">
                  <Button asChild size="sm" variant="secondary" className="h-8 text-xs">
                    <a href={res.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-3 h-3 mr-1.5" />
                      Open
                    </a>
                  </Button>
                  {res.downloadUrl && (
                    <Button asChild size="sm" variant="ghost" className="h-8 text-xs">
                      <a
                        href={res.downloadUrl}
                        download={`${res.id}.pdf`}
                      >
                        <FileText className="w-3 h-3 mr-1.5" />
                        Download PDF
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          <p className="text-[10px] text-muted-foreground leading-relaxed pt-1">
            The book is freely distributed by its publisher and served from the app. Once you open it
            the first time it is cached on your device, so it keeps working offline.
          </p>
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            Lesson audio is streamed from the Internet Archive and credited to its uploader. The
            archive item states no licence, so it is used here for study only — no recording in this
            course is the app&apos;s own work.
          </p>


        </div>
      </div>
    </Card>
  );
}
