import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetMessagesQueryKey,
  getGetConversationsQueryKey,
  getGetAgentsQueryKey,
  type Message,
} from "@workspace/api-client-react";

export function useAppSocket() {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const socket = io({
      auth: { token },
      path: "/api/socket.io",
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    
    socketRef.current = socket;

    socket.on("new_message", (payload: { conversationId: number; message: Message }) => {
      const { conversationId, message } = payload;

      // Update specific conversation messages
      const queryKey = getGetMessagesQueryKey(conversationId);
      queryClient.setQueryData(queryKey, (old: Message[] | undefined) => {
        if (!old) return undefined; // If not loaded, let the next fetch handle it
        if (old.some((m) => m.id === message.id)) return old; // Prevent duplicates
        return [...old, message];
      });

      // Update conversations list to show new unread counts & last message
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    });

    socket.on("new_conversation", () => {
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    });

    socket.on("agent_status", () => {
      queryClient.invalidateQueries({ queryKey: getGetAgentsQueryKey() });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [queryClient]);

  return socketRef.current;
}
