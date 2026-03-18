import { useState, useRef, useEffect } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, MoreVertical, Search, Paperclip, Send, Mic, UserPlus,
  Image, FileText, Video, X, ChevronDown, LayoutTemplate
} from "lucide-react";
import {
  useGetConversation, useGetMessages, useSendMessage, getGetMessagesQueryKey,
  useGetAgents, useAssignCustomer, getGetConversationsQueryKey,
  useGetTemplates
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatMessageTime, getInitials, cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useMediaQuery } from "@/hooks/use-media-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function sendMedia(conversationId: number, file: File, caption: string, token: string) {
  const form = new FormData();
  form.append("conversationId", String(conversationId));
  form.append("caption", caption);
  form.append("file", file);
  const res = await fetch(`${BASE}/api/messages/send-media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) throw new Error("Media send failed");
  return res.json();
}

async function sendTemplate(conversationId: number, templateName: string, languageCode: string, token: string) {
  const res = await fetch(`${BASE}/api/messages/send-template`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, templateName, languageCode }),
  });
  if (!res.ok) throw new Error("Template send failed");
  return res.json();
}

function MediaIcon({ type }: { type: string | null }) {
  if (!type) return null;
  if (type === "image") return <Image className="w-4 h-4 inline mr-1 opacity-70" />;
  if (type === "video") return <Video className="w-4 h-4 inline mr-1 opacity-70" />;
  return <FileText className="w-4 h-4 inline mr-1 opacity-70" />;
}

export function ChatArea({ id }: { id: number }) {
  const { user } = useAuth();
  const token = localStorage.getItem("token") ?? "";
  const isMobile = useMediaQuery("(max-width: 768px)");
  const queryClient = useQueryClient();

  const { data: conversation } = useGetConversation(id);
  const { data: messages = [], isLoading: msgsLoading } = useGetMessages(id);
  const { data: templates = [] } = useGetTemplates();
  const sendMessage = useSendMessage();
  const assignCustomer = useAssignCustomer();
  const { data: agents = [] } = useGetAgents();

  const [text, setText] = useState("");
  const [showAssign, setShowAssign] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileCaption, setFileCaption] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // close dropdowns on outside click
  useEffect(() => {
    const handler = () => { setShowAssign(false); setShowAttach(false); setShowTemplates(false); };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;

    if (selectedFile) {
      setIsSending(true);
      try {
        await sendMedia(id, selectedFile, fileCaption, token);
        setSelectedFile(null);
        setFileCaption("");
        queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
      } catch (err) {
        console.error(err);
      } finally {
        setIsSending(false);
      }
      return;
    }

    if (!text.trim()) return;
    const currentText = text;
    setText("");
    setIsSending(true);
    try {
      await sendMessage.mutateAsync({ data: { conversationId: id, messageText: currentText } });
      queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(id) });
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    } finally {
      setIsSending(false);
    }
  };

  const handleAssign = async (agentId: number) => {
    if (!conversation) return;
    await assignCustomer.mutateAsync({ data: { customerId: conversation.customerId, agentId } });
    setShowAssign(false);
    queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: [`/api/conversations/${id}`] });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setSelectedFile(file); setShowAttach(false); }
  };

  const handleSendTemplate = async (tpl: { name: string; language: string }) => {
    if (isSending) return;
    setShowTemplates(false);
    setIsSending(true);
    try {
      await sendTemplate(id, tpl.name, tpl.language, token);
      queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(id) });
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  if (!conversation) return null;

  return (
    <div className="flex flex-col h-full bg-wa-chat-bg relative">
      {/* Background Pattern */}
      <div
        className="absolute inset-0 z-0 opacity-[0.04] pointer-events-none bg-repeat"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/chat-bg.png)`, backgroundSize: '400px' }}
      />

      {/* Header */}
      <div className="h-[72px] bg-wa-header border-b border-border px-4 flex items-center justify-between relative z-10 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          {isMobile && (
            <Link href="/" className="mr-1 p-2 hover:bg-white/10 rounded-full transition-colors -ml-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-6 h-6" />
            </Link>
          )}
          <div className="w-11 h-11 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-md bg-gradient-to-br from-teal-500 to-emerald-600">
            {getInitials(conversation.customerName)}
          </div>
          <div className="flex flex-col justify-center">
            <h2 className="font-semibold text-foreground text-[16px] leading-tight">
              {conversation.customerName}
            </h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {conversation.assignedAgentName ? `Assigned to ${conversation.assignedAgentName}` : "Unassigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          {user?.role === 'manager' && (
            <div className="relative" onClick={e => e.stopPropagation()}>
              <button
                onClick={() => setShowAssign(!showAssign)}
                className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-full text-sm font-medium transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                {conversation.assignedAgentId ? "Reassign" : "Assign"}
              </button>
              {showAssign && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-popover border border-border rounded-xl shadow-xl overflow-hidden py-1 z-50">
                  <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Select Agent</div>
                  {agents.map(agent => (
                    <button
                      key={agent.id}
                      onClick={() => handleAssign(agent.id)}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-secondary text-foreground transition-colors"
                    >
                      <span className={cn("inline-block w-2 h-2 rounded-full mr-2", agent.isOnline ? "bg-emerald-400" : "bg-muted-foreground")} />
                      {agent.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <button className="p-2.5 text-muted-foreground hover:bg-secondary rounded-full transition-colors">
            <Search className="w-5 h-5" />
          </button>
          <button className="p-2.5 text-muted-foreground hover:bg-secondary rounded-full transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col gap-3 relative z-10 scroll-smooth"
      >
        {msgsLoading && (
          <div className="flex justify-center mt-4">
            <div className="px-4 py-1.5 bg-secondary text-muted-foreground text-sm rounded-full shadow-sm">
              Loading messages...
            </div>
          </div>
        )}

        <div className="flex justify-center my-4">
          <div className="bg-wa-header/80 text-[#ffd279] px-4 py-2 rounded-xl text-[12.5px] text-center max-w-md shadow-sm border border-border/30 backdrop-blur-sm">
            🔒 Messages and calls are end-to-end encrypted.
          </div>
        </div>

        {messages.map((msg) => {
          const isMe = msg.senderType === 'agent';
          const hasMedia = !!msg.mediaType;
          return (
            <div key={msg.id} className={cn("flex flex-col w-full", isMe ? "items-end" : "items-start")}>
              {/* Sender name label */}
              {isMe && msg.senderName && (
                <span className="text-[11px] text-muted-foreground mb-1 px-1 font-medium">
                  {msg.senderName}
                </span>
              )}
              <div
                className={cn(
                  "px-4 py-2 max-w-[85%] sm:max-w-[70%] relative shadow-sm",
                  isMe
                    ? "bg-wa-bubble-out text-white rounded-2xl rounded-tr-sm"
                    : "bg-wa-bubble-in text-foreground rounded-2xl rounded-tl-sm"
                )}
              >
                {hasMedia && (
                  <div className={cn("flex items-center gap-1.5 mb-1 text-sm font-medium", isMe ? "text-white/80" : "text-foreground/70")}>
                    <MediaIcon type={msg.mediaType} />
                    <span className="capitalize">{msg.mediaType}</span>
                  </div>
                )}
                <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{msg.messageText}</p>
                <div className="flex items-center justify-end gap-1 mt-1 -mb-1">
                  <span className={cn("text-[11px] min-w-[40px] text-right inline-block translate-y-[2px]", isMe ? "text-white/60" : "text-foreground/50")}>
                    {formatMessageTime(msg.createdAt)}
                  </span>
                  {isMe && (
                    <svg viewBox="0 0 16 15" width="16" height="15" className="fill-[#53bdeb] translate-y-[2px]">
                      <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z" />
                    </svg>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* File preview bar */}
      {selectedFile && (
        <div className="bg-wa-header border-t border-border px-4 py-2 flex items-center gap-3 relative z-10">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {selectedFile.type.startsWith("image/") ? <Image className="w-5 h-5 text-primary shrink-0" /> :
             selectedFile.type.startsWith("video/") ? <Video className="w-5 h-5 text-primary shrink-0" /> :
             <FileText className="w-5 h-5 text-primary shrink-0" />}
            <span className="text-sm text-foreground truncate">{selectedFile.name}</span>
            <span className="text-xs text-muted-foreground shrink-0">({(selectedFile.size / 1024).toFixed(0)} KB)</span>
          </div>
          <input
            type="text"
            placeholder="Add caption..."
            value={fileCaption}
            onChange={e => setFileCaption(e.target.value)}
            className="flex-1 bg-secondary text-sm px-3 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground"
          />
          <button onClick={() => setSelectedFile(null)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Input */}
      <div className="min-h-[72px] bg-wa-header border-t border-border px-3 py-3 flex items-end gap-2 relative z-10 shrink-0 shadow-[0_-2px_10px_rgba(0,0,0,0.1)]">

        {/* Attach button */}
        <div className="relative" onClick={e => e.stopPropagation()}>
          <button
            onClick={() => { setShowAttach(!showAttach); setShowTemplates(false); }}
            className="p-3 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-secondary shrink-0"
          >
            <Paperclip className="w-6 h-6" />
          </button>
          {showAttach && (
            <div className="absolute bottom-full left-0 mb-2 w-48 bg-popover border border-border rounded-xl shadow-xl overflow-hidden py-1 z-50">
              <button
                onClick={() => { fileInputRef.current!.accept = "image/*"; fileInputRef.current?.click(); }}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-secondary text-foreground transition-colors flex items-center gap-3"
              >
                <Image className="w-4 h-4 text-primary" /> Image
              </button>
              <button
                onClick={() => { fileInputRef.current!.accept = "video/*"; fileInputRef.current?.click(); }}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-secondary text-foreground transition-colors flex items-center gap-3"
              >
                <Video className="w-4 h-4 text-blue-400" /> Video
              </button>
              <button
                onClick={() => { fileInputRef.current!.accept = "*/*"; fileInputRef.current?.click(); }}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-secondary text-foreground transition-colors flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-orange-400" /> Document
              </button>
            </div>
          )}
        </div>

        {/* Template button */}
        <div className="relative" onClick={e => e.stopPropagation()}>
          <button
            onClick={() => { setShowTemplates(!showTemplates); setShowAttach(false); }}
            title="Send Template"
            className={cn(
              "p-3 transition-colors rounded-full shrink-0",
              showTemplates ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
            )}
          >
            <LayoutTemplate className="w-6 h-6" />
          </button>
          {showTemplates && (
            <div className="absolute bottom-full left-0 mb-2 w-72 bg-popover border border-border rounded-xl shadow-xl overflow-hidden z-50">
              <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">WhatsApp Templates</span>
                <button onClick={() => setShowTemplates(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="max-h-64 overflow-y-auto">
                {templates.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No approved templates found
                  </div>
                ) : (
                  templates.filter(t => t.status?.toUpperCase() === "APPROVED").map(tpl => (
                    <button
                      key={tpl.id}
                      onClick={() => handleSendTemplate({ name: tpl.name, language: tpl.language })}
                      className="w-full text-left px-4 py-3 hover:bg-secondary transition-colors border-b border-border/50 last:border-0"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-foreground">{tpl.name}</span>
                        <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">{tpl.language}</span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{tpl.body}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Hidden file input */}
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />

        {/* Text input + send */}
        <form onSubmit={handleSend} className="flex-1 flex items-end gap-2 min-w-0">
          {!selectedFile && (
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder="Type a message"
              className="flex-1 bg-secondary text-foreground px-5 py-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-muted-foreground min-h-[52px] max-h-[150px] resize-none text-[15px]"
              rows={1}
            />
          )}
          {selectedFile && (
            <div className="flex-1 flex items-center gap-2 px-4 py-3 bg-secondary rounded-2xl text-sm text-muted-foreground">
              Ready to send <span className="text-foreground font-medium">{selectedFile.name}</span>
              <ChevronDown className="w-4 h-4 ml-auto" />
            </div>
          )}

          {(text.trim() || selectedFile) ? (
            <button
              type="submit"
              disabled={isSending}
              className="p-3.5 bg-primary text-primary-foreground rounded-full hover:bg-emerald-500 active:scale-95 transition-all shadow-lg shadow-primary/25 shrink-0 disabled:opacity-50"
            >
              {isSending
                ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Send className="w-6 h-6 ml-0.5" />
              }
            </button>
          ) : (
            <button
              type="button"
              className="p-3.5 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-secondary shrink-0"
            >
              <Mic className="w-6 h-6" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
