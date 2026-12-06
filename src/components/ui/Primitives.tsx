import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
} from 'lucide-react';
import type { SuitabilityTier } from '../../lib/types';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed';

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[#1B4332] text-[#FAF8F3] hover:bg-[#133124] active:bg-[#0D2219] shadow-sm',
    secondary:
      'bg-white text-[#1C241E] border border-[#DED8CB] hover:bg-[#F5F2EA] active:bg-[#EAE5D9] shadow-xs',
    ghost:
      'bg-transparent text-[#1C241E] hover:bg-[#EAE5D9] active:bg-[#DED8CB] border border-transparent',
    danger:
      'bg-[#991B1B] text-white hover:bg-[#7F1D1D] active:bg-[#681717] shadow-sm',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-sm min-h-[36px]',
    md: 'px-4 py-2 text-sm min-h-[42px]',
    lg: 'px-5 py-2.5 text-base min-h-[46px]',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function Card({ children, className = '', padding = 'md' }: CardProps) {
  const paddings = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };
  return (
    <div
      className={`bg-white border border-[#DED8CB] shadow-xs rounded-2xl ${paddings[padding]} ${className}`}
    >
      {children}
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  description?: string;
  kicker?: string;
  action?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  kicker,
  action,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#DED8CB] pb-5 mb-6">
      <div className="space-y-1 max-w-2xl">
        {kicker && (
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A7C59]">
            {kicker}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C241E] text-balance tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm sm:text-base text-[#3D4A40] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SuitabilityTag({ tier }: { tier: SuitabilityTier }) {
  const config: Record<
    SuitabilityTier,
    { label: string; classes: string; Icon: typeof CheckCircle2 }
  > = {
    strong_match: {
      label: 'Strong match',
      classes: 'bg-[#EBF3EC] text-[#184E32] border-[#B7D7BD]',
      Icon: CheckCircle2,
    },
    moderate_fit: {
      label: 'Moderate fit',
      classes: 'bg-[#F1F5EC] text-[#325928] border-[#C9D8B8]',
      Icon: Info,
    },
    conditional_fit: {
      label: 'Conditional fit',
      classes: 'bg-[#FEF5E6] text-[#854D0E] border-[#EED299]',
      Icon: AlertTriangle,
    },
    poor_fit: {
      label: 'Poor fit',
      classes: 'bg-[#FCECEB] text-[#991B1B] border-[#EABABA]',
      Icon: AlertCircle,
    },
  };

  const { label, classes, Icon } = config[tier];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function InlineAlert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: {
      wrap: 'bg-[#F5F2EA] border-[#DED8CB] text-[#1C241E]',
      Icon: Info,
      iconColor: 'text-[#1B4332]',
    },
    success: {
      wrap: 'bg-[#EBF3EC] border-[#B7D7BD] text-[#184E32]',
      Icon: CheckCircle2,
      iconColor: 'text-[#184E32]',
    },
    warning: {
      wrap: 'bg-[#FEF5E6] border-[#EED299] text-[#6B3D08]',
      Icon: AlertTriangle,
      iconColor: 'text-[#B45309]',
    },
    error: {
      wrap: 'bg-[#FCECEB] border-[#EABABA] text-[#7F1D1D]',
      Icon: AlertCircle,
      iconColor: 'text-[#991B1B]',
    },
  }[tone];

  const { Icon } = styles;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${styles.wrap} ${className}`}
    >
      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${styles.iconColor}`} aria-hidden="true" />
      <div className="space-y-1 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

export function FormField({
  id,
  label,
  helper,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  helper?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[#1C241E]"
      >
        {label}
        {required && (
          <span className="text-[#9A4A2E] ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {helper && !error && (
        <p className="text-xs text-[#5A665E] leading-relaxed">{helper}</p>
      )}
      {error && (
        <p className="text-xs font-medium text-[#991B1B]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputBaseClasses =
  'w-full bg-white border border-[#DED8CB] rounded-xl px-3.5 py-2.5 text-sm text-[#1C241E] placeholder:text-[#646F67] focus:outline-none focus:border-[#1B4332] focus:ring-1 focus:ring-[#1B4332] min-h-[42px] transition-colors shadow-2xs';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#DED8CB] rounded-2xl p-8 sm:p-10 text-center max-w-lg mx-auto shadow-sm">
      <div className="w-11 h-11 rounded-xl bg-[#E9EFE9] border border-[#DED8CB] text-[#1B4332] flex items-center justify-center mx-auto mb-4 shadow-2xs">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="font-display text-xl font-semibold text-[#1C241E] mb-2">
        {title}
      </h2>
      <p className="text-sm text-[#3D4A40] leading-relaxed mb-6">
        {description}
      </p>
      {action && <div className="flex justify-center">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#132219]/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white border border-[#DED8CB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="confirm-dialog-title"
            className="font-display text-lg font-semibold text-[#1C241E]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-[#5A665E] hover:bg-[#F5F2EA] hover:text-[#1C241E] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-[#3D4A40] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
