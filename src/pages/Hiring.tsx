import React, { useState, useEffect } from "react";
import { Briefcase, ShieldCheck, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { Reveal } from "../components/site/Reveal";
import { supabase } from "../lib/supabase";
import { EliteButton } from "../components/ui/Button";

export const Hiring = () => {
  const [positions, setPositions] = useState<any[]>([]);
  const [loadingPositions, setLoadingPositions] = useState(true);
  const [selectedPositionId, setSelectedPositionId] = useState<string>("");

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    trackRecord: "",
    portfolioLink: "",
    engagementType: "Core Quant Team Member"
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [trackingId, setTrackingId] = useState("");

  // Fetch internal hiring positions dynamically
  useEffect(() => {
    const fetchPositions = async () => {
      setLoadingPositions(true);
      try {
        const { data, error } = await supabase
          .from("hiring_positions")
          .select("*")
          .eq("type", "internal")
          .eq("is_active", true);

        if (!error && data) {
          setPositions(data);
          if (data.length > 0) {
            setSelectedPositionId(data[0].id);
          }
        }
      } catch (err) {
        console.error("Crash fetching internal hiring positions:", err);
      } finally {
        setLoadingPositions(false);
      }
    };
    fetchPositions();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName || !formData.email || !formData.trackRecord) {
      setSubmitError("Please fill out all required fields (*).");
      return;
    }
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const generatedId = Math.random().toString(36).substring(2, 12).toUpperCase();

      const { error } = await supabase
        .from("hiring_applications")
        .insert([
          {
            position_id: selectedPositionId || null,
            full_name: formData.fullName,
            email: formData.email,
            phone: formData.phone || null,
            resume_url: null,
            portfolio_url: formData.portfolioLink || null,
            cover_letter: formData.trackRecord,
            metadata: {
              engagement_type: formData.engagementType,
              tracking_id: `IFX-TAL-${generatedId}`,
              source: "internal_careers_portal",
              submitted_at: new Date().toISOString()
            }
          }
        ]);

      if (error) {
        setSubmitError(`System rejection: ${error.message}`);
      } else {
        setTrackingId(`IFX-TAL-${generatedId}`);
        setSubmitSuccess(true);
        setFormData({
          fullName: "",
          email: "",
          phone: "",
          trackRecord: "",
          portfolioLink: "",
          engagementType: "Core Quant Team Member"
        });
      }
    } catch (err: any) {
      setSubmitError("Your application could not be submitted. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative overflow-hidden min-h-screen bg-[#080B10] text-[#BAC9CC] font-sans pb-24">
      <PageMeta
        title="Careers & Opportunities | IFXTrades"
        description="Review career opportunities published by IFXTrades. Applications are accepted for roles currently listed in the careers database."
        path="/hiring"
        keywords={["quant jobs", "low latency C++ developer jobs", "quantitative portfolio analyst hiring", "IFX Trades careers"]}
      />

      {/* Decorative Gradients */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-cyan-500/5 rounded-full blur-[150px] pointer-events-none" />

      {/* Hero Section */}
      <div className="relative pt-8 pb-12 md:pt-12 md:pb-16 border-b border-white/[0.03] bg-gradient-to-b from-[#080B10] to-[#080B10]">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <Reveal delay={0.05}>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-500/20 bg-blue-500/10 text-blue-400 text-[10px] font-black uppercase tracking-[0.25em] mb-8 font-mono">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> CAREERS AT IFXTRADES
            </span>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.1] mb-6 uppercase italic">
              Career opportunities <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-500">at IFXTrades</span>
            </h1>
          </Reveal>

          <Reveal delay={0.15}>
            <p className="text-lg md:text-xl text-[#8A9AAB] max-w-3xl mx-auto font-light leading-relaxed mb-12">
              Explore roles currently published by IFXTrades. Each listing includes the role details available at the time of publication; availability is confirmed during the application process.
            </p>
          </Reveal>

          <Reveal delay={0.2}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <a href="#vetting-form" className="w-full sm:w-auto">
                <EliteButton variant="elite" size="lg" fluid glowEffect rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Send an application enquiry
                </EliteButton>
              </a>
              <a href="#active-roles" className="w-full sm:w-auto">
                <EliteButton variant="secondary" size="lg" fluid>
                  View Active Positions
                </EliteButton>
              </a>
            </div>
          </Reveal>

          {/* Quick Metrics removed as per user request to avoid exposing internal logic */}
        </div>
      </div>

      {/* Main Content Sections */}
      <div className="max-w-5xl mx-auto px-6 py-20 space-y-24">
        {/* Core Methodology */}
        <section className="grid md:grid-cols-2 gap-12 items-center">
          <Reveal delay={0.1}>
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-widest font-mono">
                <ShieldCheck className="h-4 w-4 text-cyan-400" /> SYSTEMIC TRADING OPERATIONS
              </div>
              <h2 className="text-3xl font-bold text-white tracking-tight">
                Review the role requirements before applying.
              </h2>
              <p className="text-[#8A9AAB] leading-relaxed">
                Applications are reviewed against the requirements of the selected published role. If no suitable role is listed, please check back later rather than assuming an open recruitment mandate.
              </p>
              <div className="flex flex-col gap-3 pt-2">
                <div className="flex items-center gap-3 text-sm text-white/80">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  Relevant experience for the requirements listed in each role.
                </div>
                <div className="flex items-center gap-3 text-sm text-white/80">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  Portfolio or work samples may be shared where appropriate.
                </div>
                <div className="flex items-center gap-3 text-sm text-white/80">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  Role-specific technical knowledge and experience.
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.2} className="relative">
            <div className="site-panel p-8 relative overflow-hidden border border-blue-500/10 bg-[#040507]/40 backdrop-blur-md rounded-3xl">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              <h3 className="text-sm font-bold text-white mb-6 uppercase tracking-wider font-mono text-blue-400 border-b border-white/5 pb-3">
                // ROLE AND APPLICATION INFORMATION
              </h3>
              <p className="text-xs font-mono text-white/70 leading-relaxed mb-6">
                Role requirements are defined in each published vacancy. IFXTrades does not claim an active hiring mandate beyond the positions shown on this page.
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full border border-white/10 overflow-hidden bg-white/5 flex items-center justify-center text-xs font-bold text-blue-400 font-mono">
                  DESK
                </div>
                <div>
                  <div className="text-xs font-bold text-white">IFXTrades hiring</div>
                  <div className="text-[10px] text-[#849396] font-mono">Careers team</div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Priority Talent Categories */}
        <section id="active-roles" className="space-y-12 scroll-mt-24">
          <Reveal>
            <div className="text-center space-y-4">
              <div className="text-xs font-bold text-blue-400 uppercase tracking-widest font-mono">
                PUBLISHED OPENINGS
              </div>
              <h2 className="text-3xl font-bold text-white tracking-tight">
                Current vacancies
              </h2>
              <p className="text-[#8A9AAB] max-w-2xl mx-auto">
                Only roles marked active in the IFXTrades careers records are displayed here.
              </p>
            </div>
          </Reveal>

          {loadingPositions ? (
            <div className="grid gap-6 md:grid-cols-2">
              {[1, 2].map((k) => (
                <div key={k} className="h-64 rounded-3xl bg-white/5 border border-white/5 animate-pulse" />
              ))}
            </div>
          ) : positions.length === 0 ? (
            <div className="text-center py-12 rounded-3xl border border-white/5 bg-white/[0.01]">
              <p className="text-[#849396] text-xs font-mono uppercase tracking-widest">No active positions registered in database.</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {positions.map((pos, index) => (
                <Reveal key={pos.id} delay={index * 0.08} className="site-panel p-6 bg-[#040506]/80 hover:border-blue-500/20 border border-white/5 rounded-3xl transition-all duration-300">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <h3 className="mt-6 text-lg font-bold text-white tracking-tight">{pos.title}</h3>
                  <div className="text-[10px] text-cyan-400 font-mono uppercase tracking-wider mt-1">{pos.department}</div>
                  <p className="mt-4 text-xs text-[#8A9AAB] leading-relaxed font-light">{pos.description}</p>
                  
                  {Array.isArray(pos.requirements) && pos.requirements.length > 0 && (
                    <div className="mt-4 space-y-1">
                      <span className="text-[9px] uppercase tracking-widest text-[#849396] font-mono">Core Metrics</span>
                      <ul className="list-disc pl-4 text-[10px] text-white/50 space-y-0.5">
                        {pos.requirements.slice(0, 3).map((req: string, rIdx: number) => (
                          <li key={rIdx}>{req}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-6 border-t border-white/5 pt-4 flex justify-between items-center">
                    <div>
                      <div className="text-[9px] uppercase tracking-widest text-[#849396] font-mono">Location</div>
                      <div className="text-xs font-semibold text-white mt-0.5">{pos.location}</div>
                    </div>
                    <button 
                      onClick={() => {
                        setSelectedPositionId(pos.id);
                        document.getElementById("vetting-form")?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-mono text-[9px] uppercase tracking-widest font-black transition-all active:scale-95"
                    >
                      Apply Now
                    </button>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </section>

        {/* Interactive Vetting Form Section */}
        <section id="vetting-form" className="scroll-mt-24">
          <Reveal className="site-panel p-8 md:p-12 relative overflow-hidden bg-gradient-to-b from-[#05070a]/90 to-[#020305]/95 border border-blue-500/15 rounded-3xl shadow-2xl">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-500/[0.02] rounded-full blur-3xl pointer-events-none" />
            
            <div className="max-w-3xl mx-auto">
              <div className="text-center space-y-4 mb-10">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-blue-500/20 bg-blue-500/5 text-blue-400 text-[10px] font-black uppercase tracking-widest font-mono">
                  SECURE INTERNAL CAREERS INGRESS // DESK VETTING
                </span>
                <h2 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
                  IFX Quant Desk Application
                </h2>
                <p className="text-white/40 text-sm max-w-xl mx-auto leading-relaxed">
                  Submit your credentials. We recruit continuously every month and day as our quantitative requirements expand.
                </p>
              </div>

              {submitSuccess ? (
                <div className="text-center py-12 px-6 rounded-2xl bg-blue-500/[0.02] border border-blue-500/20 max-w-2xl mx-auto">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 mx-auto mb-6">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2 uppercase tracking-wide">
                    Application Document Ingested
                  </h3>
                  <p className="text-white/60 text-sm leading-relaxed max-w-md mx-auto mb-8">
                    Your details and CV have been uploaded to our secure database records. Our vetting committee will evaluate your track record.
                  </p>
                  <div className="bg-black/40 border border-white/5 p-4 rounded-xl font-mono text-xs max-w-xs mx-auto">
                    <div className="text-[#849396] uppercase tracking-wider mb-1">Application ID</div>
                    <div className="text-blue-400 font-bold tracking-widest">{trackingId}</div>
                  </div>
                  <button
                    onClick={() => setSubmitSuccess(false)}
                    className="mt-8 text-xs text-white/40 hover:text-white uppercase tracking-widest transition-colors font-mono underline"
                  >
                    Submit another application
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {submitError && (
                    <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-mono">
                      <AlertCircle className="h-5 w-5 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        Full Legal Name *
                      </label>
                      <input
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleInputChange}
                        required
                        placeholder="e.g. Lawrence Vance"
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        Secure Contact Email *
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        required
                        placeholder="e.g. vance@quantres.net"
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        Contact Number
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="e.g. +1 (555) 019-2834"
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        Select Target Role *
                      </label>
                      <select
                        name="positionId"
                        value={selectedPositionId}
                        onChange={(e) => setSelectedPositionId(e.target.value)}
                        required
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white focus:outline-none transition-colors appearance-none"
                        style={{ backgroundImage: 'url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 20 20\'%3E%3Cpath stroke=\'%23BAC9CC\' stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'1.5\' d=\'M6 8l4 4 4-4\'/%3E%3C/svg%3E")', backgroundPosition: 'right 1rem center', backgroundSize: '1.25rem', backgroundRepeat: 'no-repeat' }}
                      >
                        <option value="">-- Choose Position --</option>
                        {positions.map((pos) => (
                          <option key={pos.id} value={pos.id}>{pos.title} ({pos.location})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-6 text-slate-400">Please do not include identity documents, account credentials or sensitive personal information. A portfolio link is optional; use it only if it is appropriate for your application.</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        GitHub / Portfolio URI (Optional)
                      </label>
                      <input
                        type="url"
                        name="portfolioLink"
                        value={formData.portfolioLink}
                        onChange={handleInputChange}
                        placeholder="e.g. https://github.com/quant-architect"
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                        Engagement Category
                      </label>
                      <select
                        name="engagementType"
                        value={formData.engagementType}
                        onChange={handleInputChange}
                        className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white focus:outline-none transition-colors appearance-none"
                        style={{ backgroundImage: 'url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 20 20\'%3E%3Cpath stroke=\'%23BAC9CC\' stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'1.5\' d=\'M6 8l4 4 4-4\'/%3E%3C/svg%3E")', backgroundPosition: 'right 1rem center', backgroundSize: '1.25rem', backgroundRepeat: 'no-repeat' }}
                      >
                        <option value="Core Quant Team Member">Core Quant Team Member</option>
                        <option value="Contract Developer">Contract Developer</option>
                        <option value="Systematic Infrastructure Intern">Systematic Infrastructure Intern</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-black text-white/60 uppercase tracking-widest font-mono">
                      Cover Letter / Sourcing Summary *
                    </label>
                    <textarea
                      name="trackRecord"
                      value={formData.trackRecord}
                      onChange={handleInputChange}
                      required
                      rows={5}
                      placeholder="Outline your quantitative backtests, C++/Rust low-latency coding experience, or technical highlights..."
                      className="w-full bg-[#090b0e] border border-white/10 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none transition-colors resize-none"
                    />
                  </div>

                  <div className="pt-4">
                    <EliteButton
                      type="submit"
                      disabled={isSubmitting}
                      isLoading={isSubmitting}
                      variant="elite"
                      size="lg"
                      fluid
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Submit application
                    </EliteButton>
                  </div>
                </form>
              )}
            </div>
          </Reveal>
        </section>
      </div>
    </div>
  );
};
