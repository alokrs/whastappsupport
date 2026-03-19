import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Upload, Image, Video, FileText, Send, ChevronRight, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface TemplateComponent {
  type: string;
  format?: string;
  text?: string;
  buttons?: Array<{ type: string; text: string; url?: string }>;
}

interface Template {
  id: string;
  name: string;
  language: string;
  status: string;
  category: string;
  body: string;
  components: TemplateComponent[];
}

interface TemplateComposerProps {
  template: Template;
  onClose: () => void;
  onSend: (form: FormData) => Promise<void>;
}

function extractPlaceholders(text: string): number[] {
  const matches = text.match(/\{\{(\d+)\}\}/g) ?? [];
  const nums = matches.map(m => parseInt(m.replace(/\{\{|\}\}/g, "")));
  return [...new Set(nums)].sort((a, b) => a - b);
}

function fillText(text: string, values: Record<number, string>): string {
  return text.replace(/\{\{(\d+)\}\}/g, (_, n) => values[parseInt(n)] || `{{${n}}}`);
}

function MediaUploadBox({
  format, file, onChange
}: { format: string; file: File | null; onChange: (f: File | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const accept = format === "IMAGE" ? "image/*" : format === "VIDEO" ? "video/*" : "*/*";
  const Icon = format === "IMAGE" ? Image : format === "VIDEO" ? Video : FileText;
  const label = format === "IMAGE" ? "Image" : format === "VIDEO" ? "Video" : "Document";

  return (
    <div>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={e => onChange(e.target.files?.[0] ?? null)} />
      {file ? (
        <div className="flex items-center gap-3 bg-secondary rounded-xl px-4 py-3 border border-border">
          <Icon className="w-5 h-5 text-primary shrink-0" />
          <span className="text-sm text-foreground flex-1 truncate">{file.name}</span>
          <span className="text-xs text-muted-foreground shrink-0">({(file.size / 1024).toFixed(0)} KB)</span>
          <button onClick={() => onChange(null)} className="text-muted-foreground hover:text-destructive transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => ref.current?.click()}
          className="w-full flex flex-col items-center gap-2 py-6 border-2 border-dashed border-border rounded-xl hover:border-primary hover:bg-primary/5 transition-all text-muted-foreground hover:text-primary"
        >
          <Upload className="w-6 h-6" />
          <span className="text-sm font-medium">Upload {label}</span>
          <span className="text-xs opacity-70">Click to browse files</span>
        </button>
      )}
    </div>
  );
}

export function TemplateComposer({ template, onClose, onSend }: TemplateComposerProps) {
  const components = template.components ?? [];
  const header = components.find(c => c.type === "HEADER");
  const body = components.find(c => c.type === "BODY");
  const footer = components.find(c => c.type === "FOOTER");
  const buttons = components.find(c => c.type === "BUTTONS");

  const isMediaHeader = header && ["IMAGE", "VIDEO", "DOCUMENT"].includes(header.format ?? "");
  const isTextHeader = header?.format === "TEXT" && !!header.text;

  const headerPlaceholders = isTextHeader ? extractPlaceholders(header!.text!) : [];
  const bodyPlaceholders = body?.text ? extractPlaceholders(body.text) : [];
  const urlButtons = buttons?.buttons?.filter(b => b.type === "URL" && b.url?.includes("{{1}}")) ?? [];

  const [headerValues, setHeaderValues] = useState<Record<number, string>>({});
  const [bodyValues, setBodyValues] = useState<Record<number, string>>({});
  const [buttonValues, setButtonValues] = useState<Record<number, string>>({});
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsHeaderMedia = isMediaHeader && !mediaFile;
  const missingBodyFields = bodyPlaceholders.some(n => !bodyValues[n]?.trim());

  const canSend = !needsHeaderMedia && !missingBodyFields;

  const previewBody = body?.text ? fillText(body.text, bodyValues) : "";
  const previewHeader = isTextHeader ? fillText(header!.text!, headerValues) : "";

  const handleSend = async () => {
    if (!canSend || sending) return;
    setSending(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("templateName", template.name);
      form.append("languageCode", template.language);
      form.append("headerParams", JSON.stringify(headerPlaceholders.map(n => headerValues[n] ?? "")));
      form.append("bodyParams", JSON.stringify(bodyPlaceholders.map(n => bodyValues[n] ?? "")));
      form.append("buttonParams", JSON.stringify(urlButtons.map((_, i) => buttonValues[i] ?? "")));
      if (mediaFile) form.append("headerMedia", mediaFile);
      await onSend(form);
    } catch (e: any) {
      setError(e?.message ?? "Failed to send template");
    } finally {
      setSending(false);
    }
  };

  const hasAnyInput = headerPlaceholders.length > 0 || bodyPlaceholders.length > 0 || isMediaHeader || urlButtons.length > 0;

  const portalTarget = typeof document !== "undefined" ? document.body : null;
  if (!portalTarget) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full sm:max-w-lg bg-wa-header border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

        {/* Header bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <span className="text-primary text-lg">📋</span>
            </div>
            <div>
              <h2 className="font-semibold text-foreground text-[15px] leading-tight">{template.name}</h2>
              <p className="text-xs text-muted-foreground">{template.language.toUpperCase()} · {template.category}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {/* Preview pane */}
          <div className="px-5 py-4 bg-wa-chat-bg border-b border-border">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Preview</p>
            <div className="bg-wa-bubble-out rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] ml-auto shadow-md">
              {isMediaHeader && (
                <div className={cn(
                  "mb-2 rounded-xl overflow-hidden flex items-center justify-center h-24",
                  "bg-white/10 border border-white/20"
                )}>
                  {mediaFile ? (
                    mediaFile.type.startsWith("image/") ? (
                      <img src={URL.createObjectURL(mediaFile)} className="w-full h-full object-cover" alt="header" />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-white/70">
                        {mediaFile.type.startsWith("video/") ? <Video className="w-7 h-7" /> : <FileText className="w-7 h-7" />}
                        <span className="text-xs">{mediaFile.name}</span>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-white/40">
                      {header?.format === "IMAGE" ? <Image className="w-8 h-8" /> :
                       header?.format === "VIDEO" ? <Video className="w-8 h-8" /> :
                       <FileText className="w-8 h-8" />}
                      <span className="text-xs">Upload {header?.format?.toLowerCase()}</span>
                    </div>
                  )}
                </div>
              )}
              {isTextHeader && previewHeader && (
                <p className="font-bold text-white text-sm mb-1">{previewHeader}</p>
              )}
              {previewBody && (
                <p className="text-white text-[14px] leading-relaxed whitespace-pre-wrap">{previewBody}</p>
              )}
              {!previewBody && body?.text && (
                <p className="text-white/50 text-[14px] italic">Fill in the fields below…</p>
              )}
              {footer?.text && (
                <p className="text-white/50 text-xs mt-2 pt-2 border-t border-white/10">{footer.text}</p>
              )}
              {buttons?.buttons && buttons.buttons.length > 0 && (
                <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1">
                  {buttons.buttons.map((btn, i) => (
                    <div key={i} className="flex items-center gap-1 text-[#53bdeb] text-sm font-medium">
                      <ChevronRight className="w-4 h-4" /> {btn.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Input sections */}
          {hasAnyInput && (
            <div className="px-5 py-4 flex flex-col gap-5">
              {/* Header media */}
              {isMediaHeader && (
                <Section title={`Header ${header?.format?.charAt(0) + (header?.format?.slice(1).toLowerCase() ?? "")}`} required>
                  <MediaUploadBox format={header!.format!} file={mediaFile} onChange={setMediaFile} />
                </Section>
              )}

              {/* Header text placeholders */}
              {headerPlaceholders.length > 0 && (
                <Section title="Header Text" required>
                  {headerPlaceholders.map(n => (
                    <LabeledInput
                      key={n}
                      label={`Variable {{${n}}}`}
                      placeholder={`Enter value for {{${n}}} in header`}
                      value={headerValues[n] ?? ""}
                      onChange={v => setHeaderValues(prev => ({ ...prev, [n]: v }))}
                    />
                  ))}
                </Section>
              )}

              {/* Body placeholders */}
              {bodyPlaceholders.length > 0 && (
                <Section title="Message Body" required>
                  {body?.text && (
                    <p className="text-xs text-muted-foreground bg-secondary rounded-lg px-3 py-2 mb-3 leading-relaxed">
                      {body.text}
                    </p>
                  )}
                  {bodyPlaceholders.map(n => (
                    <LabeledInput
                      key={n}
                      label={`Variable {{${n}}}`}
                      placeholder={`Enter value for {{${n}}} in body`}
                      value={bodyValues[n] ?? ""}
                      onChange={v => setBodyValues(prev => ({ ...prev, [n]: v }))}
                    />
                  ))}
                </Section>
              )}

              {/* Button URL variables */}
              {urlButtons.length > 0 && (
                <Section title="Button Links">
                  {urlButtons.map((btn, i) => (
                    <LabeledInput
                      key={i}
                      label={`"${btn.text}" URL suffix`}
                      placeholder="e.g. order-12345"
                      value={buttonValues[i] ?? ""}
                      onChange={v => setButtonValues(prev => ({ ...prev, [i]: v }))}
                      hint={btn.url?.replace("{{1}}", buttonValues[i] || "…")}
                    />
                  ))}
                </Section>
              )}
            </div>
          )}

          {!hasAnyInput && (
            <div className="px-5 py-6 text-center text-sm text-muted-foreground">
              This template has no variable fields. It will be sent as-is.
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 mx-5 mb-2 px-3 py-2 bg-destructive/10 text-destructive text-sm rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-muted-foreground">
            {canSend ? "Ready to send" : "Fill in all required fields"}
          </p>
          <button
            onClick={handleSend}
            disabled={!canSend || sending}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all",
              canSend && !sending
                ? "bg-primary text-primary-foreground hover:bg-emerald-500 shadow-lg shadow-primary/25"
                : "bg-secondary text-muted-foreground cursor-not-allowed"
            )}
          >
            {sending
              ? <><div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> Sending…</>
              : <><Send className="w-4 h-4" /> Send Template</>
            }
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Section({ title, required, children }: { title: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        {required && <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">Required</span>}
      </div>
      {children}
    </div>
  );
}

function LabeledInput({ label, placeholder, value, onChange, hint }: {
  label: string; placeholder: string; value: string; onChange: (v: string) => void; hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-muted-foreground font-medium">{label}</label>
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="bg-secondary text-foreground text-sm px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground/60 transition-all"
      />
      {hint && (
        <p className="text-[11px] text-muted-foreground px-1">Preview: <span className="text-foreground">{hint}</span></p>
      )}
    </div>
  );
}
