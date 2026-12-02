import {
  Clock,
  CheckCircle2,
  Wrench,
  HelpCircle,
  ShieldCheck,
  XCircle,
  AlertOctagon,
  AlertTriangle,
  Minus,
  ArrowDown,
} from 'lucide-react';
import type { ReportStatus, Urgency } from '../types.ts';

export function StatusBadge({ status }: { status: ReportStatus }) {
  const config: Record<
    ReportStatus,
    { bg: string; text: string; border: string; icon: typeof Clock }
  > = {
    'Menunggu Verifikasi': {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: Clock,
    },
    Diverifikasi: {
      bg: 'bg-[#EFF6FF]',
      text: 'text-[#1D4ED8]',
      border: 'border-blue-200',
      icon: ShieldCheck,
    },
    'Sedang Diproses': {
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-200',
      icon: Wrench,
    },
    'Menunggu Konfirmasi': {
      bg: 'bg-sky-50',
      text: 'text-sky-800',
      border: 'border-sky-200',
      icon: HelpCircle,
    },
    Selesai: {
      bg: 'bg-emerald-50',
      text: 'text-[#15803D]',
      border: 'border-emerald-200',
      icon: CheckCircle2,
    },
    Ditolak: {
      bg: 'bg-red-50',
      text: 'text-[#DC2626]',
      border: 'border-red-200',
      icon: XCircle,
    },
  };

  const current = config[status] || config['Menunggu Verifikasi'];
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${current.bg} ${current.text} ${current.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const config: Record<
    Urgency,
    { bg: string; text: string; border: string; icon: typeof AlertTriangle }
  > = {
    Rendah: {
      bg: 'bg-slate-50',
      text: 'text-slate-700',
      border: 'border-slate-200',
      icon: ArrowDown,
    },
    Sedang: {
      bg: 'bg-[#EFF6FF]',
      text: 'text-[#2563EB]',
      border: 'border-blue-200',
      icon: Minus,
    },
    Tinggi: {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: AlertTriangle,
    },
    Darurat: {
      bg: 'bg-red-50',
      text: 'text-[#DC2626]',
      border: 'border-red-200',
      icon: AlertOctagon,
    },
  };

  const current = config[urgency] || config.Sedang;
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${current.bg} ${current.text} ${current.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{urgency}</span>
    </span>
  );
}
