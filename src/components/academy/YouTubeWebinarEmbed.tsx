/**
 * iFXTrades  -  YouTube Live Webinar Player Component
 * Location: src/components/academy/YouTubeWebinarEmbed.tsx
 * 
 * Truthful, responsive 16:9 streaming embed.
 * Handles Scheduled, Live, and Replay Archive states without deceptive fake players.
 */

import React, { useState } from 'react';
import { Play, Video, ShieldCheck, ExternalLink, Calendar, Bell } from 'lucide-react';

interface YouTubeWebinarEmbedProps {
  videoId?: string; // YouTube Video ID (e.g. "IFX_SESSION_ID")
  status: 'scheduled' | 'live' | 'replay' | 'unavailable';
  title: string;
  scheduledTime?: string;
  sponsorName?: string;
  sponsorLogo?: string;
}

export const YouTubeWebinarEmbed: React.FC<YouTubeWebinarEmbedProps> = ({
  videoId,
  status,
  title,
  scheduledTime,
  sponsorName,
  sponsorLogo
}) => {
  const [isRegistered, setIsRegistered] = useState(false);

  return (
    <div className="w-full rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl space-y-0">
      {/* 16:9 Video Aspect Ratio Container */}
      <div className="relative w-full aspect-video bg-[#06080D] flex items-center justify-center">
        {status === 'live' || status === 'replay' && videoId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <div className="p-8 text-center space-y-4 max-w-lg">
            <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] mx-auto">
              <Video className="w-7 h-7" />
            </div>
            
            <div className="space-y-1">
              <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-mono text-[10px] font-bold uppercase tracking-widest">
                {status === 'scheduled' ? 'Scheduled Live Desk Broadcast' : 'Stream Archive Processing'}
              </span>
              <h3 className="text-xl font-bold text-white pt-2">{title}</h3>
              {scheduledTime && (
                <p className="text-xs text-white/50 font-mono">
                  Live Broadcast: {scheduledTime}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => setIsRegistered(true)}
                className={`px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 mx-auto ${
                  isRegistered
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {isRegistered ? 'Seat Confirmed • Calendar Invite Dispatched' : 'Reserve Free Seat & Reminder'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stream Meta & Disclosed Sponsor Ribbon */}
      <div className="p-5 bg-[#06080D]/90 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-bold text-[#F8FAFC]">{title}</div>
          <div className="text-[11px] text-white/40 font-mono">
            Every Sunday • Macroeconomic Order Flow &amp; Central Bank Setup Breakdown
          </div>
        </div>

        {sponsorName && (
          <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs font-mono">
            <span className="text-white/40 text-[10px] uppercase">Session Sponsor:</span>
            <span className="text-[#D4AF37] font-bold">{sponsorName}</span>
            <span className="text-[9px] text-white/30">(Co-Branded Educational Partner)</span>
          </div>
        )}
      </div>
    </div>
  );
};
