import React, { useEffect, useState } from 'react';
import {
  Bell,
  Briefcase,
  Eye,
  EyeOff,
  Home,
  ShieldCheck,
} from 'lucide-react';
import { ApnaBottomBrandingFooter } from '../components/ApnaBottomBrandingFooter';
import { ApnaLogo } from '../components/ApnaLogo';
import { GoalCategoryIcon } from '../components/GoalVisuals';
import { AppStrings } from '../i18n/appStrings';
import {
  DashboardSummary,
  GoalCategory,
  GoalWithProgress,
  SavingsMap,
  UserProfile,
} from '../types/apna';
import {
  calculateCashInHand,
  calculateCombinedAvailableBalance,
  formatGoalProgressPercent,
  HOME_ACTIVE_SAVING_GOAL_IDS,
} from '../utils/calculations';
import {
  formatCurrency,
  formatMaskedCurrency,
  formatSignedCurrency,
} from '../utils/currency';
import { getInitials } from '../utils/crypto';
import { roundFinancialAmount } from '../utils/numberAndDate';

interface HomeScreenProps {
  profile: UserProfile;
  summary: DashboardSummary;
  goals: GoalWithProgress[];
  savingsMaps: SavingsMap[];
  businessBalance: number;
  businessTotalExpenses: number;
  businessEntriesCount: number;
  defaultBalanceVisible?: boolean;
  homeHisabBalance?: number;
  homeHisabTotalExpense?: number;
  homeHisabOverspending?: number;
  hasUnreadReminder: boolean;
  strings: AppStrings;
  onOpenReminders: () => void;
  onOpenProfileDrawer: () => void;
  onOpenGoalDetail: (goalId: string) => void;
  onOpenHomeHisab: () => void;
  onOpenBusiness: () => void;
  onOpenSavingsMap: () => void;
}

