export type UserRole = 'siswa' | 'admin';

export type AccountStatus = 'aktif' | 'nonaktif';

export type Urgency = 'Rendah' | 'Sedang' | 'Tinggi' | 'Darurat';

export type ReportStatus =
  | 'Menunggu Verifikasi'
  | 'Diverifikasi'
  | 'Sedang Diproses'
  | 'Menunggu Konfirmasi'
  | 'Selesai'
  | 'Ditolak';

export interface User {
  uid: string;
  nama: string;
  email: string;
  role: UserRole;
  kelas: string;
  statusAkun: AccountStatus;
  createdAt: string;
}

export interface Category {
  categoryId: string;
  name: string;
  description: string;
  createdAt: string;
  usageCount: number;
}

export interface LocationItem {
  locationId: string;
  name: string;
  description: string;
  createdAt: string;
  usageCount: number;
}

export interface Report {
  reportId: string;
  ticketNumber: string;
  userId: string | null;
  isAnonymous: boolean;
  title: string;
  categoryId: string;
  categoryName: string;
  locationId: string;
  locationName: string;
  roomDetail: string;
  description: string;
  urgency: Urgency;
  imageUrls: string[];
  status: ReportStatus;
  adminResponse: string;
  rejectionReason: string;
  createdAt: string;
  updatedAt: string;
  reporterName: string;
  reporterKelas: string | null;
  revealInfo?: {
    reason: string;
    createdAt: string;
    nama: string;
    kelas: string;
    email: string;
  } | null;
}

export interface ReportHistory {
  historyId: string;
  status: ReportStatus;
  note: string;
  changedBy: string;
  changedByRole: UserRole;
  createdAt: string;
}

export interface NotificationItem {
  notificationId: string;
  title: string;
  message: string;
  reportId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  logId: string;
  adminId?: string;
  adminName: string;
  action: string;
  reportId: string | null;
  description: string;
  createdAt: string;
}

export interface AdminUserSummary {
  uid: string;
  nama: string;
  email: string;
  kelas: string;
  statusAkun: AccountStatus;
  createdAt: string;
  reportCount: number;
}

export interface SiswaStats {
  role: 'siswa';
  summary: {
    total: number;
    menunggu: number;
    diproses: number;
    selesai: number;
    ditolak: number;
  };
  byMonth: Array<{ bulan: string; total: number; selesai: number }>;
}

export interface AdminStats {
  role: 'admin';
  summary: {
    total: number;
    baru: number;
    menungguVerifikasi: number;
    sedangDiproses: number;
    selesai: number;
    ditolak: number;
  };
  byMonth: Array<{ bulan: string; total: number; selesai: number }>;
  byCategory: Array<{ name: string; total: number }>;
  byStatus: Array<{ name: string; total: number }>;
  highUrgencyReports: Array<{
    reportId: string;
    ticketNumber: string;
    title: string;
    urgency: Urgency;
    status: ReportStatus;
    isAnonymous: boolean;
    createdAt: string;
    categoryName: string;
    locationName: string;
    reporterName: string;
  }>;
  recentReports: Array<{
    reportId: string;
    ticketNumber: string;
    title: string;
    urgency: Urgency;
    status: ReportStatus;
    isAnonymous: boolean;
    createdAt: string;
    categoryName: string;
    locationName: string;
    reporterName: string;
  }>;
  recentLogs: ActivityLog[];
}
