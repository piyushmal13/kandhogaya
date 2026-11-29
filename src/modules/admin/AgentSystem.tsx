import React, { useState, useEffect } from "react";
import { 
  Trophy, TrendingUp, Wallet, 
  User, RefreshCw, Search, Settings,
  Plus, X, Copy, Share2, Mail, Shield, Check, Globe
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { cn } from "../../utils/cn";
import { useToast } from "../../contexts/ToastContext";

/**
 * Institutional Affiliate Management Terminal
 * Allows administrators to monitor partner performance, audit commissions,
 * manage commission rates, and update global dynamic tier configurations.
 */
export const AgentSystem = () => {
  const { success, error: toastError } = useToast();
  const [affiliates, setAffiliates] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // BDM Authorization States
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [bdmEmail, setBdmEmail] = useState("");
  const [bdmRole, setBdmRole] = useState("agent");
  const [bdmCommission, setBdmCommission] = useState(10);
  const [foundUser, setFoundUser] = useState<any>(null);
  const [searchMessage, setSearchMessage] = useState("");
  const [newBdmDetails, setNewBdmDetails] = useState<any>(null);

  // Global Dynamic Tier Settings
  const [globalSettings, setGlobalSettings] = useState({
    default_rate: 10,
    threshold: 4,
    escalated_rate: 20
  });

  const searchUserByEmail = async () => {
    if (!bdmEmail.trim()) return;
    setSearchMessage("Searching database...");
    setFoundUser(null);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, email, role')
        .eq('email', bdmEmail.trim().toLowerCase())
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        setSearchMessage("No user discovered with this email signature. Advise them to sign up first.");
      } else {
        setFoundUser(data);
        setSearchMessage("");
      }
    } catch (err: any) {
      console.error(err);
      setSearchMessage(`Audit Error: ${err.message}`);
    }
  };

  const authorizeBDM = async () => {
    if (!foundUser) return;
    try {
      // 1. Promote user to role in public.users
      const { error: roleError } = await supabase
        .from('users')
        .update({ role: bdmRole })
        .eq('id', foundUser.id);

      if (roleError) throw roleError;

      // 2. Generate affiliate code
      const { data: existingCode } = await supabase
        .from('affiliate_codes')
        .select('code')
        .eq('user_id', foundUser.id)
        .maybeSingle();

      let finalCode = existingCode?.code;

      if (!finalCode) {
        const { data: generatedCode, error: genError } = await supabase
          .rpc('generate_affiliate_code', { user_id: foundUser.id });
        
        if (genError) throw genError;
        finalCode = generatedCode;
      }

      // 3. Update commission rate in affiliate_codes
      const { error: rateError } = await supabase
        .from('affiliate_codes')
        .update({ commission_rate: bdmCommission })
        .eq('user_id', foundUser.id);

      if (rateError) throw rateError;

      success(`Successfully authorized BDM! Link generated.`);
      setNewBdmDetails({
        name: foundUser.full_name,
        email: foundUser.email,
        code: finalCode,
        link: `${window.location.origin}?ref=${finalCode}`,
        commission_rate: bdmCommission,
        role: bdmRole
      });
      fetchAffiliateData();
    } catch (err: any) {
      console.error("BDM Authorization Failure:", err);
      toastError(err.message);
    }
  };

  const shareBdmSummary = (bdm: any) => {
    const link = `${window.location.origin}?ref=${bdm.code}`;
    const text = `*IFX Trades  -  Business Development Partner Authorized*\n` +
                 `Name: ${bdm.users?.full_name || 'N/A'}\n` +
                 `Email: ${bdm.users?.email || 'N/A'}\n` +
                 `Role: ${bdm.users?.role || 'agent'}\n` +
                 `Commission Tier: ${bdm.commission_rate || 10}%\n` +
                 `Affiliate Code: ${bdm.code}\n` +
                 `Referral Link: ${link}`;
    navigator.clipboard.writeText(text);
    success("Partner Profile Summary copied to clipboard! Share it with the BDM.");
  };

  const fetchAffiliateData = async () => {
    setLoading(true);
    try {
      // 1. DISCOVERY: Get performance codes
      const { data: codes, error: codeError } = await supabase
        .from('affiliate_codes')
        .select(`
          *,
          users!inner(full_name, email)
        `);

      if (codeError) throw codeError;

      // 2. DISCOVERY: Get pending and paid commissions
      const { data: comms, error: commError } = await supabase
        .from('commissions')
        .select(`
          *,
          leads(email),
          users:agent_id(full_name, email)
        `);

      if (commError) throw commError;

      // Enhance comms with referral codes from the codes we already fetched
      const enhancedComms = (comms || []).map(comm => ({
        ...comm,
        agent_code: codes?.find(c => c.user_id === comm.agent_id)?.code || 'Direct'
      }));

      // 3. Fetch Global Settings from Feature Flags
      const { data: flag } = await supabase
        .from('feature_flags')
        .select('value')
        .eq('key', 'affiliate_settings')
        .maybeSingle();

      if (flag?.value) {
        const val = flag.value as any;
        setGlobalSettings({
          default_rate: Number(val.default_rate) || 10,
          threshold: Number(val.threshold) || 4,
          escalated_rate: Number(val.escalated_rate) || 20
        });
      }

      setAffiliates(codes || []);
      setCommissions(enhancedComms);
    } catch (err: any) {
      console.error("Affiliate Audit Discovery Failure:", err);
      toastError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAffiliateData();
  }, []);

  const approvePayout = async (commissionId: string) => {
    try {
      const { error } = await supabase
        .from('commissions')
        .update({ status: 'PAID' })
        .eq('id', commissionId);

      if (error) throw error;
      success("Settlement Signal Authorized.");
      fetchAffiliateData();
    } catch (err: any) {
      toastError(err.message);
    }
  };

  const updateCommissionRate = async (affiliateId: string, rate: number) => {
    try {
      const { error } = await supabase
        .from('affiliate_codes')
        .update({ commission_rate: rate })
        .eq('id', affiliateId);

      if (error) throw error;
      success(`Authorized commission rate updated to ${rate}%.`);
      fetchAffiliateData();
    } catch (err: any) {
      toastError(err.message);
    }
  };

  const saveGlobalSettings = async () => {
    try {
      // Fetch key first to see if it exists
      const { data: existingFlag } = await supabase
        .from('feature_flags')
        .select('id')
        .eq('key', 'affiliate_settings')
        .maybeSingle();

      if (existingFlag) {
        const { error } = await supabase
          .from('feature_flags')
          .update({
            value: globalSettings,
            enabled: true
          })
          .eq('key', 'affiliate_settings');
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('feature_flags')
          .insert({
            key: 'affiliate_settings',
            value: globalSettings,
            enabled: true
          });
        if (error) throw error;
      }
      
      success("Global Affiliate escalation settings updated!");
    } catch (err: any) {
      toastError(err.message);
    }
  };

  const filteredAffiliates = affiliates.filter(a => 
    a.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.users?.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-12 animate-in fade-in duration-700">
      
      {/* 1. Header & Global Analytics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div>
           <h2 className="text-4xl font-black text-white italic tracking-tighter uppercase">Affiliate <span className="text-emerald-500">Fleet</span></h2>
           <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] mt-2 italic">Institutional Lead Generation & Attribution Hub</p>
        </div>

        <div className="flex items-center gap-4">
           <button 
             onClick={() => {
               setIsAuthModalOpen(true);
               setBdmEmail("");
               setFoundUser(null);
               setSearchMessage("");
               setNewBdmDetails(null);
             }}
             className="px-6 py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-emerald-500/10 transition-all flex items-center gap-2"
           >
              <Plus className="w-4 h-4" />
              Authorize BDM
           </button>
           <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-hover:text-emerald-500 transition-colors" />
              <input 
                type="text"
                placeholder="DISCOVER PARTNER..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-zinc-900 border border-white/10 rounded-2xl py-4 pl-12 pr-8 text-[10px] font-black tracking-widest text-white focus:border-emerald-500 transition-all w-64 uppercase"
              />
           </div>
           <button onClick={fetchAffiliateData} className="p-4 bg-zinc-900 border border-white/10 rounded-2xl hover:border-emerald-500 transition-all">
              <RefreshCw className={cn("w-5 h-5 text-gray-500", loading && "animate-spin")} />
           </button>
        </div>
      </div>

      {/* 2. Global Tier Parameters Management */}
      <div className="p-8 bg-zinc-900 border border-white/5 rounded-[40px] space-y-6 relative overflow-hidden">
         <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none">
            <Settings size={120} className="text-emerald-500" />
         </div>
         <div className="flex items-center gap-3 relative z-10">
            <Settings className="w-5 h-5 text-emerald-500" />
            <h3 className="text-xs font-black text-white uppercase tracking-widest italic">Global Affiliate Dynamic Tier Rules</h3>
         </div>
         <p className="text-xs text-white/40 max-w-2xl leading-relaxed">
            Configure default and escalated settings below. When an affiliate generates sales above the threshold, their commission rate will automatically escalate to the bonus rate.
         </p>
         <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            <div className="space-y-2">
               <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Default Base Rate (%)</label>
               <input 
                 type="number"
                 value={globalSettings.default_rate}
                 onChange={(e) => setGlobalSettings({...globalSettings, default_rate: Number(e.target.value)})}
                 className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-xs font-mono text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40"
               />
            </div>
            <div className="space-y-2">
               <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Escalation Threshold (Sales)</label>
               <input 
                 type="number"
                 value={globalSettings.threshold}
                 onChange={(e) => setGlobalSettings({...globalSettings, threshold: Number(e.target.value)})}
                 className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-xs font-mono text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40"
               />
            </div>
            <div className="space-y-2">
               <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Escalated Bonus Rate (%)</label>
               <input 
                 type="number"
                 value={globalSettings.escalated_rate}
                 onChange={(e) => setGlobalSettings({...globalSettings, escalated_rate: Number(e.target.value)})}
                 className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-xs font-mono text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40"
               />
            </div>
         </div>
         <button 
           onClick={saveGlobalSettings}
           className="px-6 py-3.5 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest rounded-xl hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
         >
            Save Parameter Matrix
         </button>
      </div>

      {/* 3. Top Performers Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         <div className="lg:col-span-2 space-y-6">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest italic flex items-center gap-3">
               <Trophy className="w-4 h-4 text-amber-500" />
               Partner Network Performance
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {filteredAffiliates.map((aff) => (
                 <div key={aff.id} className="p-8 bg-zinc-900 border border-white/5 rounded-[40px] hover:border-white/10 transition-all group relative overflow-hidden flex flex-col justify-between">
                    <div>
                       <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                          <TrendingUp className="w-20 h-20 text-emerald-500" />
                       </div>
                       
                       <div className="flex items-center gap-4 mb-6">
                          <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 shrink-0">
                             <User className="w-6 h-6 text-gray-400" />
                          </div>
                          <div className="min-w-0 flex-1">
                             <div className="text-[11px] font-black text-white uppercase tracking-wider truncate italic">{aff.users?.full_name || 'Partner'}</div>
                             <div className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mt-0.5">{aff.code}</div>
                             <div className="text-[8px] font-mono text-zinc-500 lowercase truncate mt-0.5">{aff.users?.email}</div>
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-8 pt-6 border-t border-white/5">
                          <div>
                             <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest block mb-1">Total Clicks</span>
                             <span className="text-2xl font-black text-white italic">{aff.total_clicks || 0}</span>
                          </div>
                          <div>
                             <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest block mb-1">Registrations</span>
                             <span className="text-2xl font-black text-emerald-500 italic">{aff.total_registrations || 0}</span>
                          </div>
                       </div>
                    </div>

                    <div className="space-y-4 mt-6 pt-6 border-t border-white/5">
                       <div>
                          <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest block mb-2">Referral Link</span>
                          <div className="flex gap-2">
                             <input 
                                type="text"
                                readOnly
                                value={`${window.location.origin}?ref=${aff.code}`}
                                className="flex-1 bg-black/40 border border-white/10 rounded-xl py-2 px-3 text-[9px] font-mono text-zinc-400 outline-none"
                             />
                             <button
                                onClick={() => {
                                   navigator.clipboard.writeText(`${window.location.origin}?ref=${aff.code}`);
                                   success("Affiliate Referral Link copied!");
                                }}
                                className="p-2.5 rounded-xl bg-white/5 hover:bg-emerald-500/20 hover:text-emerald-400 border border-white/5 transition-all text-gray-400"
                                title="Copy Link"
                             >
                                <Copy className="w-3.5 h-3.5" />
                             </button>
                             <button
                                onClick={() => shareBdmSummary(aff)}
                                className="p-2.5 rounded-xl bg-white/5 hover:bg-emerald-500/20 hover:text-emerald-400 border border-white/5 transition-all text-gray-400"
                                title="Share Profile Summary"
                             >
                                <Share2 className="w-3.5 h-3.5" />
                             </button>
                          </div>
                       </div>

                       <div>
                          <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block mb-3">Commission Rate Setting</span>
                          <div className="grid grid-cols-4 gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/5">
                             {[10, 20, 30, 40].map((rate) => (
                                <button
                                   key={rate}
                                   onClick={() => updateCommissionRate(aff.id, rate)}
                                   className={cn(
                                      "py-2 px-1 rounded-xl text-[10px] font-black transition-all",
                                      Number(aff.commission_rate || 10) === rate
                                         ? "bg-emerald-500 text-black shadow-lg shadow-emerald-500/20"
                                         : "text-gray-400 hover:text-white hover:bg-white/5"
                                   )}
                                >
                                   {rate}%
                                </button>
                             ))}
                          </div>
                       </div>
                    </div>
                 </div>
               ))}
            </div>
         </div>

         {/* 4. Settlement Audit queue */}
         <div className="bg-[var(--raised)] border border-white/5 rounded-[48px] p-10 flex flex-col">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest italic mb-8 flex items-center gap-3">
               <Wallet className="w-4 h-4 text-emerald-500" />
               Settlement Audit queue
            </h3>

            <div className="space-y-6 flex-1 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
               {commissions.length === 0 ? (
                 <div className="py-20 text-center opacity-30 italic text-[10px] font-black uppercase tracking-widest">
                    No Pending Settlements
                 </div>
               ) : (
                 commissions.map((comm) => (
                    <div key={comm.id} className="p-6 bg-white/5 border border-white/10 rounded-3xl space-y-4">
                       <div className="flex justify-between items-start">
                          <div>
                             <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-1">Affiliate</span>
                             <span className="text-[11px] font-black text-white uppercase tracking-wider">{comm.agent_code}</span>
                             <span className="text-[8px] font-bold text-gray-600 uppercase tracking-widest block mt-0.5">{comm.users?.email}</span>
                          </div>
                          <div className={cn(
                            "px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest",
                            comm.status === 'PAID' ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"
                          )}>
                             {comm.status}
                          </div>
                       </div>

                       <div className="flex justify-between items-end">
                          <div>
                             <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-1">Commission</span>
                             <span className="text-xl font-black text-emerald-500 italic">${comm.amount.toLocaleString()}</span>
                          </div>
                          {comm.status !== 'PAID' && (
                             <button 
                               onClick={() => approvePayout(comm.id)}
                               className="px-6 py-3 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest rounded-xl hover:scale-105 transition-all shadow-lg shadow-emerald-500/10"
                             >
                                Finalize
                             </button>
                          )}
                       </div>
                    </div>
                 ))
               )}
            </div>

            <button className="w-full mt-10 py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:scale-105 transition-all shadow-2xl">
               Audit historical Payouts
            </button>
         </div>
      </div>

      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-white/10 rounded-[32px] p-8 md:p-10 shadow-2xl overflow-hidden text-left">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-emerald-500 to-transparent" />
            
            <button 
              onClick={() => setIsAuthModalOpen(false)}
              className="absolute top-6 right-6 p-2 text-gray-500 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-all border border-white/5"
            >
              <X className="w-4 h-4" />
            </button>
            
            <div className="mb-6">
              <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">Authorize BDM / Agent</h3>
              <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest mt-1 italic">Hire and setup institutional partners on-the-fly</p>
            </div>
            
            {!newBdmDetails ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Find Registered User by Email</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input 
                        type="email"
                        placeholder="bdm.partner@example.com"
                        value={bdmEmail}
                        onChange={(e) => setBdmEmail(e.target.value)}
                        className="w-full bg-black border border-white/10 rounded-xl py-3 pl-12 pr-4 text-xs text-white focus:border-emerald-500 transition-all outline-none"
                      />
                    </div>
                    <button 
                      onClick={searchUserByEmail}
                      className="px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-black text-[9px] uppercase tracking-wider rounded-xl transition-all border border-white/5"
                    >
                      Search
                    </button>
                  </div>
                  {searchMessage && (
                    <p className="text-[10px] text-amber-500 font-mono italic">{searchMessage}</p>
                  )}
                </div>

                {foundUser && (
                  <div className="p-5 bg-white/5 border border-white/5 rounded-2xl space-y-4 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex justify-between items-center pb-3 border-b border-white/5">
                      <div className="min-w-0 flex-1">
                        <span className="text-[8px] text-gray-500 font-black uppercase tracking-wider block">Candidate Found</span>
                        <span className="text-sm font-black text-white truncate block">{foundUser.full_name}</span>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-500 font-mono text-[9px] uppercase font-black border border-emerald-500/10 shrink-0">
                        Role: {foundUser.role}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Assign CRM Role</label>
                        <select 
                          value={bdmRole}
                          onChange={(e) => setBdmRole(e.target.value)}
                          className="w-full bg-black border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white focus:border-emerald-500 transition-all outline-none"
                        >
                          <option value="agent">Agent (Sales/BDM)</option>
                          <option value="sales_agent">Sales Agent</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Commission Rate (%)</label>
                        <input 
                          type="number"
                          value={bdmCommission}
                          onChange={(e) => setBdmCommission(Number(e.target.value))}
                          className="w-full bg-black border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:border-emerald-500 transition-all outline-none font-mono"
                        />
                      </div>
                    </div>

                    <button 
                      onClick={authorizeBDM}
                      className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] uppercase tracking-[0.2em] rounded-xl transition-all shadow-lg shadow-emerald-500/20"
                    >
                      Grant Institutional Authority
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6 animate-in zoom-in-95 duration-300">
                <div className="p-6 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl space-y-4">
                  <div className="flex items-center gap-3 text-emerald-500">
                    <Check className="w-5 h-5" />
                    <span className="text-[10px] font-black uppercase tracking-widest font-bold">BDM Activated Successfully</span>
                  </div>
                  
                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between border-b border-white/5 py-1">
                      <span className="text-zinc-500">NAME:</span>
                      <span className="text-white font-bold">{newBdmDetails.name}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 py-1">
                      <span className="text-zinc-500">EMAIL:</span>
                      <span className="text-white">{newBdmDetails.email}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 py-1">
                      <span className="text-zinc-500">ASSIGNED ROLE:</span>
                      <span className="text-emerald-500 font-bold">{newBdmDetails.role.toUpperCase()}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 py-1">
                      <span className="text-zinc-500">COMMISSION:</span>
                      <span className="text-white">{newBdmDetails.commission_rate}%</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 py-1">
                      <span className="text-zinc-500">AFFILIATE CODE:</span>
                      <span className="text-white font-bold">{newBdmDetails.code}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block">Affiliate URL:</span>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        readOnly 
                        value={newBdmDetails.link}
                        className="flex-1 bg-black border border-white/10 rounded-xl py-2 px-3 text-[10px] font-mono text-zinc-400"
                      />
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(newBdmDetails.link);
                          success("Affiliate link copied!");
                        }}
                        className="p-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl transition-all border border-white/5"
                        title="Copy Link"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => {
                      const text = `*IFX Trades  -  Business Development Partner Authorized*\n` +
                                   `Name: ${newBdmDetails.name}\n` +
                                   `Email: ${newBdmDetails.email}\n` +
                                   `Role: ${newBdmDetails.role.toUpperCase()}\n` +
                                   `Commission Tier: ${newBdmDetails.commission_rate}%\n` +
                                   `Affiliate Code: ${newBdmDetails.code}\n` +
                                   `Referral Link: ${newBdmDetails.link}`;
                      navigator.clipboard.writeText(text);
                      success("BDM full profile text copied!");
                    }}
                    className="flex-1 py-3.5 bg-zinc-800 hover:bg-zinc-700 text-white font-black text-[10px] uppercase tracking-wider rounded-xl transition-all border border-white/5"
                  >
                    Copy Profile Text
                  </button>
                  <button 
                    onClick={() => setIsAuthModalOpen(false)}
                    className="flex-1 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] uppercase tracking-wider rounded-xl transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
