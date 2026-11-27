import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Terminal, X, HelpCircle, ArrowRight } from "lucide-react";

interface CommandOption {
  cmd: string;
  desc: string;
  path: string;
}

const COMMANDS: CommandOption[] = [
  { cmd: "GO SIGNALS", desc: "Access live systematic trade signals", path: "/signals" },
  { cmd: "GO BRIDGE", desc: "Deploy zero-custody execution bridge", path: "/solutions/bridge" },
  { cmd: "GO ACADEMY", desc: "Enter systematic trader academy", path: "/academy" },
  { cmd: "GO SOLUTIONS", desc: "Explore custom strategy engineering", path: "/solutions" },
  { cmd: "GO MARKETPLACE", desc: "Browse MT5 expert advisor catalog", path: "/marketplace" },
  { cmd: "GO RESULTS", desc: "Audit audited performance telemetry", path: "/results" },
  { cmd: "GO CONTACT", desc: "Establish direct desk connection", path: "/contact" }
];

export const BloombergCommandConsole: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [suggestions, setSuggestions] = useState<CommandOption[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Keyboard shortcut listener: Cmd+K / Ctrl+K or Esc
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Autofocus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      setSuggestions(COMMANDS);
      setFeedback(null);
    } else {
      setInputVal("");
    }
  }, [isOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.toUpperCase();
    setInputVal(value);
    setFeedback(null);

    if (value.trim() === "") {
      setSuggestions(COMMANDS);
      return;
    }

    if (value === "HELP") {
      setSuggestions(COMMANDS);
      return;
    }

    const filtered = COMMANDS.filter(
      (c) => c.cmd.includes(value) || c.desc.toUpperCase().includes(value)
    );
    setSuggestions(filtered);
  };

  const executeCommand = (cmdOption: CommandOption) => {
    navigate(cmdOption.path);
    setIsOpen(false);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanInput = inputVal.trim().toUpperCase();

    if (cleanInput === "HELP") {
      setSuggestions(COMMANDS);
      setFeedback("Bloomberg Command Menu: Type GO [dest] or select from list.");
      return;
    }

    const matched = COMMANDS.find((c) => c.cmd === cleanInput);
    if (matched) {
      executeCommand(matched);
    } else {
      setFeedback(`ERR: Command "${inputVal}" unrecognized. Type HELP for list.`);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
      onClick={() => setIsOpen(false)}
    >
      <div 
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#010203] border border-white/10 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(0,163,255,0.15)] flex flex-col font-mono"
      >
        {/* Terminal Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A0A0A] border-b border-white/5">
          <div className="flex items-center gap-3">
            <Terminal className="w-4 h-4 text-[#00A3FF]" />
            <span className="text-[10px] font-bold tracking-[0.25em] text-white uppercase">IFX COMMAND TERMINAL v1.2</span>
          </div>
          <button 
            onClick={() => setIsOpen(false)}
            className="text-zinc-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input area */}
        <form onSubmit={handleFormSubmit} className="p-6 border-b border-white/5 bg-black/40">
          <div className="relative flex items-center">
            <span className="text-[#00E5FF] mr-3 font-bold select-none">&gt;</span>
            <input 
              ref={inputRef}
              type="text"
              placeholder="TYPE COMMAND (e.g., GO SIGNALS or HELP)..."
              value={inputVal}
              onChange={handleInputChange}
              className="w-full bg-transparent border-none outline-none text-sm text-white placeholder:text-zinc-700 tracking-wider font-bold"
            />
          </div>
          {feedback && (
            <div className="mt-3 text-[10px] text-amber-400 font-bold tracking-wide">
              {feedback}
            </div>
          )}
        </form>

        {/* Options list */}
        <div className="max-h-[300px] overflow-y-auto p-4 space-y-1 bg-[#040507]">
          <div className="text-[9px] text-zinc-500 uppercase tracking-widest px-3 mb-2 font-bold flex items-center gap-1.5">
            <HelpCircle className="w-3 h-3 text-[#8B5CF6]" /> Available Mnemonics
          </div>
          {suggestions.length > 0 ? (
            suggestions.map((c) => (
              <button
                key={c.cmd}
                onClick={() => executeCommand(c)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-white/[0.02] border border-transparent hover:border-white/5 text-left group transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                  <span className="text-[#00A3FF] text-[11px] font-black group-hover:text-[#00E5FF] transition-colors">{c.cmd}</span>
                  <span className="text-[10px] text-zinc-500 font-bold group-hover:text-zinc-400 uppercase transition-colors">{c.desc}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-white transition-colors" />
              </button>
            ))
          ) : (
            <div className="text-[10px] text-zinc-600 px-3 py-4 text-center font-bold">
              NO MATCHING COMMANDS FOUND. TYPE "HELP"
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="px-6 py-3 bg-[#0A0A0A] border-t border-white/5 flex justify-between items-center text-[9px] text-zinc-600 uppercase font-black tracking-widest">
          <span>Press [Esc] to exit</span>
          <span className="text-[#00A3FF]">Direct ECN Route Connected</span>
        </div>
      </div>
    </div>
  );
};
