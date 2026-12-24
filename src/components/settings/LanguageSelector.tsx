import React, { useState, useMemo, useEffect } from 'react';
import { Check, Globe, BookOpen, Search, Star, ChevronDown, ChevronUp, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEditions, FawazEdition } from '@/hooks/useEditions';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface LanguageSelectorProps {
  selectedEdition: FawazEdition | undefined;
  onSelectEdition: (edition: FawazEdition) => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedEdition,
  onSelectEdition,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        className="w-full justify-between h-auto py-3 px-4"
        onClick={() => setOpen(true)}
      >
        <span className="flex items-center gap-2">
          <BookOpen className="w-4 h-4" />
          <span className="text-sm">
            {selectedEdition ? `Change translation` : 'Choose translation'}
          </span>
        </span>
        <ChevronDown className="w-4 h-4 opacity-60" />
      </Button>

      <LanguagePickerDialog
        open={open}
        onOpenChange={setOpen}
        selectedEdition={selectedEdition}
        onSelectEdition={(e) => {
          onSelectEdition(e);
          setOpen(false);
        }}
      />
    </>
  );
};

interface LanguagePickerDialogProps extends LanguageSelectorProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const LanguagePickerDialog: React.FC<LanguagePickerDialogProps> = ({
  open,
  onOpenChange,
  selectedEdition,
  onSelectEdition,
}) => {
  const {
    editions,
    loading,
    error,
    toggleFavorite,
    isFavorite,
    getLanguages,
    getFavoriteEditions,
  } = useEditions();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLanguage, setExpandedLanguage] = useState<string | null>(null);

  const languages = useMemo(() => getLanguages(), [getLanguages]);
  const favoriteEditions = useMemo(() => getFavoriteEditions(), [getFavoriteEditions]);

  // Hide bottom nav while picker is open
  useEffect(() => {
    if (!open) return;
    document.body.dataset["hideBottomNav"] = '1';
    return () => { delete document.body.dataset["hideBottomNav"]; };
  }, [open]);

  const filteredData = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return { languages, matchingEditions: [] as FawazEdition[] };
    const matchingEditions = editions.filter(e =>
      e.language.toLowerCase().includes(query) ||
      e.author.toLowerCase().includes(query) ||
      e.name.toLowerCase().includes(query) ||
      e.id.toLowerCase().includes(query)
    );
    const matchingLangCodes = new Set(matchingEditions.map(e => e.languageCode));
    const filteredLanguages = languages.filter(l =>
      l.name.toLowerCase().includes(query) || matchingLangCodes.has(l.code)
    );
    return { languages: filteredLanguages, matchingEditions };
  }, [searchQuery, languages, editions]);

  const getEditionsForLanguage = (langCode: string): FawazEdition[] =>
    editions.filter(e => e.languageCode === langCode);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-none w-screen h-[100dvh] sm:rounded-none border-0 p-0 bg-app translate-x-[-50%] translate-y-[-50%] flex flex-col gap-0 overflow-hidden">
        <DialogTitle className="sr-only">Choose translation</DialogTitle>

        {/* Header */}
        <div className="sticky top-0 z-10 bg-app/80 backdrop-blur-xl border-b border-border/40 px-4 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Translation</h2>
            <button
              onClick={() => onOpenChange(false)}
              className="p-2 -m-2 rounded-full hover:bg-muted/50 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search languages or translators..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto scrollbar-none px-4 py-4 space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="ml-2 text-muted-foreground">Loading translations...</span>
            </div>
          )}

          {error && editions.length === 0 && !loading && (
            <div className="text-center py-8 text-muted-foreground">
              <p>Failed to load translations.</p>
              <p className="text-sm mt-2">{error}</p>
            </div>
          )}

          {!loading && favoriteEditions.length > 0 && !searchQuery && (
            <Collapsible>
              <CollapsibleTrigger className="w-full flex items-center justify-between p-2.5 rounded-xl border border-border bg-card hover:bg-muted/50 transition-colors">
                <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  Favorites ({favoriteEditions.length})
                </span>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-1 space-y-1">
                {favoriteEditions.map((edition) => (
                  <EditionButton
                    key={edition.id}
                    edition={edition}
                    isSelected={selectedEdition?.id === edition.id}
                    isFavorite={true}
                    onSelect={() => onSelectEdition(edition)}
                    onToggleFavorite={() => toggleFavorite(edition.id)}
                  />
                ))}
              </CollapsibleContent>
            </Collapsible>
          )}

          {searchQuery && filteredData.matchingEditions.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Matching Translations ({filteredData.matchingEditions.length})
              </h3>
              <div className="space-y-1">
                {filteredData.matchingEditions.slice(0, 30).map((edition) => (
                  <EditionButton
                    key={edition.id}
                    edition={edition}
                    isSelected={selectedEdition?.id === edition.id}
                    isFavorite={isFavorite(edition.id)}
                    onSelect={() => onSelectEdition(edition)}
                    onToggleFavorite={() => toggleFavorite(edition.id)}
                    showLanguage
                  />
                ))}
                {filteredData.matchingEditions.length > 30 && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    Showing first 30 results. Refine your search for more.
                  </p>
                )}
              </div>
            </div>
          )}

          {!searchQuery && !loading && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Globe className="w-4 h-4" />
                All Languages ({languages.length})
              </h3>
              <div className="space-y-1">
                {languages.map((language) => (
                  <LanguageSection
                    key={language.code}
                    language={language}
                    editions={getEditionsForLanguage(language.code)}
                    isExpanded={expandedLanguage === language.code}
                    onToggle={() => setExpandedLanguage(expandedLanguage === language.code ? null : language.code)}
                    selectedEdition={selectedEdition}
                    onSelectEdition={onSelectEdition}
                    isFavorite={isFavorite}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            </div>
          )}

          {searchQuery && filteredData.matchingEditions.length === 0 && !loading && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No translations found for "{searchQuery}"</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

interface EditionButtonProps {
  edition: FawazEdition;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
  showLanguage?: boolean | undefined;
}

const EditionButton: React.FC<EditionButtonProps> = ({
  edition,
  isSelected,
  isFavorite,
  onSelect,
  onToggleFavorite,
  showLanguage,
}) => (
  <div
    className={cn(
      "flex items-center justify-between p-3 rounded-xl border transition-all duration-200",
      isSelected
        ? "bg-primary/10 border-primary"
        : "bg-card border-border hover:border-primary/50"
    )}
  >
    <button onClick={onSelect} className="flex-1 text-left">
      <p className="font-medium text-sm">{edition.author}</p>
      <p className="text-xs text-muted-foreground">
        {showLanguage ? edition.language : edition.id}
      </p>
    </button>
    <div className="flex items-center gap-2">
      <button
        onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
        className="p-1.5 rounded-full hover:bg-muted transition-colors"
        aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Star
          className={cn(
            "w-4 h-4 transition-colors",
            isFavorite ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"
          )}
        />
      </button>
      {isSelected && <Check className="w-4 h-4 text-primary" />}
    </div>
  </div>
);

interface LanguageSectionProps {
  language: { code: string; name: string; editionCount: number; direction: 'ltr' | 'rtl' };
  editions: FawazEdition[];
  isExpanded: boolean;
  onToggle: () => void;
  selectedEdition: FawazEdition | undefined;
  onSelectEdition: (edition: FawazEdition) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
}

const LanguageSection: React.FC<LanguageSectionProps> = ({
  language,
  editions,
  isExpanded,
  onToggle,
  selectedEdition,
  onSelectEdition,
  isFavorite,
  onToggleFavorite,
}) => {
  const hasSelectedEdition = editions.some(e => e.id === selectedEdition?.id);

  return (
    <div className="border rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className={cn(
          "w-full flex items-center justify-between p-3 transition-colors",
          hasSelectedEdition ? "bg-primary/5" : "hover:bg-muted/50"
        )}
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{language.name}</span>
          <span className="text-xs text-muted-foreground">
            ({editions.length} {editions.length === 1 ? 'translation' : 'translations'})
          </span>
          {hasSelectedEdition && <Check className="w-3.5 h-3.5 text-primary" />}
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {isExpanded && (
        <div className="p-2 pt-0 space-y-1 bg-muted/30">
          {editions.map((edition) => (
            <EditionButton
              key={edition.id}
              edition={edition}
              isSelected={selectedEdition?.id === edition.id}
              isFavorite={isFavorite(edition.id)}
              onSelect={() => onSelectEdition(edition)}
              onToggleFavorite={() => onToggleFavorite(edition.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
