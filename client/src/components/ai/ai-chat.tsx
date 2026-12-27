"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Mic, Send, Sunrise } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/auth-client";
import { API_ROUTES } from "@/lib/api-routes";
import { aiQuerySchema, type AiSuggestionsResult, type AiQueryInput } from "@/lib/ai";

const PAGE_SIZE = 20;

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface AiChatState {
  messages: Message[];
  input: string;
  loading: boolean;
  error: string | null;
}

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function useAiChat(doctorId?: string) {
  const { data: session, status: sessionStatus } = useSession();
  const user = session?.user;

  const [state, setState] = useState<AiChatState>({
    messages: [],
    input: "",
    loading: false,
    error: null,
  });

  // Load initial messages or system prompt
  useEffect(() => {
    setState((s) => ({
      ...s,
      messages: [
        {
          id: "system",
          role: "assistant",
          content:
            "Welcome to CareSync AI Assistant. I can help you find approved doctors, answer questions about appointments, and provide guidance. For medical emergencies, please call 999.",
          timestamp: new Date().toISOString(),
        },
      ],
    }));
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setState((s) => ({ ...s, input: e.target.value }));
  };

  const sendMessage = async () => {
    const trimmed = state.input.trim();
    if (!trimmed) return;

    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const validated = aiQuerySchema.parse({ query: trimmed });

      // Call the AI suggestions endpoint
      const response = await fetch(`${API_ROUTES.ai.base}/suggestions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { Authorization: `Bearer ${user.id}` } : {}),
        },
        body: JSON.stringify({ query: validated.query }),
      });

      if (!response.ok) {
        throw new Error("AI service temporarily unavailable");
      }

      const result: AiSuggestionsResult = await response.json();

      // Add user message
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      // Add assistant response
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: result.suggestions,
        timestamp: new Date().toISOString(),
      };

      setState((s) => ({
        messages: [...s.messages, userMessage, assistantMessage],
        input: "",
        loading: false,
      }));
    } catch (error: any) {
      setState((s) => ({
        ...s,
        error: error.message || "Failed to get AI response",
        loading: false,
      }));
      toast.error("Failed to get AI response. Please try again.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return {
    state,
    handleInputChange,
    sendMessage,
    handleKeyDown,
    user,
    sessionStatus,
  };
}
