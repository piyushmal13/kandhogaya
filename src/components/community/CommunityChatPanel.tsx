import React, { useState, useEffect, useRef } from "react";
import { MessageSquare, Send, ShieldCheck, User, Hash, Lock, CheckCircle2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

export type ChatRoomSlug = "general" | "xauusd" | "crypto" | "macro";

export interface ChatMessage {
  id: string;
  room_slug: ChatRoomSlug;
  user_id: string | null;
  display_name: string;
  badge_role: "trader" | "analyst" | "desk_lead" | "partner";
  message_text: string;
  created_at: string;
}

interface CommunityChatPanelProps {
  initialRoom?: ChatRoomSlug;
  compact?: boolean;
  className?: string;
}

const ROOM_TOPICS: Record<ChatRoomSlug, { label: string; topic: string }> = {
  general: { label: "#general", topic: "Institutional Risk Protocol, Drawdown Rules & Execution Diary" },
  xauusd: { label: "#xauusd", topic: "Gold Liquidity Grabs, Bullion Pricing & Institutional Order Flow" },
  crypto: { label: "#crypto", topic: "BTC/ETH Macro Correlations, CME Futures Gaps & On-Chain Flow" },
  macro: { label: "#macro", topic: "Central Bank Wire, FOMC Dot Plots, Yield Curves & COT Positioning" }
};

export const CommunityChatPanel: React.FC<CommunityChatPanelProps> = ({
  initialRoom = "general",
  compact = false,
  className = ""
}) => {
  const { user } = useAuth();
  const [activeRoom, setActiveRoom] = useState<ChatRoomSlug>(initialRoom);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [lastSentText, setLastSentText] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Fetch messages when room changes
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorNotice(null);

    const loadMessages = async () => {
      try {
        const res = await fetch(`/api/community/messages?room_slug=${activeRoom}&limit=50`);
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setMessages(json.data);
        }
      } catch (err: any) {
        if (active) setErrorNotice("Live feed currently in telemetry buffer mode.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadMessages();

    const pollTimer = window.setInterval(() => {
      void loadMessages();
    }, 12000);

    // Setup Supabase Realtime channel
    const channel = supabase
      .channel(`community_chat:${activeRoom}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_chat_messages",
          filter: `room_slug=eq.${activeRoom}`
        },
        payload => {
          if (active && payload.new) {
            setMessages(prev => {
              const incoming = payload.new as ChatMessage;
              if (prev.some(m => m.id === incoming.id)) return prev;
              return [...prev, incoming];
            });
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, [activeRoom]);

  // Keep scroll inside the chat panel only (never jump the browser viewport on page open)
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el || messages.length === 0) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSubmitting || cooldown > 0) return;

    if (!user) {
      setErrorNotice("Authentication required to broadcast in institutional rooms.");
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }

    const textToSend = inputText.trim();

    // 1. Anti-Spam: Duplicate check
    if (textToSend.toLowerCase() === lastSentText.toLowerCase()) {
      setErrorNotice("Anti-Spam Shield: Duplicate message detected. Avoid repeated posting.");
      return;
    }

    // 2. Anti-Spam: External contacts & signals selling filter
    const spamRegex = /(t\.me\/|telegram\.me|wa\.me|whatsapp|\bdm\s+me\b|\bguaranteed\s+(profit|return)|\bfree\s+signals?)/i;
    if (spamRegex.test(textToSend)) {
      setErrorNotice("Anti-Spam Shield: Direct contact links, promotional solicitation and signal marketing are prohibited.");
      return;
    }

    setIsSubmitting(true);
    setErrorNotice(null);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || "";

      const res = await fetch("/api/community/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          room_slug: activeRoom,
          message_text: textToSend,
          display_name: user.email ? user.email.split("@")[0] : "Verified_Trader",
          badge_role: user.role === "admin" ? "desk_lead" : "trader"
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to deliver message");
      }

      setInputText("");
      setLastSentText(textToSend);
      setCooldown(3); // Start 3-second cooldown

      if (json.data) {
        setMessages(prev => {
          if (prev.some(m => m.id === json.data.id)) return prev;
          return [...prev, json.data];
        });
      }
    } catch (err: any) {
      setErrorNotice(err.message || "Failed to post message");
    } finally {
      setIsSubmitting(false);
    }
  };

  const badgeColor = (role: string) => {
    switch (role) {
      case "desk_lead":
        return "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40";
      case "analyst":
        return "bg-sky-500/20 text-sky-400 border-sky-500/40";
      case "partner":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/40";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  };

  return (
    <div className={`rounded-2xl border border-white/[0.08] bg-[#0D121D] shadow-2xl flex flex-col overflow-hidden ${className}`}>
      {/* Header & Room Switcher */}
      <div className="border-b border-white/[0.08] bg-[#06080D]/60 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Institutional Trader Room
            </h3>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            Realtime Desk Network | Zero Custody
          </div>
        </div>

        {/* Room Tabs */}
        <div className="flex flex-wrap gap-2">
          {(["general", "xauusd", "crypto", "macro"] as ChatRoomSlug[]).map(room => (
            <button
              key={room}
              type="button"
              onClick={() => setActiveRoom(room)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${activeRoom === room
                ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20"
                : "bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.06] border border-white/[0.05]"
                }`}
            >
              <Hash className="w-3 h-3" />
              {room}
            </button>
          ))}
        </div>

        <p className="mt-2 text-[11px] text-slate-400 truncate font-mono">
          {ROOM_TOPICS[activeRoom].topic}
        </p>
      </div>

      {/* Messages Feed */}
      <div
        ref={messagesContainerRef}
        className={`p-4 overflow-y-auto space-y-3.5 ${compact ? "h-64" : "h-96"} bg-[#06080D]/40`}
      >
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
            Loading {activeRoom} desk telemetry...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
            No messages logged in #{activeRoom} yet. Be the first to broadcast.
          </div>
        ) : (
          messages.map(msg => (
            <div key={msg.id} className="group p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-white/[0.08] transition-colors">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white font-mono">
                    {msg.display_name}
                  </span>
                  <span className={`text-[9px] uppercase tracking-widest font-mono font-bold px-1.5 py-0.5 rounded border ${badgeColor(msg.badge_role)}`}>
                    {msg.badge_role}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed break-words font-sans">
                {msg.message_text}
              </p>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error Notice */}
      {errorNotice && (
        <div className="px-4 py-2 bg-amber-500/10 border-t border-amber-500/20 text-[11px] text-amber-300 font-mono flex items-center justify-between">
          <span>{errorNotice}</span>
          <button type="button" onClick={() => setErrorNotice(null)} className="text-amber-300 hover:text-white ml-2 cursor-pointer">×</button>
        </div>
      )}

      {/* Input or Login Prompt */}
      <div className="p-3 border-t border-white/[0.08] bg-[#06080D]/80">
        {user ? (
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={`Message #${activeRoom} desk... (Enter to send)`}
              maxLength={1000}
              disabled={isSubmitting}
              className="flex-1 rounded-xl border border-white/[0.12] bg-[#0D121D] px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={isSubmitting || !inputText.trim() || cooldown > 0}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-wider hover:bg-[#e6c86e] disabled:opacity-40 transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#D4AF37]/10"
            >
              <Send className="w-3.5 h-3.5" />
              {cooldown > 0 ? `Wait ${cooldown}s` : "Send"}
            </button>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 rounded-xl bg-white/[0.02] border border-white/[0.05]">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Sign in to participate in verified trader discussions</span>
            </div>
            <button
              type="button"
              onClick={() => globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }))}
              className="inline-flex items-center justify-center px-4 py-1.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#D4AF37] font-bold text-xs uppercase tracking-widest hover:bg-[#D4AF37] hover:text-[#06080D] transition-colors cursor-pointer"
            >
              Join Desk
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
