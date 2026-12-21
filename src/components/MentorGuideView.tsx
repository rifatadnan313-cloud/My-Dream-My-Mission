import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Compass,
  Users,
  MessageCircle,
  Send,
  Loader2,
  RotateCcw,
  Check,
  Clock,
  CalendarCheck,
  UserCheck,
  Sparkles,
  AlertCircle,
  Target
} from 'lucide-react';
import {
  ROADMAP_PHASES,
  DAILY_ROUTINE_BLOCKS,
  WEEKLY_REVIEW_ITEMS,
  DEFAULT_MENTOR_SLOTS,
  QUICK_GUIDE_PROMPTS,
  type SavedMentorInfo
} from '../data/mentorGuide';

interface GoalItem {
  id: string;
  text: string;
}

interface SectionSummary {
  id: string;
  title: string;
  shortName: string;
  goals: GoalItem[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface MentorGuideViewProps {
  onBack: () => void;
  onJumpToSection: (sectionId: string) => void;
  sections: SectionSummary[];
  checkedState: Record<string, boolean>;
  goalProgress: Record<string, number>;
  overallPercent: number;
  totalGoalsCount: number;
  doneGoalsCount: number;
  currentTheme: 'classic-bw' | 'emerald-pearl' | 'midnight';
  cardBg: string;
  inputBg: string;
  accentBtn: string;
  secondaryBtn: string;
  progressBarBg: string;
  progressBarFill: string;
}

type GuideTab = 'guide' | 'roadmap' | 'mentors';

const toBengaliNumber = (num: number | string): string => {
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/[0-9]/g, (d) => bnDigits[parseInt(d, 10)]);
};

const STORAGE_CHAT_KEY = 'mdmm-mentor-chat';
const STORAGE_MENTORS_KEY = 'mdmm-mentor-directory';
const STORAGE_WEEKLY_KEY = 'mdmm-weekly-review';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'আসসালামু আলাইকুম। আমি আপনার ব্যক্তিগত লক্ষ্য-গাইড। আপনার ৭টি মূল লক্ষ্য ও বর্তমান অগ্রগতি সামনে রেখে আমি ধাপে ধাপে শুরু করা, রুটিন সাজানো এবং যোগ্য উস্তাদ বা মেন্টর খুঁজে নেওয়ার বিষয়ে সাহায্য করতে পারি। আজ কোন বিষয়টি নিয়ে শুরু করতে চান?'
};