interface HomeToolItem {
  id: string;
  title: string;
  isBusiness?: boolean;
  goalId?: string;
  category?: GoalCategory;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  summary,
  goals,
  savingsMaps,
  businessBalance,
  businessTotalExpenses,
  businessEntriesCount,
  defaultBalanceVisible = false,
  homeHisabBalance = 0,
  homeHisabTotalExpense = 0,
  homeHisabOverspending = 0,
  hasUnreadReminder,
  strings,
  onOpenReminders,
  onOpenProfileDrawer,
  onOpenGoalDetail,
  onOpenHomeHisab,
  onOpenBusiness,
  onOpenSavingsMap,
}) => {
  const [balanceVisible, setBalanceVisible] = useState<boolean>(defaultBalanceVisible);
  useEffect(() => {
    setBalanceVisible(defaultBalanceVisible);
  }, [defaultBalanceVisible]);

  const initials = getInitials(profile.name);

  // Saving Money and Expense are 100% separate:
  // Savings only increase on adding saving and only decrease on withdrawing from Saving Money itself.
  const mapsSavedTotal = roundFinancialAmount(
    savingsMaps.reduce(
      (sum, m) =>
        sum +
        m.boxes
          .filter((b) => b.completed && Number.isFinite(b.amount) && b.amount > 0)
          .reduce((s, b) => s + b.amount, 0),
      0
    )
  );
  // Compute saving goals contribution strictly from the 5 visible Home saving goals so
  // removed/hidden buckets never create unexplained phantom Home Screen balances.
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const visibleSavingGoalsSum = roundFinancialAmount(
    Array.from(HOME_ACTIVE_SAVING_GOAL_IDS).reduce((sum, goalId) => {
      const g = goalById.get(goalId);
      const val = g && Number.isFinite(g.totalSaved) && g.totalSaved > 0 ? g.totalSaved : 0;
      return sum + val;
    }, 0)
  );
  const safeSavingGoalsTotal =
    visibleSavingGoalsSum > 0
      ? visibleSavingGoalsSum
      : Number.isFinite(summary.totalSavings) && summary.totalSavings > 0 && goals.some((g) => HOME_ACTIVE_SAVING_GOAL_IDS.has(g.id) && g.totalSaved > 0)
        ? roundFinancialAmount(summary.totalSavings)
        : 0;
  const safeMapsSavedTotal =
    Number.isFinite(mapsSavedTotal) && mapsSavedTotal > 0 ? mapsSavedTotal : 0;
  const safeBusinessBalance = Number.isFinite(businessBalance)
    ? roundFinancialAmount(businessBalance)
    : 0;
  const safeHomeHisabBalance = Number.isFinite(homeHisabBalance)
    ? roundFinancialAmount(homeHisabBalance)
    : 0;

  const onlySavingTotal = roundFinancialAmount(safeSavingGoalsTotal + safeMapsSavedTotal);
  const totalSpentAmount = roundFinancialAmount(
    (Number.isFinite(businessTotalExpenses) && businessTotalExpenses > 0
      ? businessTotalExpenses
      : 0) +
      (Number.isFinite(homeHisabTotalExpense) && homeHisabTotalExpense > 0
        ? homeHisabTotalExpense
        : 0)
  );
  const combinedBalance = calculateCombinedAvailableBalance({
    savingGoalsTotal: safeSavingGoalsTotal,
    savingsMapsTotal: safeMapsSavedTotal,
    businessBalance: safeBusinessBalance,
    homeHisabBalance: safeHomeHisabBalance,
  });
  const cashInHandSummary = calculateCashInHand({
    existingCashInHand: 0,
    homeSavingMoney: safeHomeHisabBalance,
    businessBalance: safeBusinessBalance,
  });

  // Exact required order of 6 Home Screen tools:
  // 1. Business, 2. Saving Money, 3. Emergency, 4. Hajj and Umrah, 5. Education, 6. Visit
  const homeTools: HomeToolItem[] = [
    {
      id: 'tool_business',
      title: strings.homeToolBusiness,
      isBusiness: true,
    },
    {
      id: 'tool_saving_money',
      title: strings.homeToolSavingMoney,
      goalId: 'goal_saving_money',
      category: 'GENERAL',
    },
    {
      id: 'tool_emergency',
      title: strings.homeToolEmergency,
      goalId: 'goal_emergency_fund',
      category: 'EMERGENCY',
    },
    {
      id: 'tool_hajj_umrah',
      title: strings.homeToolHajjUmrah,
      goalId: 'goal_hajj_umrah',
      category: 'HAJJ',
    },
    {
      id: 'tool_education',
      title: strings.homeToolEducation,
      goalId: 'goal_education',
      category: 'CHILDREN_EDUCATION',
    },
    {
      id: 'tool_visit',
      title: strings.homeToolVisit,
      goalId: 'goal_visit',
      category: 'TRAVEL',
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* APNA HISAB GREEN TOP HEADER */}
      <section className="rounded-[22px] bg-gradient-to-br from-[#0B7A43] via-[#0D874B] to-[#086236] p-4 text-white shadow-sm">
        <div dir="ltr" className="flex items-center justify-between gap-2">
          <ApnaLogo
            variant="inline"
            tone="light"
            iconSizeClass="h-10 w-10"
            showSubtitles={false}
          />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenReminders}
              aria-label={strings.profileRemindersRow}
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <Bell className="h-4.5 w-4.5" />
              {hasUnreadReminder && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FF8C42] ring-2 ring-[#0B7A43]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfileDrawer}
              aria-label="Open Profile Drawer"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white/20 text-xs font-extrabold text-white ring-2 ring-white/60 transition-transform active:scale-95"
            >
              {profile.photoDataUrl ? (
                <img
                  src={profile.photoDataUrl}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </button>
          </div>
        </div>

        {/* Single Combined Available Balance Display + Eye toggle */}
        <div
          dir="ltr"
          className="mt-3.5 rounded-2xl bg-black/15 px-3.5 py-2.5"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1 text-left">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-100">
                Available Balance
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="min-w-0 break-words tabular-nums text-base font-extrabold leading-tight tracking-tight text-white sm:text-xl">
                  {balanceVisible
                    ? formatCurrency(combinedBalance.combinedAvailableBalance)
                    : formatMaskedCurrency()}
                </span>
                <button
                  type="button"
                  onClick={() => setBalanceVisible((v) => !v)}
                  aria-label={balanceVisible ? 'Hide balance' : 'Show balance'}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  {balanceVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBalanceVisible((v) => !v)}
                className="mt-0.5 text-[11px] font-semibold text-emerald-100 hover:text-white"
              >
                {balanceVisible ? strings.tapToHideBalance : strings.tapToViewBalance}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenHomeHisab}
              aria-label="Home Hisab"
              className="inline-flex min-h-[50px] min-w-[66px] max-w-[92px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/25 bg-gradient-to-br from-[#FF8C42] to-[#E66B1F] px-3 py-1.5 text-white shadow-xs transition-all hover:brightness-105 active:scale-95"
            >
              <Home className="h-4 w-4 shrink-0" strokeWidth={2.3} />
              <span className="max-w-[78px] truncate text-[10px] font-extrabold leading-tight">
                Home
              </span>
            </button>
          </div>

          {balanceVisible && combinedBalance.businessLossAmount > 0 && (
            <p className="mt-2 rounded-xl bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-100">
              Business Loss: {formatSignedCurrency(combinedBalance.businessNetBalance)} (Isolated from savings)
            </p>
          )}
          {balanceVisible && homeHisabOverspending > 0 && (
            <p className="mt-2 rounded-xl bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-100">
              Home Overspending: {formatCurrency(homeHisabOverspending)} (Isolated from savings)
            </p>
          )}
        </div>

        {/* 3 Separate Dashboard Boxes: Total Saved, Total Spent, Business Balance */}
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
          <div className="min-w-0 rounded-xl bg-white/10 px-2 py-1.5">
            <p className="text-[10px] font-medium text-emerald-100">{strings.totalSaved}</p>
            <p dir="ltr" className="mt-0.5 break-words tabular-nums text-[11px] font-extrabold leading-tight text-white sm:text-xs">
              {balanceVisible ? formatCurrency(onlySavingTotal) : formatMaskedCurrency()}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/10 px-2 py-1.5">
            <p className="text-[10px] font-medium text-emerald-100">{strings.totalSpent}</p>
            <p dir="ltr" className="mt-0.5 break-words tabular-nums text-[11px] font-extrabold leading-tight text-white sm:text-xs">
              {balanceVisible ? formatCurrency(totalSpentAmount) : formatMaskedCurrency()}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/10 px-2 py-1.5">
            <p className="text-[10px] font-medium text-emerald-100">{strings.cashInHandLabel}</p>
            <p
              dir="ltr"
              className="mt-0.5 break-words tabular-nums text-[11px] font-extrabold leading-tight text-white sm:text-xs"
            >
              {balanceVisible
                ? formatCurrency(cashInHandSummary.totalCashInHand)
                : formatMaskedCurrency()}
            </p>
          </div>
        </div>
      </section>

      {/* SIX MAIN HOME SCREEN TOOLS:
          2 tools per row x 3 rows, four-sided rectangular boxes (rounded-none), equal dimensions, green-and-cream theme */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-950">{strings.homeToolsHeading}</h3>
            <p className="text-[11px] text-zinc-500">{strings.homeToolsSubheading}</p>
          </div>
          <button
            type="button"
            onClick={onOpenSavingsMap}
            className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-[#0B7A43] hover:bg-emerald-100"
          >
            {strings.openSavingsMap}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 auto-rows-fr">
          {homeTools.map((tool) => {
            const matchedGoal = tool.goalId ? goalById.get(tool.goalId) : undefined;
            const pctValue = matchedGoal ? matchedGoal.progressPercentage : 0;
            const pctLabel = matchedGoal ? formatGoalProgressPercent(pctValue) : '0%';

            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  if (tool.isBusiness) {
                    onOpenBusiness();
                  } else if (tool.goalId) {
                    onOpenGoalDetail(tool.goalId);
                  }
                }}
                className="flex h-full min-h-[118px] w-full flex-col justify-between rounded-none border border-emerald-700/25 bg-white p-3.5 text-start shadow-2xs transition-colors hover:border-[#0B7A43] hover:bg-[#E8F5E9]/45 active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none bg-[#E8F5E9] text-[#0B7A43]">
                    {tool.isBusiness ? (
                      <Briefcase className="h-4.5 w-4.5" />
                    ) : (
                      <GoalCategoryIcon
                        category={tool.category ?? 'GENERAL'}
                        className="h-4.5 w-4.5"
                      />
                    )}
                  </div>
                </div>

                <div className="mt-2 min-w-0">
                  <h4 className="text-sm font-extrabold leading-snug text-zinc-950 break-words line-clamp-2">
                    {tool.title}
                  </h4>
                </div>

                {tool.isBusiness ? (
                  <div className="mt-2.5 w-full">
                    <div className="h-1.5 w-full bg-emerald-100">
                      <div
                        className="h-full bg-[#0B7A43]"
                        style={{ width: businessEntriesCount > 0 ? '100%' : '0%' }}
                      />
                    </div>
                    <p
                      dir="ltr"
                      className={`break-words tabular-nums mt-1.5 text-[11px] font-bold ${
                        balanceVisible && businessBalance < 0 ? 'text-red-600' : 'text-zinc-700'
                      }`}
                    >
                      {balanceVisible ? formatSignedCurrency(businessBalance) : formatMaskedCurrency()} · {businessEntriesCount}
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 w-full">
                    <div className="h-1.5 w-full bg-zinc-200/80">
                      <div
                        className="h-full bg-[#0B7A43] transition-all duration-300"
                        style={{
                          width: `${pctValue > 0 ? Math.min(100, Math.max(2, pctValue)) : 0}%`,
                        }}
                      />
                    </div>
                    <p dir="ltr" className="break-words tabular-nums mt-1.5 text-[11px] font-bold text-zinc-700">
                      {pctLabel} ·{' '}
                      {matchedGoal
                        ? `${formatCurrency(matchedGoal.totalSaved)} / ${formatCurrency(matchedGoal.targetAmount)}`
                        : `${formatCurrency(0)} / ${formatCurrency(0)}`}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* PERMANENT TRANSPARENCY FOOTER */}
      <section className="space-y-2.5 pt-1">
        <p className="text-center text-xs font-extrabold text-[#0B7A43] sm:text-sm" dir="auto">
          {strings.homeTransparencyLine}
        </p>

        <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="space-y-0.5 text-[11px] font-semibold text-zinc-700 sm:text-xs">
              <p>{strings.homeTransparencyBox1}</p>
              <p>{strings.homeTransparencyBox2}</p>
              <p>{strings.homeTransparencyBox3}</p>
            </div>
          </div>
        </div>
      </section>

      <ApnaBottomBrandingFooter />
    </div>
  );
};
