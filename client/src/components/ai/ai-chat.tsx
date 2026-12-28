"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useSession } from "@/lib/auth-client";
import { API_URL } from "@/lib/api-client";
import { API_ROUTES } from "@/lib/api-routes";
import { aiQuerySchema, type AiSuggestionsResult } from "@/lib/ai";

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

interface AiSuggestionsEnvelope {
  success?: boolean;
  data?: AiSuggestionsResult;
  message?: string;
}

export function useAiChat() {
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const sessionStatus = isPending
    ? "loading"
    : session
      ? "authenticated"
      : "unauthenticated";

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

      const tokenResponse = await fetch("/api/auth/token", {
        cache: "no-store",
      });
      const tokenBody = (await tokenResponse
        .json()
        .catch(() => null)) as { token?: string } | null;

      if (!tokenResponse.ok || !tokenBody?.token) {
        throw new Error(
          "Your session could not be verified. Please sign in again.",
        );
      }

      // Call the AI suggestions endpoint
      const response = await fetch(
        `${API_URL}${API_ROUTES.ai.base}${API_ROUTES.ai.suggestions}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenBody.token}`,
          },
          body: JSON.stringify({ query: validated.query }),
        },
      );

      const payload = (await response
        .json()
        .catch(() => null)) as AiSuggestionsEnvelope | null;

      if (!response.ok || !payload?.success || !payload.data) {
        throw new Error(
          payload?.message || "AI service temporarily unavailable",
        );
      }

      const result = payload.data;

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
        ...s,
        messages: [...s.messages, userMessage, assistantMessage],
        input: "",
        loading: false,
        error: null,
      }));
    } catch (error: unknown) {
      setState((s) => ({
        ...s,
        error:
          error instanceof Error
            ? error.message
            : "Failed to get AI response",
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
