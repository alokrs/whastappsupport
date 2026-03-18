import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ConversationsPanel } from "@/components/chat/conversations-panel";
import { ChatArea } from "@/components/chat/chat-area";
import { EmptyChatState } from "@/components/chat/empty-state";

export default function Dashboard({ params }: { params?: { id?: string } }) {
  const activeId = params?.id ? parseInt(params.id) : null;
  const isMobile = useMediaQuery("(max-width: 768px)");
  
  const showPanel = !isMobile || !activeId;
  const showChat = !isMobile || activeId;

  return (
    <div className="flex w-full h-full relative overflow-hidden bg-background">
      {showPanel && (
        <div className={cn("h-full border-r border-border shadow-xl z-20", isMobile ? "w-full" : "w-[360px] lg:w-[400px] shrink-0")}>
          <ConversationsPanel activeId={activeId} />
        </div>
      )}
      
      {showChat && (
        <div className={cn("flex-1 h-full relative z-10 bg-wa-chat-bg", isMobile && "w-full absolute inset-0")}>
          {activeId ? <ChatArea id={activeId} /> : <EmptyChatState />}
        </div>
      )}
    </div>
  );
}
