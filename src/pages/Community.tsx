import React, { useState } from "react";
import { 
  MessageSquare, 
  ThumbsUp, 
  Plus, 
  Clock, 
  User,
  AlertTriangle,
  CheckCircle2,
  Send,
  Smartphone,
  ArrowUpRight
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CommunityChatPanel } from "../components/community/CommunityChatPanel";
import { useAuth } from "../contexts/AuthContext";
import { BRANDING } from "../constants/branding";

interface CommunityTopic {
  id: string;
  category: 'trade_ideas' | 'prop_firms' | 'macro_discussion' | 'algo_trading';
  title: string;
  author: string;
  timeAgo: string;
  upvotes: number;
  replies: number;
  snippet: string;
  tags: string[];
}

const INITIAL_TOPICS: CommunityTopic[] = [
  {
    id: 't-1',
    category: 'macro_discussion',
    title: 'FOMC Dot Plot: How are you positioning EURUSD ahead of Thursday?',
    author: 'QuantDesk_LDN',
    timeAgo: '2h ago',
    upvotes: 24,
    replies: 11,
    snippet: 'With Eurozone PMI contracting and Fed holding rates steady, EURUSD 1.0820 support looks fragile on the 4H chart.',
    tags: ['EURUSD', 'FOMC', 'Macro']
  },
  {
    id: 't-2',
    category: 'prop_firms',
    title: 'Handling the 4.5% daily drawdown rule during NFP volatility',
    author: 'SystematicFX',
    timeAgo: '5h ago',
    upvotes: 42,
    replies: 19,
    snippet: 'Best practice: halt all MQL5 execution loops 15 minutes before the 8:30 AM EST release. Slippage alone can wipe 1.5% of daily allowance.',
    tags: ['RiskManagement', 'PropFirms', 'NFP']
  },
  {
    id: 't-3',
    category: 'trade_ideas',
    title: 'XAUUSD Weekly Liquidity Pool Target: 2750 retest',
    author: 'AlphaFlow',
    timeAgo: '8h ago',
    upvotes: 31,
    replies: 8,
    snippet: 'Institutional buy-side liquidity sits resting above 2748.50. Looking for an Asian session consolidation before long expansion.',
    tags: ['XAUUSD', 'Gold', 'PriceAction']
  }
];

