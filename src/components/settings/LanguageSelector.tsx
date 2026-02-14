import React, { useState, useMemo } from 'react';
import { Check, Globe, BookOpen, Search, Star, ChevronDown, ChevronUp, Loader2, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEditions, FawazEdition } from '@/hooks/useEditions';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface LanguageSelectorProps {
  selectedEdition: FawazEdition | undefined;
  onSelectEdition: (edition: FawazEdition) => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedEdition,
  onSelectEdition,
}) => {
  const {
    editions,
    loading,
    error,
    favorites,
    toggleFavorite,
    isFavorite,
    getLanguages,
    getFavoriteEditions,
  } = useEditions();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLanguage, setExpandedLanguage] = useState<string | null>(null);

  const languages = useMemo(() => getLanguages(), [getLanguages]);
  const favoriteEditions = useMemo(() => getFavoriteEditions(), [getFavoriteEditions]);

  // Filter languages and editions based on search
  const filteredData = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    
    if (!query) {
      return { languages, matchingEditions: [] as FawazEdition[] };
    }

    // Search through all editions
    const matchingEditions = editions.filter(e => 
      e.language.toLowerCase().includes(query) ||
      e.author.toLowerCase().includes(query) ||
      e.name.toLowerCase().includes(query) ||
      e.id.toLowerCase().includes(query)
    );

    // Get unique languages from matching editions
    const matchingLangCodes = new Set(matchingEditions.map(e => e.languageCode));
    const filteredLanguages = languages.filter(l => 
      l.name.toLowerCase().includes(query) ||
      matchingLangCodes.has(l.code)
    );

    return { languages: filteredLanguages, matchingEditions };
  }, [searchQuery, languages, editions]);

  const handleLanguageClick = (langCode: string) => {
    setExpandedLanguage(expandedLanguage === langCode ? null : langCode);
  };

  const getEditionsForLanguage = (langCode: string): FawazEdition[] => {
    return editions.filter(e => e.languageCode === langCode);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Loading translations...</span>
      </div>
    );
  }

  if (error && editions.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Failed to load translations.</p>
        <p className="text-sm mt-2">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search Bar */}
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

      <ScrollArea className="h-[60vh] pr-2">
        <div className="space-y-4">
          {/* Favorite Editions - Collapsible */}
          {favoriteEditions.length > 0 && !searchQuery && (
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

          {/* Search Results - Direct Edition Matches */}
          {searchQuery && filteredData.matchingEditions.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Matching Translations ({filteredData.matchingEditions.length})
              </h3>
              <div className="space-y-1">
                {filteredData.matchingEditions.slice(0, 20).map((edition) => (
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
                {filteredData.matchingEditions.length > 20 && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    Showing first 20 results. Refine your search for more.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Languages List */}
          {!searchQuery && (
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
                    onToggle={() => handleLanguageClick(language.code)}
                    selectedEdition={selectedEdition}
                    onSelectEdition={onSelectEdition}
                    isFavorite={isFavorite}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {searchQuery && filteredData.matchingEditions.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No translations found for "{searchQuery}"</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

interface EditionButtonProps {
  edition: FawazEdition;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
  showLanguage?: boolean;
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
    <button
      onClick={onSelect}
      className="flex-1 text-left"
    >
      <p className="font-medium text-sm">{edition.author}</p>
      <p className="text-xs text-muted-foreground">
        {showLanguage ? edition.language : edition.id}
      </p>
    </button>
    <div className="flex items-center gap-2">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite();
        }}
        className="p-1.5 rounded-full hover:bg-muted transition-colors"
        aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Star
          className={cn(
            "w-4 h-4 transition-colors",
            isFavorite
              ? "fill-yellow-400 text-yellow-400"
              : "text-muted-foreground"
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
          {hasSelectedEdition && (
            <Check className="w-3.5 h-3.5 text-primary" />
          )}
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
