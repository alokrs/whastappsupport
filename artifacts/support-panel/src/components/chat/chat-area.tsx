import { useState, useRef, useEffect } from "react";
import { Link } from "wouter";
import { 
  ArrowLeft, MoreVertical, Search, Smile, Paperclip, Send, Mic, UserPlus 
} from "lucide-react";
import { 
  useGetConversation, useGetMessages, useSendMessage, getGetMessagesQueryKey,
  useGetAgents, useAssignCustomer, getGetConversationsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatMessageTime, getInitials, cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useMediaQuery } from "@/hooks/use-media-query";

export function ChatArea({ id }: { id: number }) {
  const { user } = useAuth();
  const isMobile = useMediaQuery("(max-width: 768px)");
  const queryClient = useQueryClient();
  
  const { data: conversation } = useGetConversation(id);
  const { data: messages = [], isLoading: msgsLoading } = useGetMessages(id);
  const sendMessage = useSendMessage();
  const assignCustomer = useAssignCustomer();
  const { data: agents = [] } = useGetAgents();

  const [text, setText] = useState("");
  const [showAssign, setShowAssign] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    
    const currentText = text;
    setText("");
    
    // Optimistic UI could go here
    
    await sendMessage.mutateAsync({ 
      data: { conversationId: id, messageText: currentText } 
    });
    queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
  };

  const handleAssign = async (agentId: number) => {
    if (!conversation) return;
    await assignCustomer.mutateAsync({
      data: { customerId: conversation.customerId, agentId }
    });
    setShowAssign(false);
    queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: [`/api/conversations/${id}`] });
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
            <p className="text-[13px] text-muted-foreground mt-0.5 flex items-center gap-1">
              {conversation.assignedAgentName ? `Assigned to ${conversation.assignedAgentName}` : "Unassigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          {user?.role === 'manager' && !conversation.assignedAgentId && (
            <div className="relative">
              <button 
                onClick={() => setShowAssign(!showAssign)}
                className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-full text-sm font-medium transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Assign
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
        
        {/* Simple End-to-End Encryption Banner */}
        <div className="flex justify-center my-4">
          <div className="bg-wa-header/80 text-[#ffd279] px-4 py-2 rounded-xl text-[12.5px] text-center max-w-md shadow-sm border border-border/30 backdrop-blur-sm">
            🔒 Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.
          </div>
        </div>

        {messages.map((msg, i) => {
          const isMe = msg.senderType === 'agent';
          return (
            <div key={msg.id} className={cn("flex flex-col w-full", isMe ? "items-end" : "items-start")}>
              <div 
                className={cn(
                  "px-4 py-2 max-w-[85%] sm:max-w-[70%] relative shadow-sm", 
                  isMe 
                    ? "bg-wa-bubble-out text-white rounded-2xl rounded-tr-sm" 
                    : "bg-wa-bubble-in text-foreground rounded-2xl rounded-tl-sm"
                )}
              >
                <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{msg.messageText}</p>
                <div className="flex items-center justify-end gap-1 mt-1 -mb-1">
                  <span className="text-[11px] text-white/60 min-w-[40px] text-right inline-block translate-y-[2px]">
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
          )
        })}
      </div>

      {/* Input */}
      <div className="min-h-[72px] bg-wa-header border-t border-border px-4 py-3 flex items-end gap-3 relative z-10 shrink-0 shadow-[0_-2px_10px_rgba(0,0,0,0.1)]">
        <button className="p-3 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-secondary shrink-0">
          <Smile className="w-6 h-6" />
        </button>
        <button className="p-3 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-secondary shrink-0 hidden sm:block">
          <Paperclip className="w-6 h-6" />
        </button>
        
        <form onSubmit={handleSend} className="flex-1 flex items-end gap-3 min-w-0">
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
            style={{ height: 'auto' }}
          />
          {text.trim() ? (
            <button 
              type="submit" 
              className="p-3.5 bg-primary text-primary-foreground rounded-full hover:bg-emerald-500 active:scale-95 transition-all shadow-lg shadow-primary/25 shrink-0"
            >
              <Send className="w-6 h-6 ml-1" />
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