export const Community: React.FC = () => {
  const { user } = useAuth();
  const [topics, setTopics] = useState<CommunityTopic[]>(INITIAL_TOPICS);
  const [filter, setFilter] = useState<string>('ALL');
  const [newTitle, setNewTitle] = useState('');
  const [newSnippet, setNewSnippet] = useState('');
  const [newCategory, setNewCategory] = useState<CommunityTopic['category']>('trade_ideas');
  const [isPosting, setIsPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  const filteredTopics = filter === 'ALL' ? topics : topics.filter(t => t.category === filter);

  const handleOpenNewDiscussion = () => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    setIsPosting(!isPosting);
    setPostError(null);
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }

    const title = newTitle.trim();
    const snippet = newSnippet.trim();

    if (title.length < 8) {
      setPostError("Discussion title must be at least 8 characters long.");
      return;
    }

    // Anti-spam guard: external link and signal seller filter
    const spamRegex = /(t\.me\/|telegram\.me|wa\.me|whatsapp|\bdm\s+me\b|\bguaranteed\s+(profit|return)|\bfree\s+signals?)/i;
    if (spamRegex.test(title) || spamRegex.test(snippet)) {
      setPostError("Anti-Spam Shield: External contact links, promotional solicitation and signal marketing are prohibited.");
      return;
    }

    const newTopic: CommunityTopic = {
      id: `t-${Date.now()}`,
      category: newCategory,
      title,
      author: user.email ? user.email.split('@')[0] : 'Verified_Trader',
      timeAgo: 'Just now',
      upvotes: 1,
      replies: 0,
      snippet: snippet || 'Discussion opened.',
      tags: [newCategory === 'prop_firms' ? 'PropFirms' : newCategory === 'macro_discussion' ? 'Macro' : 'TradePlan']
    };

    setTopics([newTopic, ...topics]);
    setNewTitle('');
    setNewSnippet('');
    setPostError(null);
    setIsPosting(false);
  };

  return (
    <>
      <PageMeta
        title="Institutional Trader Community & Real-Time Alpha Floors | IFXTrades"
        description="Collaborate with systematic forex and macro traders. Discuss prop firm survival rules, central bank dot plots, and live MQL5 order-flow executions with zero spam."
        path="/community"
        keywords={[
          "forex trader community",
          "institutional trading floor",
          "prop firm discussion",
          "macro trading discussion",
          "MQL5 quantitative community"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#CBD5E1] pt-28 pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          {/* Header Hero Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                Trader Collaboration &amp; Q&amp;A
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] tracking-tight uppercase">
                Trader <br />
                <span className="italic font-serif text-[#D4AF37]">Community &amp; Intel.</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/60 max-w-xl">
                Collaborate with systematic traders, share macro trade plans, discuss prop firm survival rules, and audit execution ideas. Anti-spam protected.
              </p>
            </div>

            <button
              onClick={handleOpenNewDiscussion}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Discussion
            </button>
          </div>

          {/* Official VIP Broadcasts & Communities Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Telegram Channel */}
            <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#0A1628] border border-sky-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                  <Send className="w-3 h-3" /> Telegram Official
                </div>
                <h3 className="text-base font-bold text-white">VIP Alpha Wire &amp; Signals</h3>
                <p className="text-xs text-slate-300">Instant central bank bulletins, live desk setups, and macro catalysts directly on Telegram.</p>
              </div>
              <a
                href={BRANDING.telegramChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors shadow-lg shadow-sky-500/20"
              >
                Join Channel <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>

            {/* WhatsApp Community */}
            <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#061A12] border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                  <Smartphone className="w-3 h-3" /> WhatsApp Community
                </div>
                <h3 className="text-base font-bold text-white">Official Trader Community</h3>
                <p className="text-xs text-slate-300">Live discussion floor, prop-firm survival Q&amp;A, and direct communication with desk analysts.</p>
              </div>
              <a
                href={BRANDING.whatsappCommunityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors shadow-lg shadow-emerald-500/20"
              >
                Join WhatsApp <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Real-Time Multi-Room Trader Network Floor */}
          <CommunityChatPanel initialRoom="general" />

          {/* Modal / Post Form */}
          {isPosting && (
            <form onSubmit={handlePost} className="p-6 rounded-2xl bg-[#0D121D] border border-[#D4AF37]/40 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Start a New Discussion Thread</h3>
                <span className="text-[10px] font-mono text-slate-400">Anti-Spam Verified</span>
              </div>

              {postError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{postError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    placeholder="Discussion Title (e.g. EURUSD London Liquidity Sweep)"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <select
                    value={newCategory}
                    onChange={(e: any) => setNewCategory(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="trade_ideas">Trade Ideas</option>
                    <option value="prop_firms">Prop Firms</option>
                    <option value="macro_discussion">Macro Discussion</option>
                    <option value="algo_trading">Algo Trading</option>
                  </select>
                </div>
              </div>

              <textarea
                placeholder="Provide context, analysis, or your trade plan..."
                value={newSnippet}
                onChange={(e) => setNewSnippet(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-xs focus:border-[#D4AF37] focus:outline-none"
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsPosting(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.04] text-white/60 font-mono text-xs hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-widest cursor-pointer"
                >
                  Publish Thread
                </button>
              </div>
            </form>
          )}

          {/* Category Filters */}
          <div className="flex flex-wrap border-b border-white/[0.08] gap-4 sm:gap-6 text-xs font-mono">
            <button
              onClick={() => setFilter('ALL')}
              className={`pb-3 uppercase tracking-wider font-bold transition-all cursor-pointer ${
                filter === 'ALL' ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]' : 'text-white/40 hover:text-white'
              }`}
            >
              All Threads ({topics.length})
            </button>
            <button
              onClick={() => setFilter('trade_ideas')}
              className={`pb-3 uppercase tracking-wider font-bold transition-all cursor-pointer ${
                filter === 'trade_ideas' ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]' : 'text-white/40 hover:text-white'
              }`}
            >
              Trade Ideas
            </button>
            <button
              onClick={() => setFilter('prop_firms')}
              className={`pb-3 uppercase tracking-wider font-bold transition-all cursor-pointer ${
                filter === 'prop_firms' ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]' : 'text-white/40 hover:text-white'
              }`}
            >
              Prop Firms
            </button>
            <button
              onClick={() => setFilter('macro_discussion')}
              className={`pb-3 uppercase tracking-wider font-bold transition-all cursor-pointer ${
                filter === 'macro_discussion' ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]' : 'text-white/40 hover:text-white'
              }`}
            >
              Macro Discussion
            </button>
          </div>

          {/* Topics List */}
          <div className="space-y-4">
            {filteredTopics.map((topic) => (
              <div 
                key={topic.id}
                className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all shadow-xl space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[9px] font-bold uppercase tracking-widest">
                    {topic.category.replace('_', ' ')}
                  </span>
                  <div className="flex items-center gap-4 text-xs font-mono text-white/40">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {topic.author}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {topic.timeAgo}
                    </span>
                  </div>
                </div>

                <h2 className="text-base sm:text-lg font-bold text-white hover:text-[#D4AF37] transition-colors cursor-pointer">
                  {topic.title}
                </h2>
                <p className="text-xs text-white/60 leading-relaxed font-normal">
                  {topic.snippet}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/[0.04]">
                  <div className="flex items-center gap-2">
                    {topic.tags.map((tag) => (
                      <span key={tag} className="text-[10px] font-mono text-white/30 bg-white/[0.02] px-2 py-0.5 rounded">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 font-mono text-xs text-white/50">
                    <span className="flex items-center gap-1 hover:text-[#D4AF37] cursor-pointer">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {topic.upvotes}
                    </span>
                    <span className="flex items-center gap-1 hover:text-white cursor-pointer">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {topic.replies} replies
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>
    </>
  );
};

export default Community;
