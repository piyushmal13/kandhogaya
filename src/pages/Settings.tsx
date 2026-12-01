import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Shield, 
  Key, 
  Save, 
  Activity, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  EyeOff
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { supabase } from "../lib/supabase";
import { DashboardLayout } from "@/components/institutional/DashboardLayout";
import { PageMeta } from "@/components/site/PageMeta";
import { EliteButton } from "@/components/ui/Button";

export const Settings = () => {
  const { userProfile, user } = useAuth();
  const { success, error: toastError } = useToast();
  
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.full_name || "");
      setPhone((userProfile as any).phone || "");
      setLocation((userProfile as any).crm_metadata?.location || "");
    }
  }, [userProfile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.id) return;
    
    setSavingProfile(true);
    try {
      const currentCrmMetadata = (userProfile as any).crm_metadata || {};
      const { error } = await supabase
        .from("users")
        .update({
          full_name: fullName,
          phone: phone,
          crm_metadata: {
            ...currentCrmMetadata,
            location: location
          }
        })
        .eq("id", userProfile.id);

      if (error) throw error;
      success("Identity profile updated successfully! Refreshing details...");
      // Reload profile by triggering an event or standard refresh logic
      globalThis.dispatchEvent(new Event("app:login"));
    } catch (err: any) {
      toastError(err.message || "Failed to update profile details.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    if (password !== confirmPassword) {
      toastError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toastError("Password must be at least 6 characters.");
      return;
    }

    setUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      success("Security credentials updated successfully!");
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toastError(err.message || "Failed to update credentials.");
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="pb-24">
        <PageMeta 
          title="Protocol Settings | User Command Center" 
          description="Adjust your security parameters, modify profile credentials, and configure execution nodes."
          path="/settings"
        />

        <div className="max-w-7xl mx-auto px-4">
          
          {/* Header Terminal */}
          <div className="mb-10 border-b border-white/[0.08] pb-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-mono tracking-[0.2em] mb-3 uppercase font-bold">
                  <Shield className="w-3.5 h-3.5" />
                  Desk Credentials &amp; Security
                </div>
                <h1 className="text-3xl md:text-5xl font-bold text-[#F8FAFC] tracking-tight leading-tight">
                  Protocol <span className="text-[#D4AF37]">Settings</span>
                </h1>
                <p className="text-[#CBD5E1] mt-3 max-w-xl text-sm leading-relaxed">
                  Manage personal operator credentials, update password keys, and verify workspace session preferences.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            
            {/* Left Panel: Profile Credentials */}
            <div 
              className="lg:col-span-2 p-6 sm:p-8 bg-[#0E1628] border border-white/[0.12] rounded-2xl space-y-6"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Operator Identity</h2>
                  <p className="text-xs text-[#94A3B8]">Profile metadata synchronized with your Tradebook &amp; Desk sessions</p>
                </div>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Operator Full Name
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        required
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#06080D]/80 px-5 py-3.5 pl-12 text-white outline-none focus:border-[#D4AF37] transition-all font-mono text-sm"
                        placeholder="Operator Name..."
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Verified Contact Email
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        disabled
                        type="email"
                        value={user?.email || ""}
                        className="w-full rounded-xl border border-white/10 bg-[#06080D]/40 px-5 py-3.5 pl-12 text-[#94A3B8] outline-none cursor-not-allowed font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Phone Number
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                        <Phone className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#06080D]/80 px-5 py-3.5 pl-12 text-white outline-none focus:border-[#D4AF37] transition-all font-mono text-sm"
                        placeholder="+1 (555) 000-0000"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Geographic Location
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                        <MapPin className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#06080D]/80 px-5 py-3.5 pl-12 text-white outline-none focus:border-[#D4AF37] transition-all font-mono text-sm"
                        placeholder="e.g. London, UK"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 flex justify-end">
                  <EliteButton
                    variant="premium-gold"
                    glowEffect={true}
                    size="md"
                    disabled={savingProfile}
                    className="px-8 uppercase tracking-wider font-bold text-xs"
                  >
                    {savingProfile ? (
                      <>
                        <Activity className="w-4 h-4 animate-spin mr-2" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Identity
                      </>
                    )}
                  </EliteButton>
                </div>
              </form>
            </div>

            {/* Right Panel: Security Credentials & Node Status */}
            <div className="space-y-6">
              
              {/* Security Credentials Password Form */}
              <div 
                className="p-6 sm:p-8 bg-[#0E1628] border border-white/[0.12] rounded-2xl space-y-6"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center">
                    <Key className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white tracking-tight">Security Keys</h2>
                    <p className="text-xs text-[#94A3B8]">Update account password credentials</p>
                  </div>
                </div>

                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        required
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#06080D]/80 px-4 py-3.5 pr-12 text-white outline-none focus:border-emerald-500/50 transition-all font-mono text-sm"
                        placeholder="Enter new password..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Confirm Password
                    </label>
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#06080D]/80 px-4 py-3.5 text-white outline-none focus:border-emerald-500/50 transition-all font-mono text-sm"
                      placeholder="Confirm password..."
                    />
                  </div>

                  <div className="pt-2">
                    <EliteButton
                      variant="premium-gold"
                      size="md"
                      disabled={updatingPassword || !password}
                      className="w-full uppercase tracking-wider font-bold text-xs"
                    >
                      {updatingPassword ? (
                        <>
                          <Activity className="w-4 h-4 animate-spin mr-2" />
                          Updating Key...
                        </>
                      ) : (
                        "Update Password"
                      )}
                    </EliteButton>
                  </div>
                </form>
              </div>

              {/* priviledges status card */}
              <div 
                className="p-6 sm:p-8 bg-[#0E1628] border border-white/[0.12] rounded-2xl space-y-4"
              >
                <div className="flex items-center gap-3">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">Operator Node Status</span>
                </div>
                <div className="h-[1px] bg-white/10 w-full" />
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                    <span>Role Privilege:</span>
                    <span className="text-white font-bold">{userProfile?.role || "user"}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                    <span>Tier Clearance:</span>
                    <span className={userProfile?.isPro ? "text-emerald-400 font-bold" : "text-[#94A3B8] font-semibold"}>
                      {userProfile?.isPro ? "Pro Entitled" : "Standard"}
                    </span>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};
