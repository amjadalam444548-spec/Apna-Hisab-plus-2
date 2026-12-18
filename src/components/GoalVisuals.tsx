import React from 'react';
import {
  GraduationCap,
  Heart,
  Plane,
  Shield,
  Sparkles,
} from 'lucide-react';
import { GoalCategory } from '../types/apna';

export interface GoalThemeStyle {
  cardBg: string;
  iconColor: string;
  progressFill: string;
  borderTint: string;
}

export function getGoalThemeStyle(category: GoalCategory): GoalThemeStyle {
  switch (category) {
    case 'GENERAL':
      return {
        cardBg: 'bg-[#FFFDE7]',
        iconColor: 'text-orange-500',
        progressFill: 'bg-orange-500',
        borderTint: 'border-amber-200/70',
      };
    case 'EMERGENCY':
      return {
        cardBg: 'bg-[#FCE4EC]',
        iconColor: 'text-rose-600',
        progressFill: 'bg-rose-500',
        borderTint: 'border-rose-200/70',
      };
    case 'DAUGHTER_WEDDING':
      return {
        cardBg: 'bg-[#F3E5F5]',
        iconColor: 'text-purple-600',
        progressFill: 'bg-purple-500',
        borderTint: 'border-purple-200/70',
      };
    case 'CHILDREN_EDUCATION':
      return {
        cardBg: 'bg-[#E3F2FD]',
        iconColor: 'text-blue-600',
        progressFill: 'bg-blue-500',
        borderTint: 'border-blue-200/70',
      };
    case 'TRAVEL':
      return {
        cardBg: 'bg-[#E8F5E9]',
        iconColor: 'text-emerald-600',
        progressFill: 'bg-emerald-500',
        borderTint: 'border-emerald-200/70',
      };
    case 'HAJJ':
    case 'UMRAH':
      return {
        cardBg: 'bg-[#E0F2F1]',
        iconColor: 'text-teal-600',
        progressFill: 'bg-teal-600',
        borderTint: 'border-teal-200/70',
      };
  }
}

export const MoneyBagIcon: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M8.5 5.5L7 3h10l-1.5 2.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8 7.5h8c2.4 1.9 3.5 4.6 3.5 7.2 0 3.7-2.6 6.3-7.5 6.3s-7.5-2.6-7.5-6.3c0-2.6 1.1-5.3 3.5-7.2Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M12 11.2v6.1M10.3 13h2.6a1.1 1.1 0 0 1 0 2.2h-1.8a1.1 1.1 0 0 0 0 2.2h2.7"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

export const KaabaIcon: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="4"
      y="5"
      width="16"
      height="15"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <path d="M4 9.5h16" stroke="currentColor" strokeWidth="2.2" />
    <path d="M10.5 14v6M13.5 14v6M10.5 14h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const GoalCategoryIcon: React.FC<{ category: GoalCategory; className?: string }> = ({
  category,
  className = 'h-6 w-6',
}) => {
  switch (category) {
    case 'GENERAL':
      return <MoneyBagIcon className={className} />;
    case 'EMERGENCY':
      return <Shield className={className} />;
    case 'DAUGHTER_WEDDING':
      return <Heart className={className} />;
    case 'CHILDREN_EDUCATION':
      return <GraduationCap className={className} />;
    case 'TRAVEL':
      return <Plane className={className} />;
    case 'HAJJ':
    case 'UMRAH':
      return <KaabaIcon className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
