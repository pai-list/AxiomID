"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useLanguage } from "../context/language-context";
import { pickLocale } from "@/i18n";
import { useWallet } from "../context/wallet-context";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Trophy, Search, ChevronDown, Rocket } from "lucide-react";
import TopThreeCards from "@/components/ui/TopThreeCards";
import { getTierColor, Tier } from "@/lib/tiers";
import { LeaderboardSkeleton } from "@/components/skeletons/LeaderboardSkeleton";

export const dynamic = 'force-dynamic';


const PAGE_SIZE = 20;

interface LeaderboardUser {
  rank: number;
  id: string;
  piUsername?: string | null;
  walletAddress: string;
  tier: string;
  xp: number;
  trustScore: number;
  stampsCount: number;
  createdAt: string;
}

const TIER_FILTERS_EN = ["All", "Sovereign", "Validator", "Citizen", "Visitor"];
const TIER_FILTERS_AR = ["الكل", "سيادي", "مدقق", "مواطن", "زائر"];
const TIER_FILTERS_ZH = ["全部", "主权", "验证者", "公民", "访客"];
const TIER_FILTERS_HI = ["सभी", "संप्रभु", "सत्यापनकर्ता", "नागरिक", "आगंतुक"];

export default function LeaderboardPage() {
  const { language } = useLanguage();
  const { user } = useWallet();
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("All");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const tierLabels = pickLocale(language, {
    en: TIER_FILTERS_EN,
    ar: TIER_FILTERS_AR,
    zh: TIER_FILTERS_ZH,
    hi: TIER_FILTERS_HI,
  });

  const { data: users = [], isLoading, error, refetch } = useQuery<LeaderboardUser[]>({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const res = await fetch("/api/leaderboard");
      if (!res.ok) throw new Error("Failed to load leaderboard");
      const json = await res.json();
      return Array.isArray(json?.leaderboard) ? json.leaderboard : [];
    },
  });

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    const usernameMatch = u.piUsername?.toLowerCase().includes(q);
    const walletMatch = u.walletAddress.toLowerCase().includes(q);
    const tierMatch = tierFilter === "All" || u.tier === tierFilter;
    return (usernameMatch || walletMatch) && tierMatch;
  });

  const allDemoUsers = users.length > 0 && users.every((u) => u.xp === 0 && !u.piUsername);
  const topThree = users.slice(0, 3);
  const allTableUsers = filteredUsers.filter((u) => u.rank > 3 || search !== "");
  const tableUsers = allTableUsers.slice(0, visibleCount);
  const hasMore = visibleCount < allTableUsers.length;


  return (
    <main className="min-h-screen bg-grid relative pb-20">
      <div className="scanline" />

      <Header showBack />

      {/* Hero Banner */}
      <div className="max-w-4xl mx-auto px-4 mt-6 relative z-10 text-center">
        <span className="stitch-badge">GLOBAL STANDINGS</span>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white mt-3 flex items-center justify-center gap-2">
          <Trophy className="w-6 h-6 text-amber-400" />
          {pickLocale(language, {
            en: "Sovereign Leaderboard",
            ar: "لوحة الصدارة العامة",
            zh: "主权排行榜",
            hi: "संप्रभु लीडरबोर्ड",
          })}
        </h1>
        <p className="text-xs sm:text-sm text-faint mt-1 max-w-xl mx-auto leading-relaxed">
          Pioneers sorted by global Experience Points (XP) earned from social verifications, transaction validation activity, and oracle stamp binding.
        </p>
      </div>

      {/* Your Rank Sticky Bar */}
      {user && !isLoading && users.length > 0 && (() => {
        const myRank = users.find((u) => u.id === user.id);
        if (!myRank) return null;
        const nextUser = users.find((u) => u.rank === myRank.rank - 1);
        const xpToNext = nextUser ? nextUser.xp - myRank.xp : 0;
        return (
          <div className="max-w-4xl mx-auto px-4 mt-4 relative z-20">
            <div className="sticky top-16 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 backdrop-blur-sm flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center text-xs font-mono font-bold text-emerald-400">
                  #{myRank.rank}
                </span>
                <span className="text-xs font-mono text-emerald-300 font-semibold">
                  {pickLocale(language, { en: "Your Rank", ar: "مرتبتك", zh: "您的排名", hi: "आपकी रैंक" })}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-400/80">
                <span>{myRank.xp.toLocaleString()} XP</span>
                {xpToNext > 0 && (
                  <span className="text-emerald-400/70">
                    • {xpToNext.toLocaleString()} XP{" "}
                    {pickLocale(language, { en: "to next rank", ar: "للمرتبة التالية", zh: "距离下一名", hi: "अगली रैंक के लिए" })}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {error && (
        <div className="max-w-4xl mx-auto px-4 mt-10 relative z-10">
          <div className="glass-card p-12 text-center">
            <p className="text-sm text-red-400 mb-4">Failed to load leaderboard</p>
            <button onClick={() => refetch()} className="text-xs font-mono text-electric-blue hover:underline focus:outline-none focus:ring-2 focus:ring-electric-blue/50 focus:ring-offset-2 focus:ring-offset-[#0a0b0f] rounded transition-all">
              {pickLocale(language, { en: "Retry", ar: "إعادة المحاولة", zh: "重试", hi: "पुनः प्रयास करें" })}
            </button>
          </div>
        </div>
      )}

      {!error && isLoading ? (
        <div className="max-w-4xl mx-auto px-4 mt-10">
          <LeaderboardSkeleton />
        </div>
      ) : error ? null : users.length === 0 ? (
        <div className="max-w-4xl mx-auto px-4 mt-10 relative z-10">
          <div className="glass-card p-12 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-bl from-amber-500/10 to-transparent rounded-full blur-3xl opacity-60 pointer-events-none" />
            <div className="w-16 h-16 rounded-2xl glass-card flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">
              {pickLocale(language, {
                en: "Be the First Sovereign",
                ar: "كن السيادي الأول",
                zh: "成为首位主权者",
                hi: "पहले संप्रभु बनें",
              })}
            </h2>
            <p className="text-sm text-faint max-w-md mx-auto mb-6">
              {pickLocale(language, {
                en: "The leaderboard is empty. Connect your wallet and start earning XP to claim the #1 spot and become the first Sovereign.",
                ar: "لوحة الصدارة فارغة. اربط محفظتك وابدأ في كسب نقاط الخبرة لاحتلال المرتبة الأولى وتصبح السيادي الأول.",
                zh: "排行榜暂无记录。连接您的钱包并开始赚取 XP，抢占 #1 成为首位主权者。",
                hi: "लीडरबोर्ड खाली है। अपना वॉलेट जोड़ें और #1 स्थान पाने के लिए XP कमाना शुरू करें।",
              })}
            </p>
            <Link href="/dashboard" className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 transition-all">
              {pickLocale(language, { en: "Launch App", ar: "ابدأ الآن", zh: "启动应用", hi: "ऐप शुरू करें" })}
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto px-4 mt-8 relative z-10 space-y-8">

          {allDemoUsers && (
            <div className="px-4 py-3 rounded-xl border border-amber-500/20 bg-amber-500/10 backdrop-blur-sm text-center">
              <p className="text-xs font-mono text-amber-300 flex items-center justify-center gap-2">
                <Rocket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {pickLocale(language, {
                    en: "AxiomID is in beta — be the first pioneer to claim your passport.",
                    ar: "AxiomID في مرحلة البيتا — كن أول رائد يحصل على جواز سفره.",
                    zh: "AxiomID 处于测试阶段 — 成为首位认领护照的先锋。",
                    hi: "AxiomID बीटा में है — अपना पासपोर्ट लेने वाले पहले पायनियर बनें।",
                  })}
                </span>
              </p>
            </div>
          )}

          {/* Top Three Cards Podium (Only show if search is empty to maintain clean UI) */}
          {search === "" && topThree.length > 0 && (
            <TopThreeCards users={topThree} />
          )}

          {/* Search bar */}
          <div className="relative max-w-md mx-auto">
            <Search className="w-4 h-4 text-faint absolute start-3.5 top-3.5" aria-hidden="true" />
            <input
              type="text"
              placeholder={pickLocale(language, {
                en: "Search handle or address...",
                ar: "ابحث عن اسم مستخدم أو عنوان...",
                zh: "搜索用户名或地址...",
                hi: "हैंडल या पता खोजें...",
              })}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full glass-card border border-white/[0.06] rounded-xl py-3 ps-10 pe-4 text-xs text-white font-mono placeholder-zinc-400 focus:outline-none focus:border-electric-blue/30 transition-colors"
            />
          </div>

          {/* Tier Filter Tabs */}
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {tierLabels.map((tier, i) => (
              <button
                key={TIER_FILTERS_EN[i]}
                type="button"
                onClick={() => setTierFilter(TIER_FILTERS_EN[i])}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue ${
                  tierFilter === TIER_FILTERS_EN[i]
                    ? "bg-electric-blue/20 text-electric-blue border border-electric-blue/30"
                    : "text-faint border border-white/[0.04] hover:border-white/[0.08] hover:text-subtle"
                }`}
              >
                {tier}
              </button>
            ))}
          </div>

          {/* Remaining Ranks Table */}
          <div className="bento-card overflow-hidden border border-glass bg-surface-deep/80">
            <div className="p-4 border-b border-glass bg-white/[0.01] flex justify-between items-center text-[10px] font-mono text-faint">
              <span>{pickLocale(language, { en: "PIONEER REGISTRY", ar: "سجل رواد البروتوكول", zh: "先锋注册表", hi: "पायनियर रजिस्ट्री" })}</span>
              <span>{tableUsers.length} {pickLocale(language, { en: "FOUND", ar: "وجد", zh: "条结果", hi: "मिले" })}</span>
            </div>
            
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-start font-mono text-xs select-none">
                <thead>
                  <tr className="border-b border-glass text-[10px] text-faint bg-white/[0.005]">
                    <th className="py-3 px-4 text-center w-12">#</th>
                    <th className="py-3 px-4">{pickLocale(language, { en: "PIONEER", ar: "الرائد", zh: "先锋", hi: "पायनियर" })}</th>
                    <th className="py-3 px-4 text-center">{pickLocale(language, { en: "TIER", ar: "الطبقة", zh: "等级", hi: "स्तर" })}</th>
                    <th className="py-3 px-4 text-center">{pickLocale(language, { en: "STAMPS", ar: "الختم", zh: "印章", hi: "स्टैम्प" })}</th>
                    <th className="py-3 px-4 text-center">{pickLocale(language, { en: "TRUST", ar: "الثقة", zh: "信任", hi: "विश्वास" })}</th>
                    <th className="py-3 px-4 text-end">XP</th>
                    <th className="py-3 px-4 text-end sr-only">{pickLocale(language, { en: "ACTION", ar: "الإجراء", zh: "操作", hi: "कार्य" })}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {tableUsers.map((user) => {
                    const tierColor = getTierColor(user.tier as Tier);
                    const borderColor = tierColor;
                    return (
                      <tr key={user.id} className="group relative hover:bg-white/[0.02] transition-all hover:scale-[1.005] hover:shadow-[0_2px_12px_rgba(0,0,0,0.2)]" style={{ borderLeft: `3px solid ${borderColor}` }}>
                        <td className="py-3 px-4 text-center font-bold text-faint">
                          {user.rank}
                        </td>
                        <td className="py-3 px-4">
                          <Link 
                            href={`/passport/${user.piUsername || user.walletAddress}`} 
                            className="text-white hover:text-electric-blue transition-colors font-bold"
                          >
                            @{user.piUsername || `${user.walletAddress.slice(0, 8)}...${user.walletAddress.slice(-6)}`}
                          </Link>
                          <span className="text-[9px] text-faint block truncate max-w-[200px] mt-0.5">
                            {user.id}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span 
                            className="px-2 py-0.5 rounded text-[9px] border font-bold uppercase"
                            style={{ color: tierColor, borderColor: `${tierColor}30`, background: `${tierColor}10` }}
                          >
                            {user.tier}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-subtle">
                          {user.stampsCount}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-400">
                          {user.trustScore}%
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-neon-green">
                          {user.xp.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                          <Link
                            href={`/passport/${user.piUsername || user.walletAddress}`}
                            className="text-[9px] font-mono text-electric-blue hover:text-electric-blue/80 transition-colors"
                          >
                            {pickLocale(language, { en: "View Passport", ar: "عرض الجواز", zh: "查看护照", hi: "पासपोर्ट देखें" })} →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {tableUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-400 text-xs">
                        {pickLocale(language, {
                          en: "No pioneers matched query search.",
                          ar: "لا يوجد روّاد مطابقون للبحث",
                          zh: "没有匹配的先锋记录。",
                          hi: "खोज से कोई पायनियर नहीं मिला।",
                        })}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Load More */}
            {hasMore && (
              <div className="p-4 border-t border-glass flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="flex min-h-[40px] items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-mono text-faint border border-glass-hover hover:bg-glass hover:border-white/20 transition-all"
                >
                  {pickLocale(language, { en: "Show 20 more", ar: "عرض 20 المزيد", zh: "加载更多 20 条", hi: "20 और दिखाएँ" })}
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

        </div>
      )}
      <Footer />
    </main>
  );
}
