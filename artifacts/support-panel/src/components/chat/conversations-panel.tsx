import { useState } from "react";
import { Link } from "wouter";
import { Search, Filter } from "lucide-react";
import { useGetConversations } from "@workspace/api-client-react";
import { formatMessageTime, getInitials, cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

export function ConversationsPanel({ activeId }: { activeId: number | null }) {
  const { data: conversations = [], isLoading } = useGetConversations();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "unassigned">("all");

  const filtered = conversations.filter(c => {
    const matchesSearch = c.customerName.toLowerCase().includes(search.toLowerCase()) || 
                          c.whatsappNumber.includes(search);
    const matchesFilter = filter === "all" || (filter === "unassigned" && !c.assignedAgentId);
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="flex flex-col h-full bg-wa-panel">
      {/* Header */}
      <div className="h-[72px] px-5 flex items-center justify-between bg-wa-header shrink-0 shadow-sm z-10">
        <h1 className="text-[22px] font-bold tracking-tight text-foreground">Chats</h1>
        <div className="flex items-center gap-2">
          <button className="p-2 text-muted-foreground hover:bg-secondary rounded-full transition-colors">
            <Filter className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="p-3 bg-wa-panel border-b border-border/50 shrink-0 space-y-3">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search or start new chat"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-secondary text-foreground pl-11 pr-4 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary/50 transition-all text-[15px] placeholder:text-muted-foreground"
          />
        </div>
        
        {user?.role === 'manager' && (
          <div className="flex gap-2 px-1">
            <button 
              onClick={() => setFilter('all')}
              className={cn("px-4 py-1.5 rounded-full text-sm font-medium transition-all", filter === 'all' ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground hover:text-foreground")}
            >
              All
            </button>
            <button 
              onClick={() => setFilter('unassigned')}
              className={cn("px-4 py-1.5 rounded-full text-sm font-medium transition-all", filter === 'unassigned' ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground hover:text-foreground")}
            >
              Unassigned
            </button>
          </div>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-5 flex justify-center">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground text-[15px]">
            No conversations found
          </div>
        ) : (
          filtered.map(conv => (
            <Link 
              key={conv.id} 
              href={`/chat/${conv.id}`}
              className={cn(
                "flex items-center gap-3 p-3 mx-2 my-1 rounded-xl transition-colors cursor-pointer group",
                activeId === conv.id ? "bg-secondary" : "hover:bg-wa-hover"
              )}
            >
              <div className="w-[52px] h-[52px] rounded-full shrink-0 flex items-center justify-center text-lg font-bold text-white shadow-sm bg-gradient-to-br from-teal-500 to-emerald-600">
                {getInitials(conv.customerName)}
              </div>
              
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="font-semibold text-foreground truncate text-[16px]">
                    {conv.customerName}
                  </span>
                  <span className={cn("text-xs shrink-0 ml-2", conv.unreadCount > 0 ? "text-primary font-medium" : "text-muted-foreground")}>
                    {formatMessageTime(conv.lastMessageAt)}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <p className={cn("text-sm truncate", conv.unreadCount > 0 ? "text-foreground font-medium" : "text-muted-foreground")}>
                    {conv.lastMessage || "Started a new conversation"}
                  </p>
                  {conv.unreadCount > 0 && (
                    <span className="bg-primary text-primary-foreground text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 min-w-[20px] text-center">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