export const MentorGuideView: React.FC<MentorGuideViewProps> = ({
  onBack,
  onJumpToSection,
  sections,
  checkedState,
  goalProgress,
  overallPercent,
  totalGoalsCount,
  doneGoalsCount,
  currentTheme,
  cardBg,
  inputBg,
  accentBtn,
  secondaryBtn,
  progressBarBg,
  progressBarFill
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('guide');
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [mentorMap, setMentorMap] = useState<Record<string, SavedMentorInfo>>({});
  const [weeklyChecks, setWeeklyChecks] = useState<Record<string, boolean>>({});

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedChat = localStorage.getItem(STORAGE_CHAT_KEY);
      if (savedChat) {
        const parsed = JSON.parse(savedChat);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
      const savedMentors = localStorage.getItem(STORAGE_MENTORS_KEY);
      if (savedMentors) {
        const parsed = JSON.parse(savedMentors);
        if (parsed && typeof parsed === 'object') {
          setMentorMap(parsed);
        }
      }
      const savedWeekly = localStorage.getItem(STORAGE_WEEKLY_KEY);
      if (savedWeekly) {
        const parsed = JSON.parse(savedWeekly);
        if (parsed && typeof parsed === 'object') {
          setWeeklyChecks(parsed);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'guide') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab, isSending]);

  const saveMessages = (next: ChatMessage[]) => {
    setMessages(next);
    try {
      localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(next.slice(-30)));
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateMentor = (id: string, field: keyof SavedMentorInfo, value: string) => {
    setMentorMap((prev) => {
      const existing = prev[id] || { name: '', contact: '', schedule: '', nextStep: '' };
      const next = {
        ...prev,
        [id]: { ...existing, [field]: value }
      };
      try {
        localStorage.setItem(STORAGE_MENTORS_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  const toggleWeeklyCheck = (id: string) => {
    setWeeklyChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_WEEKLY_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  const resetWeeklyChecks = () => {
    setWeeklyChecks({});
    try {
      localStorage.removeItem(STORAGE_WEEKLY_KEY);
    } catch (e) {
      console.error(e);
    }
  };

  const getSectionStats = (sec: SectionSummary) => {
    const total = sec.goals.length;
    const done = sec.goals.filter((g) => checkedState[g.id]).length;
    const sum = sec.goals.reduce(
      (acc, g) => acc + (goalProgress[g.id] ?? (checkedState[g.id] ? 100 : 0)),
      0
    );
    const percent = total > 0 ? Math.round(sum / total) : 0;
    return { total, done, percent };
  };

  const handleSendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? inputText).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text
    };

    const nextMessages = [...messages, userMsg];
    saveMessages(nextMessages);
    setInputText('');
    setChatError(null);
    setIsSending(true);

    try {
      const sectionsPayload = sections.map((sec) => {
        const { total, done, percent } = getSectionStats(sec);
        const pending = sec.goals
          .filter((g) => !checkedState[g.id])
          .slice(0, 3)
          .map((g) => g.text);

        return {
          title: sec.title,
          shortName: sec.shortName,
          percent,
          doneCount: done,
          totalCount: total,
          samplePendingGoals: pending
        };
      });

      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const response = await fetch('/api/mentor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          overallPercent,
          totalGoals: totalGoalsCount,
          doneGoals: doneGoalsCount,
          sections: sectionsPayload
        })
      });

      const rawText = await response.text();
      let data: { reply?: string; error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error('এই মুহূর্তে সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
      }

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'গাইডের উত্তর আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply
      };
      saveMessages([...nextMessages, assistantMsg]);
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।';
      setChatError(errMsg);
    } finally {
      setIsSending(false);
    }
  };

  const handleResetChat = () => {
    saveMessages([WELCOME_MESSAGE]);
    setChatError(null);
  };

  const isMidnight = currentTheme === 'midnight';
  const isEmerald = currentTheme === 'emerald-pearl';

  const subtleSurface = isMidnight
    ? 'bg-slate-900/70 border-slate-700/80'
    : isEmerald
    ? 'bg-emerald-50/40 border-emerald-900/10'
    : 'bg-neutral-50 border-neutral-200';

  const userBubbleClass = isMidnight
    ? 'bg-sky-500 text-slate-950'
    : isEmerald
    ? 'bg-emerald-700 text-white'
    : 'bg-neutral-900 text-white';

  const assistantBubbleClass = isMidnight
    ? 'bg-slate-800/90 text-slate-100 border border-slate-700/90'
    : isEmerald
    ? 'bg-white text-slate-800 border border-emerald-900/12 shadow-xs'
    : 'bg-neutral-100 text-neutral-900 border border-neutral-200';

  const activeTabBtnClass = isMidnight
    ? 'bg-sky-400 text-slate-950 font-bold shadow-xs'
    : isEmerald
    ? 'bg-emerald-700 text-white font-bold shadow-xs'
    : 'bg-neutral-900 text-white font-bold shadow-xs';

  const assignedMentorsCount = DEFAULT_MENTOR_SLOTS.filter(
    (s) => (mentorMap[s.id]?.name || '').trim().length > 0
  ).length;

  const weeklyDoneCount = WEEKLY_REVIEW_ITEMS.filter((w) => !!weeklyChecks[w.id]).length;

  return (
    <div className="min-h-[calc(100vh-68px)] flex flex-col font-sans animate-fadeIn">
      {/* Full-Width Page Sub-Header Bar */}
      <div className={`border-b border-current/10 ${cardBg}`}>
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className={`${secondaryBtn} px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
              title="লক্ষ্য-রূপরেখায় ফিরে যান"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">মূল পাতা</span>
            </button>

            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2 truncate">
                <Compass size={20} className={isEmerald ? 'text-emerald-600' : isMidnight ? 'text-sky-400' : 'opacity-80'} />
                <span>গাইড ও মেন্টর</span>
              </h1>
              <p className="text-[11px] sm:text-xs opacity-65 truncate">
                বাস্তব দিকনির্দেশনা, রোডম্যাপ ও ক্ষেত্রভিত্তিক মেন্টর পরিচালনা
              </p>
            </div>
          </div>

          {/* Clean Full-Width Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-current/5 border border-current/10 text-xs w-full md:w-auto md:min-w-[380px]">
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'guide' ? activeTabBtnClass : 'opacity-75 hover:opacity-100 hover:bg-current/5'
              }`}
            >
              <MessageCircle size={14} className="shrink-0" />
              <span className="truncate">ব্যক্তিগত গাইড</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'roadmap' ? activeTabBtnClass : 'opacity-75 hover:opacity-100 hover:bg-current/5'
              }`}
            >
              <Compass size={14} className="shrink-0" />
              <span className="truncate">বাস্তব রোডম্যাপ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mentors')}
              className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'mentors' ? activeTabBtnClass : 'opacity-75 hover:opacity-100 hover:bg-current/5'
              }`}
            >
              <Users size={14} className="shrink-0" />
              <span className="truncate">
                মেন্টর ({toBengaliNumber(assignedMentorsCount)}/{toBengaliNumber(DEFAULT_MENTOR_SLOTS.length)})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Full-Page Workspace */}
      {activeTab === 'guide' && (
        <div className="flex-1 max-w-[1180px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          {/* Spacious Chat Interface */}
          <div className={`flex flex-col rounded-2xl border overflow-hidden shadow-xs min-h-[70vh] lg:h-[calc(100vh-195px)] ${cardBg}`}>
            {/* Chat Bar */}
            <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-current/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${accentBtn}`}>
                  <Sparkles size={15} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold truncate">ব্যক্তিগত লক্ষ্য-গাইড</div>
                  <div className="text-[10px] sm:text-[11px] opacity-65 truncate">
                    আপনার {toBengaliNumber(sections.length)}টি মূল লক্ষ্য ও অগ্রগতি ({toBengaliNumber(overallPercent)}%) সামনে রেখে উত্তর দেয়
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetChat}
                className="inline-flex items-center gap-1.5 text-xs opacity-70 hover:opacity-100 px-2.5 py-1.5 rounded-lg hover:bg-current/5 transition-colors cursor-pointer shrink-0"
                title="নতুন কথোপকথন শুরু করুন"
              >
                <RotateCcw size={13} />
                <span className="hidden xs:inline">নতুন চ্যাট</span>
              </button>
            </div>

            {/* Mobile Compact Progress Strip */}
            <div className="lg:hidden shrink-0 px-4 py-2 border-b border-current/10 flex items-center gap-2.5 text-[11px] bg-current/[0.02]">
              <span className="opacity-70 shrink-0">অগ্রগতি:</span>
              <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${progressBarBg}`}>
                <div className={`h-full rounded-full ${progressBarFill}`} style={{ width: `${overallPercent}%` }} />
              </div>
              <span className="font-bold tabular-nums shrink-0">{toBengaliNumber(overallPercent)}%</span>
            </div>

            {/* Messages Area */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 sm:px-5 py-3.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? `${userBubbleClass} rounded-br-sm`
                        : `${assistantBubbleClass} rounded-bl-sm`
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-65 mb-1.5">
                        <Sparkles size={12} />
                        <span>লক্ষ্য-গাইড</span>
                      </div>
                    )}
                    {msg.text}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="flex justify-start">
                  <div className={`rounded-2xl rounded-bl-sm px-4 py-3 text-xs sm:text-sm flex items-center gap-2.5 ${assistantBubbleClass}`}>
                    <Loader2 size={15} className="animate-spin" />
                    <span>আপনার লক্ষ্য অনুযায়ী পরামর্শ তৈরি হচ্ছে…</span>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs sm:text-sm flex items-start gap-2.5">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{chatError}</span>
                </div>
              )}

              {messages.length <= 1 && !isSending && (
                <div className="pt-3 space-y-2.5">
                  <div className="text-xs font-semibold opacity-60">যেকোনো একটি প্রশ্ন দিয়ে শুরু করতে পারেন:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {QUICK_GUIDE_PROMPTS.map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(q)}
                        className={`text-left text-xs sm:text-[13px] px-4 py-3 rounded-xl border transition-all cursor-pointer hover:border-current/40 leading-relaxed ${subtleSurface}`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Bottom Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="shrink-0 px-4 sm:px-6 py-4 border-t border-current/10 flex items-end gap-2.5 bg-current/[0.015]"
            >
              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="আপনার লক্ষ্য, দৈনিক রুটিন বা মেন্টর নিয়ে প্রশ্ন লিখুন…"
                className={`flex-1 min-w-0 max-h-32 resize-none px-4 py-3 border rounded-xl text-xs sm:text-sm focus:outline-none focus:border-current ${inputBg}`}
              />
              <button
                type="submit"
                disabled={isSending || !inputText.trim()}
                className={`${accentBtn} disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all`}
              >
                {isSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                <span>পাঠান</span>
              </button>
            </form>
          </div>

          {/* Desktop Live Context Sidebar */}
          <aside className="hidden lg:flex flex-col gap-4 lg:h-[calc(100vh-195px)] lg:overflow-y-auto pr-0.5">
            <div className={`p-5 rounded-2xl border space-y-3 shadow-xs ${cardBg}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold opacity-80 flex items-center gap-1.5">
                  <Target size={14} />
                  <span>সামগ্রিক অগ্রগতি</span>
                </span>
                <span className="text-base font-bold tabular-nums">{toBengaliNumber(overallPercent)}%</span>
              </div>
              <div className={`h-2.5 rounded-full overflow-hidden ${progressBarBg}`}>
                <div className={`h-full rounded-full transition-all duration-300 ${progressBarFill}`} style={{ width: `${overallPercent}%` }} />
              </div>
              <div className="text-[11px] opacity-65">
                মোট {toBengaliNumber(totalGoalsCount)}টি ধাপের মধ্যে {toBengaliNumber(doneGoalsCount)}টি সম্পন্ন
              </div>
            </div>

            <div className={`p-5 rounded-2xl border space-y-3 shadow-xs ${cardBg}`}>
              <div className="text-xs font-bold opacity-80">বিভাগভিত্তিক অবস্থা</div>
              <div className="space-y-3">
                {sections.map((sec) => {
                  const { percent } = getSectionStats(sec);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => onJumpToSection(sec.id)}
                      className="w-full text-left group cursor-pointer space-y-1"
                      title="এই লক্ষ্যক্ষেত্রে ফিরে যান"
                    >
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="truncate group-hover:underline opacity-85">{sec.shortName || sec.title}</span>
                        <span className="font-semibold tabular-nums opacity-75 shrink-0">{toBengaliNumber(percent)}%</span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${progressBarBg}`}>
                        <div className={`h-full rounded-full transition-all duration-300 ${progressBarFill}`} style={{ width: `${percent}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`p-5 rounded-2xl border space-y-2.5 shadow-xs ${cardBg}`}>
              <div className="text-xs font-bold opacity-80">দ্রুত নেভিগেশন</div>
              <button
                type="button"
                onClick={() => setActiveTab('roadmap')}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer hover:border-current/35 transition-colors ${subtleSurface}`}
              >
                <span>৩ ধাপের বাস্তব রোডম্যাপ</span>
                <Compass size={14} className="opacity-70" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mentors')}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer hover:border-current/35 transition-colors ${subtleSurface}`}
              >
                <span>আমার মেন্টর ({toBengaliNumber(assignedMentorsCount)}/{toBengaliNumber(DEFAULT_MENTOR_SLOTS.length)})</span>
                <Users size={14} className="opacity-70" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {activeTab === 'roadmap' && (
        <div className="max-w-[1180px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold">বাস্তব জীবনে শুরু ও শেষ করার ৩ ধাপ</h2>
              <p className="text-xs sm:text-sm opacity-70 mt-1">
                সবগুলো লক্ষ্য একসাথে চাপিয়ে না নিয়ে এই ক্রমে এগোলে ক্লান্তি ছাড়াই ধারাবাহিক অগ্রগতি পাবেন।
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {ROADMAP_PHASES.map((phase) => (
                <div key={phase.id} className={`p-5 sm:p-6 rounded-2xl border shadow-xs flex flex-col gap-3.5 ${cardBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold px-3 py-1 rounded-lg ${accentBtn}`}>
                      {phase.badge}
                    </span>
                    <span className="text-xs opacity-65 font-medium">{phase.duration}</span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold">{phase.title}</h3>
                    <p className="text-xs opacity-75 mt-1">{phase.focus}</p>
                  </div>
                  <ul className="space-y-2 pt-1 flex-1">
                    {phase.steps.map((step, sIdx) => (
                      <li key={sIdx} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current/55 shrink-0" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-3 border-t border-current/10 text-xs opacity-80 leading-relaxed">
                    <strong>কে সাহায্য করবেন:</strong> {phase.whoHelps}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
            {/* Daily Routine */}
            <div className={`p-5 sm:p-6 rounded-2xl border shadow-xs space-y-4 ${cardBg}`}>
              <div className="flex items-center gap-2">
                <Clock size={18} className="opacity-80" />
                <h2 className="text-base sm:text-lg font-bold">নমুনা দৈনিক সময়-বিভাজন</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DAILY_ROUTINE_BLOCKS.map((block) => (
                  <div key={block.id} className={`p-4 rounded-xl border space-y-1.5 ${subtleSurface}`}>
                    <div className="text-[11px] font-bold opacity-65">{block.time}</div>
                    <div className="text-sm font-semibold">{block.activity}</div>
                    <p className="text-xs opacity-75 leading-relaxed">{block.tip}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Weekly Friday Review */}
            <div className={`p-5 sm:p-6 rounded-2xl border shadow-xs space-y-4 ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarCheck size={18} className="opacity-80" />
                  <h2 className="text-base sm:text-lg font-bold">
                    সাপ্তাহিক পর্যালোচনা ({toBengaliNumber(weeklyDoneCount)}/{toBengaliNumber(WEEKLY_REVIEW_ITEMS.length)})
                  </h2>
                </div>
                {weeklyDoneCount > 0 && (
                  <button
                    type="button"
                    onClick={resetWeeklyChecks}
                    className="text-xs opacity-65 hover:opacity-100 cursor-pointer"
                  >
                    নতুন সপ্তাহ
                  </button>
                )}
              </div>
              <ul className="space-y-3">
                {WEEKLY_REVIEW_ITEMS.map((item) => {
                  const done = !!weeklyChecks[item.id];
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleWeeklyCheck(item.id)}
                        className={`w-full p-3 rounded-xl border flex items-start gap-3 text-left text-xs sm:text-[13px] leading-relaxed cursor-pointer transition-colors ${subtleSurface}`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            done
                              ? isEmerald
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : isMidnight
                                ? 'bg-sky-400 border-sky-400 text-slate-950'
                                : 'bg-neutral-900 border-neutral-900 text-white'
                              : 'border-current/35'
                          }`}
                        >
                          {done && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className={done ? 'line-through opacity-65' : ''}>{item.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'mentors' && (
        <div className="max-w-[1180px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div className={`p-4 sm:p-5 rounded-2xl border text-xs sm:text-sm leading-relaxed ${subtleSurface}`}>
            <strong>বাস্তব পরামর্শ:</strong> একই ব্যক্তির মধ্যে সব দক্ষতা খোঁজার বদলে প্রতিটি ক্ষেত্রের জন্য আলাদা একজন অভিজ্ঞ উস্তাদ বা মেন্টর যুক্ত করুন। এখানে তাঁদের তথ্য, যোগাযোগের সময় ও পরবর্তী নির্দেশনা সংরক্ষণ করতে পারবেন।
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {DEFAULT_MENTOR_SLOTS.map((slot) => {
              const info = mentorMap[slot.id] || { name: '', contact: '', schedule: '', nextStep: '' };
              const hasMentor = info.name.trim().length > 0;

              return (
                <div key={slot.id} className={`p-5 rounded-2xl border shadow-xs space-y-4 ${cardBg}`}>
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        hasMentor
                          ? isEmerald
                            ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-600'
                            : isMidnight
                            ? 'bg-sky-500/15 border-sky-400/40 text-sky-400'
                            : 'bg-neutral-900/10 border-neutral-500/40'
                          : 'border-current/15 opacity-55'
                      }`}
                    >
                      <UserCheck size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold">{slot.field}</h3>
                      <p className="text-xs opacity-70 mt-0.5 leading-relaxed">
                        খুঁজুন: {slot.idealMentor}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border text-xs opacity-80 leading-relaxed bg-current/[0.025] border-current/10">
                    <strong>প্রথম প্রশ্ন:</strong> “{slot.firstQuestion}”
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold opacity-75 mb-1">মেন্টর / উস্তাদের নাম</label>
                      <input
                        type="text"
                        value={info.name}
                        onChange={(e) => handleUpdateMentor(slot.id, 'name', e.target.value)}
                        placeholder="নাম লিখুন…"
                        className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:border-current ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold opacity-75 mb-1">যোগাযোগ / প্রতিষ্ঠান</label>
                      <input
                        type="text"
                        value={info.contact}
                        onChange={(e) => handleUpdateMentor(slot.id, 'contact', e.target.value)}
                        placeholder="ফোন, ইমেইল বা প্রতিষ্ঠান"
                        className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:border-current ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold opacity-75 mb-1">ক্লাস / পরামর্শের সময়</label>
                      <input
                        type="text"
                        value={info.schedule}
                        onChange={(e) => handleUpdateMentor(slot.id, 'schedule', e.target.value)}
                        placeholder="যেমন: প্রতি শুক্রবার সন্ধ্যা"
                        className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:border-current ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold opacity-75 mb-1">পরবর্তী নির্দেশনা / কাজ</label>
                      <input
                        type="text"
                        value={info.nextStep}
                        onChange={(e) => handleUpdateMentor(slot.id, 'nextStep', e.target.value)}
                        placeholder="যেমন: প্রথম অধ্যায় শোনানো"
                        className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:border-current ${inputBg}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
