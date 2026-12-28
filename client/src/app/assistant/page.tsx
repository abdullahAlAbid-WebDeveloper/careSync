"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

import { API_URL } from "@/lib/api-client";

interface AssistantEnvelope {
  success?: boolean;
  data?: { suggestions?: string };
  message?: string;
}

function AssistantChat() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [messages, setMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
>(() => {
  if (initialQuery) {
    return [
      { role: "user", content: initialQuery },
      { role: "assistant", content: "Loading..." },
    ];
  }
  return [{ role: "assistant", content: "Hello! I'm CareSync's AI health assistant. How can I help you today?" }];
});

const [input, setInput] = useState(initialQuery || "");
const [sending, setSending] = useState(false);
const inputRef = useRef<HTMLTextAreaElement>(null);
const isLoadingRef = useRef(false);

const sendMessage = async () => {
  if (!input.trim() || isLoadingRef.current) return;

  const userMessage = input.trim();
  setMessages((prev) => [
    ...prev,
    { role: "user", content: userMessage },
  ]);
  setInput("");
  inputRef.current?.blur();
  isLoadingRef.current = true;
  setSending(true);

  try {
    const tokenResponse = await fetch("/api/auth/token", {
      cache: "no-store",
    });
    const tokenBody = (await tokenResponse
      .json()
      .catch(() => null)) as { token?: string } | null;

    if (!tokenResponse.ok || !tokenBody?.token) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Please sign in to use the AI health assistant, then try again.",
        },
      ]);
      return;
    }

    const response = await fetch(`${API_URL}/api/ai/suggestions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenBody.token}`,
      },
      body: JSON.stringify({ query: userMessage }),
    });

    const payload = (await response
      .json()
      .catch(() => null)) as AssistantEnvelope | null;

    if (response.ok && payload?.success && payload.data?.suggestions) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: payload.data!.suggestions! },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            payload?.message ||
            "Sorry, I'm having trouble processing your request. Please try again.",
        },
      ]);
    }
  } catch {
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: "Connection error. Please check your internet and try again.",
      },
    ]);
  } finally {
    isLoadingRef.current = false;
    setSending(false);
    // Reset scroll after a brief delay
    setTimeout(() => {
      window.scrollTo(0, document.body.scrollHeight);
    }, 100);
  }
};

const handleKeyDown = (e: React.KeyboardEvent) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
};

return (
  <div className="min-h-screen bg-background py-12">
    <div className="max-w-2xl mx-auto px-4">
      {/* Chat Header */}
      <div className="mb-6 p-4 rounded-lg border border-slate-200 bg-white shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 mb-2">
          AI Health Assistant
        </h1>
        <p className="text-slate-500 text-sm">
          I can help you find doctors, learn about symptoms, and understand your
          health concerns. I&apos;m not a doctor - always consult a healthcare professional
          for medical advice.
        </p>
      </div>

      {/* Chat Messages */}
      <div className="h-[600px] overflow-y-auto space-y-4 pb-8">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`max-w-2xl mx-auto px-4 py-3 rounded-lg ${
              msg.role === "user"
                ? "bg-teal-100 text-teal-800 justify-end items-end"
                : "bg-white text-slate-900 border border-slate-200"
            }`}
          >
            <p className="text-sm line-clamp-4">{msg.content}</p>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-slate-200">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex gap-3"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your health question here..."
            rows={2}
            className="flex-1 px-4 py-2 border border-slate-300 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            aria-label="Message the AI assistant"
            required
          />
          <button
            type="submit"
            disabled={sending}
            className="bg-teal-600 text-white py-2 px-4 rounded-r-lg hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-disabled={sending}
          >
            {sending ? "Sending..." : "Send"}
          </button>
        </form>

        {/* Suggestions */}
        {initialQuery && !sending && (
          <div className="mt-3 pt-3 border-t border-slate-200/50 text-center text-sm text-slate-500">
            <p>Ask me about:</p>
            <ul className="inline-block gap-2 mt-1">
              <li>
                <button
                  onClick={() => setInput("")}
                  className="underline hover:text-teal-600"
                >
                  General health questions
                </button>
              </li>
              <li>
                <button
                  onClick={() => setInput("")}
                  className="underline hover:text-teal-600"
                >
                  Find a doctor
                </button>
              </li>
              <li>
                <button
                  onClick={() => setInput("")}
                  className="underline hover:text-teal-600"
                >
                  Symptoms info
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background py-12">
          <div className="max-w-2xl mx-auto px-4 text-center text-slate-500">
            Loading assistant...
          </div>
        </div>
      }
    >
      <AssistantChat />
    </Suspense>
  );
}