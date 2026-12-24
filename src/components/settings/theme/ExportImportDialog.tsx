import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Upload, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

interface ExportImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Object snapshot to export. */
  data: unknown;
  /** Validates a parsed JSON value; return null if invalid, or normalized data to apply. */
  validate: (parsed: unknown) => unknown | null;
  /** Called with the normalized snapshot when the user imports successfully. */
  onImport: (snapshot: unknown) => void;
  /** Suggested filename for the .json download (no extension). */
  filename?: string | undefined;
  /** Title shown in the dialog header. */
  title?: string | undefined;
  /** Subtitle / description shown below the title. */
  description?: string | undefined;
}

const ExportImportDialog: React.FC<ExportImportDialogProps> = ({
  open,
  onOpenChange,
  data,
  validate,
  onImport,
  filename = 'theme',
  title = 'Export / Import theme',
  description = 'Copy the snippet below to share, or paste a snippet to apply someone else\u2019s theme.',
}) => {
  const exportText = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return '';
    }
  }, [data]);

  const [importText, setImportText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setImportText('');
      setError(null);
    }
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy. Select the text and copy manually.');
    }
  };

  const handleDownload = () => {
    try {
      const blob = new Blob([exportText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Download failed');
    }
  };

  const handleImport = () => {
    setError(null);
    const trimmed = importText.trim();
    if (!trimmed) {
      setError('Paste a theme snippet first.');
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      setError('That doesn\u2019t look like valid JSON.');
      return;
    }
    const normalized = validate(parsed);
    if (!normalized) {
      setError('Snippet is missing the expected theme fields.');
      return;
    }
    onImport(normalized);
    toast.success('Theme applied');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="export" className="w-full">
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="export">Export</TabsTrigger>
            <TabsTrigger value="import">Import</TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="space-y-3 mt-3">
            <Textarea
              readOnly
              value={exportText}
              onFocus={(e) => e.currentTarget.select()}
              className="h-48 font-mono text-[11px] leading-relaxed resize-none"
            />
            <div className="flex gap-2">
              <Button onClick={handleCopy} className="flex-1" size="sm">
                <Copy className="w-4 h-4 mr-1.5" />
                Copy
              </Button>
              <Button onClick={handleDownload} variant="outline" className="flex-1" size="sm">
                <Download className="w-4 h-4 mr-1.5" />
                Download .json
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="import" className="space-y-3 mt-3">
            <Textarea
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste a theme JSON snippet here..."
              className="h-48 font-mono text-[11px] leading-relaxed resize-none"
            />
            {error && (
              <p className="text-[11px] text-destructive flex items-start gap-1.5">
                <X className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </p>
            )}
            <Button onClick={handleImport} className="w-full" size="sm">
              <Upload className="w-4 h-4 mr-1.5" />
              Apply theme
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default ExportImportDialog;
