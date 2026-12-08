import { useRef, useState, type DragEvent } from 'react';
import {
  FileText,
  FileUp,
  MessageSquarePlus,
  MessagesSquare,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/ErrorState';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { Button } from '@/components/ui/button';
import { api, ApiError, type ThreadMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { InputSourceMode } from '@/store/analysisStore';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt'];
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

function isAllowedFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  if (file.type && ALLOWED_MIME_TYPES.has(file.type)) return true;
  return false;
}

function renumberMessages(messages: ThreadMessage[]): ThreadMessage[] {
  return messages.map((msg, idx) => ({
    ...msg,
    id: `m${idx + 1}`,
  }));
}

interface InputSourcesPanelProps {
  inputMode: InputSourceMode;
  sourceText: string;
  threadMessages: ThreadMessage[];
  disabled?: boolean;
  onModeChange: (mode: InputSourceMode) => void;
  onSourceTextChange: (text: string) => void;
  onThreadMessagesChange: (messages: ThreadMessage[]) => void;
}

export function InputSourcesPanel({
  inputMode,
  sourceText,
  threadMessages,
  disabled = false,
  onModeChange,
  onSourceTextChange,
  onThreadMessagesChange,
}: InputSourcesPanelProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadError, setUploadError] = useState<ApiError | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [exportText, setExportText] = useState('');
  const [parsingThread, setParsingThread] = useState(false);
  const [threadError, setThreadError] = useState<ApiError | null>(null);

  const [speakerInput, setSpeakerInput] = useState('');
  const [messageInput, setMessageInput] = useState('');

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file || disabled || extracting) return;
    setUploadError(null);

    if (file.size > MAX_FILE_BYTES) {
      setUploadError(
        new ApiError({
          code: 'PAYLOAD_TOO_LARGE',
          status: 413,
          title: t('errors.defaultTitle'),
          detail: t('workspace.inputSources.fileTooLargeError'),
        }),
      );
      return;
    }

    if (!isAllowedFile(file)) {
      setUploadError(
        new ApiError({
          code: 'UNSUPPORTED_MEDIA_TYPE',
          status: 415,
          title: t('errors.defaultTitle'),
          detail: t('workspace.inputSources.unsupportedTypeError'),
        }),
      );
      return;
    }

    setExtracting(true);
    try {
      const res = await api.ingestFile(file);
      const extracted =
        res && typeof res === 'object' && typeof (res as Record<string, unknown>).text === 'string'
          ? String((res as Record<string, unknown>).text)
          : '';
      setUploadedFileName(file.name);
      onSourceTextChange(extracted);
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer?.files?.[0];
    void handleFileSelected(file);
  };

  const handleParseThread = async () => {
    if (!exportText.trim() || parsingThread || disabled) return;
    setParsingThread(true);
    setThreadError(null);
    try {
      const res = await api.threadParse({ export_text: exportText });
      const rawMessages =
        res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).messages)
          ? ((res as Record<string, unknown>).messages as Record<string, unknown>[])
          : [];
      const parsed: ThreadMessage[] = rawMessages
        .filter((m) => m && typeof m === 'object')
        .map((m, idx) => ({
          id: typeof m.id === 'string' && m.id.trim() ? m.id : `m${idx + 1}`,
          speaker: typeof m.speaker === 'string' && m.speaker.trim() ? m.speaker : 'User',
          text: typeof m.text === 'string' ? m.text : '',
        }));
      onThreadMessagesChange(parsed);
    } catch (err) {
      setThreadError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setParsingThread(false);
    }
  };

  const handleAddMessage = () => {
    if (!messageInput.trim() || disabled) return;
    const speaker = speakerInput.trim() || t('workspace.inputSources.speakerPlaceholder');
    const next = renumberMessages([
      ...threadMessages,
      {
        id: `m${threadMessages.length + 1}`,
        speaker,
        text: messageInput.trim(),
      },
    ]);
    onThreadMessagesChange(next);
    setMessageInput('');
  };

  const handleRemoveMessage = (id: string) => {
    if (disabled) return;
    onThreadMessagesChange(renumberMessages(threadMessages.filter((m) => m.id !== id)));
  };

  const uploadDetail = uploadError?.detail ?? '';
  const isScannedPdfError =
    Boolean(uploadError) &&
    (uploadDetail.includes('UNSUPPORTED_SCANNED_PDF') ||
      uploadDetail.toLowerCase().includes('scanned'));

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Source mode selector */}
      <div
        role="tablist"
        aria-label={t('workspace.inputSources.label')}
        className="inline-flex flex-wrap gap-1 rounded-md border border-border bg-subtle/60 p-1"
      >
        {(
          [
            { id: 'text', icon: FileText, labelKey: 'workspace.inputSources.modes.text' },
            { id: 'file', icon: FileUp, labelKey: 'workspace.inputSources.modes.file' },
            { id: 'thread', icon: MessagesSquare, labelKey: 'workspace.inputSources.modes.thread' },
          ] as const
        ).map((mode) => {
          const Icon = mode.icon;
          const active = inputMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => onModeChange(mode.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-caption font-medium transition-colors',
                active
                  ? 'bg-surface text-ink-primary shadow-soft'
                  : 'text-ink-secondary hover:text-ink-primary',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(mode.labelKey)}</span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Paste text */}
      {inputMode === 'text' ? (
        <>
          <label htmlFor="workspace-original-text" className="sr-only">
            {t('workspace.panes.originalTextTitle')}
          </label>
          <textarea
            id="workspace-original-text"
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value)}
            placeholder={t('workspace.panes.originalTextPlaceholder')}
            rows={10}
            className="min-h-[220px] w-full flex-1 resize-y rounded-md border border-border bg-canvas p-3.5 text-body text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring lg:min-h-[340px]"
          />
        </>
      ) : null}

      {/* Mode 2: File upload + editable extraction preview */}
      {inputMode === 'file' ? (
        <div className="flex flex-1 flex-col gap-3">
          <div
            data-testid="file-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-colors',
              isDragging
                ? 'border-accent bg-accent-soft/40'
                : 'border-border bg-subtle/40 hover:border-ink-muted',
            )}
          >
            <Upload className="h-5 w-5 text-ink-muted" aria-hidden="true" />
            <p className="text-body-sm font-medium text-ink-primary">
              {t('workspace.inputSources.dropzoneTitle')}
            </p>
            <p className="text-caption text-ink-muted">
              {t('workspace.inputSources.dropzoneHint')}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              aria-label={t('workspace.inputSources.browseFile')}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleFileSelected(file);
                e.target.value = '';
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || extracting}
              onClick={() => fileInputRef.current?.click()}
            >
              <span>
                {extracting
                  ? t('workspace.inputSources.extracting')
                  : t('workspace.inputSources.browseFile')}
              </span>
            </Button>
            {uploadedFileName ? (
              <span className="font-mono text-caption text-ink-secondary">{uploadedFileName}</span>
            ) : null}
          </div>

          {extracting ? <SkeletonBlock lines={3} /> : null}

          {uploadError ? (
            <div className="space-y-2">
              <ErrorState error={uploadError} />
              {isScannedPdfError ? (
                <p
                  role="alert"
                  className="rounded-md border border-status-unclear/30 bg-status-unclear/10 px-3 py-2 text-caption text-ink-primary"
                >
                  {t('workspace.inputSources.scannedPdfHint')}
                </p>
              ) : null}
            </div>
          ) : null}

          {sourceText ? (
            <div className="flex flex-1 flex-col gap-1.5">
              <label
                htmlFor="workspace-extracted-preview"
                className="text-caption font-medium text-ink-secondary"
              >
                {t('workspace.inputSources.extractedPreviewLabel')}
              </label>
              <textarea
                id="workspace-extracted-preview"
                value={sourceText}
                onChange={(e) => onSourceTextChange(e.target.value)}
                rows={8}
                className="min-h-[180px] w-full flex-1 resize-y rounded-md border border-border bg-canvas p-3 text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Mode 3: Thread mode */}
      {inputMode === 'thread' ? (
        <div className="flex flex-1 flex-col gap-3">
          {/* Paste WhatsApp/Slack export */}
          <div className="space-y-2 rounded-md border border-border bg-subtle/40 p-3">
            <label
              htmlFor="thread-export-input"
              className="block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.inputSources.threadExportLabel')}
            </label>
            <textarea
              id="thread-export-input"
              rows={3}
              value={exportText}
              disabled={disabled || parsingThread}
              onChange={(e) => setExportText(e.target.value)}
              placeholder={t('workspace.inputSources.threadExportPlaceholder')}
              className="w-full resize-y rounded-sm border border-border bg-canvas p-2.5 text-body-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!exportText.trim() || parsingThread || disabled}
              onClick={() => void handleParseThread()}
            >
              <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {parsingThread
                  ? t('workspace.inputSources.parsingThread')
                  : t('workspace.inputSources.parseThread')}
              </span>
            </Button>
          </div>

          {threadError ? <ErrorState error={threadError} /> : null}

          {/* Add individual speaker + message */}
          <div className="space-y-2 rounded-md border border-border bg-subtle/40 p-3">
            <p className="flex items-center gap-1.5 text-caption font-medium text-ink-secondary">
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('workspace.inputSources.addMessageTitle')}</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label htmlFor="thread-speaker-input" className="sr-only">
                  {t('workspace.inputSources.speakerLabel')}
                </label>
                <input
                  id="thread-speaker-input"
                  type="text"
                  value={speakerInput}
                  disabled={disabled}
                  onChange={(e) => setSpeakerInput(e.target.value)}
                  placeholder={t('workspace.inputSources.speakerPlaceholder')}
                  className="w-full rounded-sm border border-border bg-canvas px-2.5 py-1.5 text-body-sm text-ink-primary"
                />
              </div>
              <div className="sm:col-span-6">
                <label htmlFor="thread-message-input" className="sr-only">
                  {t('workspace.inputSources.messageTextLabel')}
                </label>
                <input
                  id="thread-message-input"
                  type="text"
                  value={messageInput}
                  disabled={disabled}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={t('workspace.inputSources.messageTextPlaceholder')}
                  className="w-full rounded-sm border border-border bg-canvas px-2.5 py-1.5 text-body-sm text-ink-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!messageInput.trim() || disabled}
                  onClick={handleAddMessage}
                  className="w-full"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('workspace.inputSources.addMessageButton')}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Messages m1..mN */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-caption text-ink-muted">
              <span>
                {t('workspace.inputSources.messagesCount', { count: threadMessages.length })}
              </span>
            </div>
            {threadMessages.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-3 text-center text-caption text-ink-muted">
                {t('workspace.inputSources.noMessagesYet')}
              </p>
            ) : (
              <ul className="space-y-2">
                {threadMessages.map((msg) => (
                  <li
                    key={msg.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-border bg-canvas p-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-sm bg-subtle px-1.5 py-0.5 font-mono text-caption font-semibold text-ink-primary">
                          {msg.id}
                        </span>
                        <span className="text-caption font-semibold text-ink-secondary">
                          {msg.speaker}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-body-sm text-ink-primary">{msg.text}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled}
                      aria-label={`${t('workspace.inputSources.removeMessage')} ${msg.id}`}
                      onClick={() => handleRemoveMessage(msg.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
