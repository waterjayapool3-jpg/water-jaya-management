import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, Store, Briefcase, FileBarChart, History,
  Palette, Sparkles, Settings, LogOut, Menu, X, ChevronDown,
  ChevronRight, Search, Bell, Plus, Eye, EyeOff, ArrowUpRight,
  ArrowDownRight, Wallet, TrendingUp, TrendingDown, Printer,
  Download, Upload, Trash2, Edit3, AlertTriangle,
  Calendar, Database, RefreshCw, DollarSign, Layers,
  CheckCircle2, Droplets, Building2
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';

// ============================================================================
// UTILITY FUNCTIONS & FORMATTERS (Indonesian Rupiah & WIB Timezone)
// ============================================================================

const STORAGE_KEY = 'water_jaya_ms_data_v1';

const formatRupiah = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
};

const formatShortRupiah = (value) => {
  const abs = Math.abs(Number(value) || 0);
  const sign = Number(value) < 0 ? '-' : '';
  if (abs >= 1000000000) return `${sign}Rp ${(abs / 1000000000).toFixed(1)}M`;
  if (abs >= 1000000) return `${sign}Rp ${(abs / 1000000).toFixed(1)}Jt`;
  if (abs >= 1000) return `${sign}Rp ${(abs / 1000).toFixed(0)}Rb`;
  return `${sign}Rp ${abs}`;
};

const formatDateID = (dateStr) => {
  if (!dateStr) return '-';
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00+07:00` : dateStr;
  const d = new Date(normalized);
  if (isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  }).format(d);
};

const formatDateTimeWIB = (isoStr) => {
  const d = isoStr ? new Date(isoStr) : new Date();
  if (isNaN(d.getTime())) return '-';
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Jakarta'
    }).format(d) + ' WIB'
  );
};

const getTodayISO = () => {
  const now = new Date();
  const offset = 7 * 60;
  const wib = new Date(now.getTime() + (offset + now.getTimezoneOffset()) * 60000);
  return wib.toISOString().split('T')[0];
};

const generateTxnId = (prefix, existingItems = [], fieldName = 'txnId') => {
  const today = getTodayISO().replace(/-/g, '');
  const fullPrefix = `${prefix}-${today}`;
  const matching = existingItems.filter((item) => {
    const val = item?.[fieldName];
    return typeof val === 'string' && val.startsWith(fullPrefix);
  });
  const seq = String(matching.length + 1).padStart(3, '0');
  return `${fullPrefix}-${seq}`;
};

const downloadCSV = (filename, headers, rows) => {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(','))
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// ============================================================================
// DEFAULT DATA & INITIAL STATE
// ============================================================================

const DEFAULT_USERS = [
  {
    id: 'u-1',
    name: 'Budi Santoso',
    username: 'admin',
    email: 'admin@waterjaya.com',
    password: 'admin123',
    role: 'Admin',
    avatar: '',
    createdAt: '2026-01-01T08:00:00+07:00'
  },
  {
    id: 'u-2',
    name: 'Siti Rahmawati',
    username: 'toko',
    email: 'toko@waterjaya.com',
    password: 'toko123',
    role: 'Toko',
    avatar: '',
    createdAt: '2026-01-05T08:00:00+07:00'
  },
  {
    id: 'u-3',
    name: 'Hendra Wijaya',
    username: 'proyek',
    email: 'proyek@waterjaya.com',
    password: 'proyek123',
    role: 'Proyek',
    avatar: '',
    createdAt: '2026-01-10T08:00:00+07:00'
  }
];

const DEFAULT_CATEGORIES = {
  tokoMasuk: [
    'Penjualan Pipa & Fitting',
    'Penjualan Pompa Air',
    'Penjualan Tangki/Toren',
    'Jasa Servis & Pasang',
    'Penjualan Barang',
    'Pendapatan Lainnya'
  ],
  tokoKeluar: [
    'Pembelian barang',
    'Operasional toko',
    'Gaji karyawan',
    'Transportasi',
    'Listrik dan internet',
    'Perawatan',
    'Pengeluaran lainnya'
  ],
  proyekKeluar: [
    'Pembelian material',
    'Pembelian peralatan',
    'Upah pekerja',
    'Transportasi',
    'Konsumsi pekerja',
    'Sewa alat',
    'Biaya operasional',
    'Biaya tambahan',
    'Pengeluaran lainnya'
  ]
};

const DEFAULT_PROJECTS = [
  {
    id: 'p-1',
    code: 'PRJ-001',
    name: 'Instalasi Pipa Perumahan Griya Asri',
    location: 'Cisarua, Jawa Barat',
    client: 'PT Griya Asri Development',
    startDate: '2026-10-01',
    targetDate: '2026-12-30',
    budget: 150000000,
    status: 'Berjalan',
    description: 'Pemasangan jaringan pipa distribusi air bersih PVC AW dan sambungan rumah untuk 45 unit.'
  },
  {
    id: 'p-2',
    code: 'PRJ-002',
    name: 'Pengadaan Tangki Air PT Tirta Makmur',
    location: 'Bogor Kota',
    client: 'PT Tirta Makmur Jaya',
    startDate: '2026-11-01',
    targetDate: '2027-01-15',
    budget: 85000000,
    status: 'Berjalan',
    description: 'Pengadaan dan instalasi 4 unit tangki air stainless steel kapasitas 5.000 liter beserta rangka.'
  },
  {
    id: 'p-3',
    code: 'PRJ-003',
    name: 'Renovasi Sistem Pompa Villa Puncak',
    location: 'Puncak, Bogor',
    client: 'Bapak Gunawan',
    startDate: '2026-09-10',
    targetDate: '2026-10-20',
    budget: 35000000,
    status: 'Selesai',
    description: 'Penggantian pompa submersible dan instalasi panel otomatis water level control.'
  }
];

const DEFAULT_PRODUCTS = [
  {
    id: 'prd-1',
    code: 'BRG-001',
    barcode: '8991001000011',
    name: 'Pipa PVC AW 3 Inch (4m)',
    category: 'Pipa & Fitting',
    brand: 'Rucika',
    unit: 'meter',
    initialStock: 120,
    stock: 95,
    minStock: 25,
    costPrice: 55000,
    sellPrice: 75000,
    photo: null,
    description: 'Pipa air bertekanan standar AW kuat dan tahan lama.',
    updatedAt: '2026-12-18T09:00:00+07:00'
  },
  {
    id: 'prd-2',
    code: 'BRG-002',
    barcode: '8991001000028',
    name: 'Pompa Booster Otomatis 125W',
    category: 'Pompa Air',
    brand: 'Wasser',
    unit: 'unit',
    initialStock: 14,
    stock: 4,
    minStock: 5,
    costPrice: 1150000,
    sellPrice: 1450000,
    photo: null,
    description: 'Pompa pendorong air otomatis dengan suara halus.',
    updatedAt: '2026-12-20T10:30:00+07:00'
  },
  {
    id: 'prd-3',
    code: 'BRG-003',
    barcode: '8991001000035',
    name: 'Toren Air Stainless 1.000 Liter',
    category: 'Tangki & Toren',
    brand: 'Penguin',
    unit: 'unit',
    initialStock: 8,
    stock: 0,
    minStock: 2,
    costPrice: 2850000,
    sellPrice: 3450000,
    photo: null,
    description: 'Tangki air stainless steel anti lumut dan tahan karat.',
    updatedAt: '2026-12-21T14:00:00+07:00'
  },
  {
    id: 'prd-4',
    code: 'BRG-004',
    barcode: '8991001000042',
    name: 'Lem Pipa PVC Kaleng 400gr',
    category: 'Aksesoris & Lem',
    brand: 'Isarplas',
    unit: 'pcs',
    initialStock: 50,
    stock: 38,
    minStock: 15,
    costPrice: 32000,
    sellPrice: 45000,
    photo: null,
    description: 'Perekat khusus pipa PVC kuat dan cepat kering.',
    updatedAt: '2026-12-19T11:15:00+07:00'
  }
];

const DEFAULT_STOCK_MOVEMENTS = [
  {
    id: 'sm-1',
    refNo: 'WJ-STK-20261218-001',
    date: '2026-12-18',
    timestamp: '2026-12-18T09:00:00+07:00',
    kind: 'IN',
    category: 'Pembelian Barang',
    productId: 'prd-1',
    productCode: 'BRG-001',
    productName: 'Pipa PVC AW 3 Inch (4m)',
    unitLabel: 'meter',
    qtyIn: 120,
    qtyOut: 0,
    unitCost: 55000,
    unitPrice: 75000,
    balanceAfter: 120,
    party: 'Distributor Rucika',
    notes: 'Stok awal & restok toko',
    officer: 'Budi Santoso',
    financeRef: 'WJ-TK-20261218-001',
    projectId: null,
    status: 'ACTIVE'
  },
  {
    id: 'sm-2',
    refNo: 'WJ-STK-20261220-001',
    date: '2026-12-20',
    timestamp: '2026-12-20T10:30:00+07:00',
    kind: 'OUT',
    category: 'Penjualan',
    productId: 'prd-1',
    productCode: 'BRG-001',
    productName: 'Pipa PVC AW 3 Inch (4m)',
    unitLabel: 'meter',
    qtyIn: 0,
    qtyOut: 25,
    unitCost: 55000,
    unitPrice: 75000,
    balanceAfter: 95,
    party: 'Pelanggan Umum',
    notes: 'Penjualan kasir pipa PVC 3 inch',
    officer: 'Siti Rahmawati',
    financeRef: 'WJ-TM-20261220-001',
    projectId: null,
    status: 'ACTIVE'
  }
];

const DEFAULT_PRICE_HISTORY = [
  {
    id: 'ph-1',
    productId: 'prd-1',
    productCode: 'BRG-001',
    productName: 'Pipa PVC AW 3 Inch (4m)',
    oldCostPrice: 52000,
    newCostPrice: 55000,
    oldSellPrice: 72000,
    newSellPrice: 75000,
    user: 'Budi Santoso',
    timestamp: '2026-12-18T09:00:00+07:00',
    reason: 'Penyesuaian harga distributor'
  }
];

const DEFAULT_OPNAME_RECORDS = [
  {
    id: 'op-1',
    opnameNo: 'OPN-20261222-001',
    date: '2026-12-22',
    categoryFilter: 'ALL',
    inspector: 'Siti Rahmawati',
    approvedBy: 'Budi Santoso',
    status: 'Disetujui',
    notes: 'Pemeriksaan fisik rutin akhir pekan',
    items: [
      {
        productId: 'prd-4',
        productCode: 'BRG-004',
        productName: 'Lem Pipa PVC Kaleng 400gr',
        systemStock: 38,
        physicalStock: 38,
        variance: 0,
        note: 'Sesuai'
      }
    ]
  }
];

const DEFAULT_TRANSACTIONS = [
  {
    id: 't-1', unit: 'Toko', type: 'Masuk', projectId: null,
    txnId: 'WJ-TM-20261220-001', date: '2026-12-20',
    source: 'Penjualan Kasir', category: 'Penjualan Pipa & Fitting',
    recipient: 'Pelanggan Umum', description: 'Pembelian pipa PVC 3 inch 25 batang & knee',
    amount: 4250000, method: 'Tunai', recorder: 'Siti Rahmawati', proof: null
  },
  {
    id: 't-2', unit: 'Toko', type: 'Masuk', projectId: null,
    txnId: 'WJ-TM-20261221-001', date: '2026-12-21',
    source: 'Penjualan Grosir', category: 'Penjualan Pompa Air',
    recipient: 'TB Sumber Rejeki', description: '3 unit pompa booster Wasser & otomatis',
    amount: 7800000, method: 'Transfer', recorder: 'Siti Rahmawati', proof: null
  },
  {
    id: 't-3', unit: 'Toko', type: 'Masuk', projectId: null,
    txnId: 'WJ-TM-20261222-001', date: '2026-12-22',
    source: 'Penjualan Kasir', category: 'Penjualan Tangki/Toren',
    recipient: 'Ibu Kartika', description: 'Toren air 1.000L Penguin beserta pelampung radar',
    amount: 2150000, method: 'Transfer', recorder: 'Siti Rahmawati', proof: null
  },
  {
    id: 't-4', unit: 'Toko', type: 'Masuk', projectId: null,
    txnId: 'WJ-TM-20261223-001', date: '2026-12-23',
    source: 'Jasa Servis', category: 'Jasa Servis & Pasang',
    recipient: 'Bapak Ahmad', description: 'Jasa servis pompa jetpump & ganti seal',
    amount: 850000, method: 'Tunai', recorder: 'Siti Rahmawati', proof: null
  },
  {
    id: 't-5', unit: 'Toko', type: 'Keluar', projectId: null,
    txnId: 'WJ-TK-20261218-001', date: '2026-12-18',
    source: 'Kas Toko', category: 'Pembelian barang',
    recipient: 'Distributor Rucika', description: 'Restok pipa PVC AW & D berbagai ukuran',
    amount: 6500000, method: 'Transfer', recorder: 'Budi Santoso', proof: null
  },
  {
    id: 't-6', unit: 'Toko', type: 'Keluar', projectId: null,
    txnId: 'WJ-TK-20261220-001', date: '2026-12-20',
    source: 'Kas Toko', category: 'Listrik dan internet',
    recipient: 'PLN & IndiHome', description: 'Tagihan listrik toko dan wifi bulan Desember',
    amount: 1150000, method: 'Transfer', recorder: 'Siti Rahmawati', proof: null
  },
  {
    id: 't-7', unit: 'Toko', type: 'Keluar', projectId: null,
    txnId: 'WJ-TK-20261222-001', date: '2026-12-22',
    source: 'Kas Toko', category: 'Gaji karyawan',
    recipient: 'Karyawan Toko (2 orang)', description: 'Uang makan & kasbon mingguan',
    amount: 1200000, method: 'Tunai', recorder: 'Budi Santoso', proof: null
  },
  {
    id: 't-8', unit: 'Proyek', type: 'Masuk', projectId: 'p-1',
    txnId: 'WJ-PM-20261210-001', date: '2026-12-10',
    source: 'Termin 1 (40%)', category: 'Pembayaran Termin',
    recipient: 'PT Griya Asri Development', description: 'Pembayaran termin 1 proyek instalasi pipa',
    amount: 60000000, method: 'Transfer', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-9', unit: 'Proyek', type: 'Masuk', projectId: 'p-1',
    txnId: 'WJ-PM-20261221-001', date: '2026-12-21',
    source: 'Termin 2 (30%)', category: 'Pembayaran Termin',
    recipient: 'PT Griya Asri Development', description: 'Pembayaran termin 2 progres 65%',
    amount: 45000000, method: 'Transfer', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-10', unit: 'Proyek', type: 'Masuk', projectId: 'p-2',
    txnId: 'WJ-PM-20261215-001', date: '2026-12-15',
    source: 'DP Proyek (50%)', category: 'Pembayaran Termin',
    recipient: 'PT Tirta Makmur Jaya', description: 'Uang muka pengadaan tangki stainless',
    amount: 42500000, method: 'Transfer', recorder: 'Budi Santoso', proof: null
  },
  {
    id: 't-11', unit: 'Proyek', type: 'Masuk', projectId: 'p-3',
    txnId: 'WJ-PM-20261020-001', date: '2026-10-20',
    source: 'Pelunasan Proyek', category: 'Pembayaran Termin',
    recipient: 'Bapak Gunawan', description: 'Pelunasan renovasi sistem pompa villa',
    amount: 35000000, method: 'Transfer', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-12', unit: 'Proyek', type: 'Keluar', projectId: 'p-1',
    txnId: 'WJ-PK-20261212-001', date: '2026-12-12',
    source: 'Kas Proyek', category: 'Pembelian material',
    recipient: 'CV Baja & Pipa Nusantara', description: 'Pipa HDPE, valve, lem pipa & aksesoris',
    amount: 48500000, method: 'Transfer', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-13', unit: 'Proyek', type: 'Keluar', projectId: 'p-1',
    txnId: 'WJ-PK-20261219-001', date: '2026-12-19',
    source: 'Kas Proyek', category: 'Upah pekerja',
    recipient: 'Tim Tukang (6 orang)', description: 'Upah kerja mingguan galian & penyambungan',
    amount: 14500000, method: 'Tunai', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-14', unit: 'Proyek', type: 'Keluar', projectId: 'p-2',
    txnId: 'WJ-PK-20261217-001', date: '2026-12-17',
    source: 'Kas Proyek', category: 'Pembelian material',
    recipient: 'Pabrik Tangki Indonesia', description: 'Pembelian 4 unit tangki stainless 5000L',
    amount: 58000000, method: 'Transfer', recorder: 'Budi Santoso', proof: null
  },
  {
    id: 't-15', unit: 'Proyek', type: 'Keluar', projectId: 'p-2',
    txnId: 'WJ-PK-20261222-001', date: '2026-12-22',
    source: 'Kas Proyek', category: 'Transportasi',
    recipient: 'Ekspedisi Truk Engkel', description: 'Biaya kirim tangki ke lokasi Bogor',
    amount: 3500000, method: 'Tunai', recorder: 'Hendra Wijaya', proof: null
  },
  {
    id: 't-16', unit: 'Proyek', type: 'Keluar', projectId: 'p-3',
    txnId: 'WJ-PK-20261015-001', date: '2026-10-15',
    source: 'Kas Proyek', category: 'Pembelian peralatan',
    recipient: 'Toko Pompa Jaya', description: 'Pompa submersible Grundfos & panel kontrol',
    amount: 21500000, method: 'Transfer', recorder: 'Hendra Wijaya', proof: null
  }
];

const DEFAULT_LOGS = [
  {
    id: 'l-1',
    user: 'Budi Santoso',
    role: 'Admin',
    action: 'Sistem Dimulai',
    detail: 'Inisialisasi database awal Water Jaya Management System',
    timestamp: '2026-12-23T08:00:00+07:00'
  },
  {
    id: 'l-2',
    user: 'Siti Rahmawati',
    role: 'Toko',
    action: 'Tambah Pemasukan Toko',
    detail: 'WJ-TM-20261223-001 sebesar Rp 850.000',
    timestamp: '2026-12-23T09:15:00+07:00'
  },
  {
    id: 'l-3',
    user: 'Hendra Wijaya',
    role: 'Proyek',
    action: 'Tambah Pengeluaran Proyek',
    detail: 'WJ-PK-20261222-001 sebesar Rp 3.500.000',
    timestamp: '2026-12-22T14:30:00+07:00'
  }
];

const DEFAULT_CUSTOMIZATION = {
  themeMode: 'light',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 14,
  fontWeight: '400',
  headingSize: 24,
  menuSize: 14,
  numberSize: 22,
  primaryColor: '#0284c7',
  sidebarColor: '#0f172a',
  cardRadius: 16,
  spacing: 24,
  sidebarWidth: 260,
  tableDensity: 'normal',
  animations: true,
  darkMode: false,
  bgType: 'none',
  bgValue: '',
  bgOpacity: 0.15,
  bgBlur: 0,
  bgPosition: 'center',
  bgSize: 'cover',
  glassCards: false,
  appIconStyle: 'droplets',
  themePreset: 'Corporate Blue',
  customPresets: [],
  textColors: {
    pageTitle: '#0f172a',
    subtitle: '#64748b',
    body: '#1e293b',
    secondary: '#64748b',
    sidebarText: '#cbd5e1',
    activeMenuText: '#ffffff',
    headerText: '#0f172a',
    labelBadge: '#0369a1',
    tableHeader: '#475569',
    tableBody: '#1e293b',
    totals: '#0f172a',
    formLabel: '#334155',
    placeholder: '#94a3b8',
    inputText: '#0f172a',
    buttonText: '#ffffff',
    notificationText: '#0f172a',
    footerText: '#64748b'
  },
  financeColors: {
    income: '#059669',
    expense: '#e11d48',
    balance: '#0284c7',
    profit: '#10b981',
    loss: '#ef4444',
    totalTxn: '#334155',
    dashboardStat: '#0284c7'
  },
  componentColors: {
    mainBg: '#f8fafc',
    sidebarBg: '#0f172a',
    headerBg: '#ffffff',
    cardBg: '#ffffff',
    tableBg: '#ffffff',
    formBg: '#f8fafc',
    buttonBg: '#0284c7',
    activeMenuBg: '#0284c7',
    notificationBg: '#ffffff',
    border: '#e2e8f0'
  }
};

const DEFAULT_SYSTEM = {
  appName: 'WATER JAYA MANAGEMENT SYSTEM',
  companyName: 'CV. Water Jaya Abadi',
  currency: 'IDR',
  dateFormat: 'ID',
  timezone: 'WIB',
  txnPrefixTokoIn: 'WJ-TM',
  txnPrefixTokoOut: 'WJ-TK',
  txnPrefixProyekIn: 'WJ-PM',
  txnPrefixProyekOut: 'WJ-PK',
  notifyNewTxn: true,
  expenseThreshold: 10000000,
  budgetWarningPct: 80,
  dailyReminder: true
};

const BG_PRESETS = [
  { name: 'Polos Bersih', type: 'none', value: '' },
  { name: 'Gradasi Samudra', type: 'gradient', value: 'linear-gradient(135deg, #e0f2fe 0%, #f0f9ff 50%, #e2e8f0 100%)' },
  { name: 'Gradasi Zamrud', type: 'gradient', value: 'linear-gradient(135deg, #ecfdf5 0%, #f0fdf4 50%, #e0f2fe 100%)' },
  { name: 'Gradasi Malam', type: 'gradient', value: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0c4a6e 100%)' },
  { name: 'Gradasi Senja', type: 'gradient', value: 'linear-gradient(135deg, #fff7ed 0%, #f8fafc 50%, #e0f2fe 100%)' }
];

const THEME_PRESETS = [
  { name: 'Corporate Blue', primaryColor: '#0284c7', sidebarColor: '#0f172a', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'none', bgValue: '', componentColors: { mainBg: '#f8fafc', sidebarBg: '#0f172a', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f8fafc', buttonBg: '#0284c7', activeMenuBg: '#0284c7', notificationBg: '#ffffff', border: '#e2e8f0' } },
  { name: 'Ocean Modern', primaryColor: '#0891b2', sidebarColor: '#164e63', darkMode: false, themeMode: 'light', glassCards: true, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #ecfeff 0%, #f0f9ff 50%, #e0f2fe 100%)', componentColors: { mainBg: '#f0f9ff', sidebarBg: '#164e63', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f0f9ff', buttonBg: '#0891b2', activeMenuBg: '#0891b2', notificationBg: '#ffffff', border: '#bae6fd' } },
  { name: 'Dark Executive', primaryColor: '#38bdf8', sidebarColor: '#020617', darkMode: true, themeMode: 'dark', glassCards: true, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #083344 100%)', componentColors: { mainBg: '#0f172a', sidebarBg: '#020617', headerBg: '#1e293b', cardBg: '#1e293b', tableBg: '#1e293b', formBg: '#0f172a', buttonBg: '#0284c7', activeMenuBg: '#0284c7', notificationBg: '#1e293b', border: '#334155' } },
  { name: 'Emerald Business', primaryColor: '#059669', sidebarColor: '#064e3b', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #ecfdf5 0%, #f8fafc 100%)', componentColors: { mainBg: '#f0fdf4', sidebarBg: '#064e3b', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f0fdf4', buttonBg: '#059669', activeMenuBg: '#059669', notificationBg: '#ffffff', border: '#bbf7d0' } },
  { name: 'Minimalist Clean', primaryColor: '#334155', sidebarColor: '#1e293b', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'none', bgValue: '', componentColors: { mainBg: '#ffffff', sidebarBg: '#1e293b', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f8fafc', buttonBg: '#334155', activeMenuBg: '#334155', notificationBg: '#ffffff', border: '#e2e8f0' } },
  { name: 'Luxury Navy', primaryColor: '#1d4ed8', sidebarColor: '#0a192f', darkMode: false, themeMode: 'light', glassCards: true, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)', componentColors: { mainBg: '#f8fafc', sidebarBg: '#0a192f', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#eff6ff', buttonBg: '#1d4ed8', activeMenuBg: '#1d4ed8', notificationBg: '#ffffff', border: '#bfdbfe' } },
  { name: 'Modern Gray', primaryColor: '#475569', sidebarColor: '#1f2937', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'none', bgValue: '', componentColors: { mainBg: '#f3f4f6', sidebarBg: '#1f2937', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f9fafb', buttonBg: '#475569', activeMenuBg: '#475569', notificationBg: '#ffffff', border: '#d1d5db' } },
  { name: 'Royal Blue', primaryColor: '#2563eb', sidebarColor: '#1e3a8a', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #eff6ff 0%, #e0e7ff 100%)', componentColors: { mainBg: '#f8fafc', sidebarBg: '#1e3a8a', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f8fafc', buttonBg: '#2563eb', activeMenuBg: '#2563eb', notificationBg: '#ffffff', border: '#c7d2fe' } }
];

const hexToRgb = (hex) => {
  if (!hex || typeof hex !== 'string') return 'rgb(0, 0, 0)';
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((x) => x + x).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return 'rgb(0, 0, 0)';
  return `rgb(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255})`;
};

const getLuminance = (hex) => {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((x) => x + x).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return 0.5;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const toLinear = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

const getContrastRatio = (hex1, hex2) => {
  const l1 = getLuminance(hex1);
  const l2 = getLuminance(hex2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return ((bright + 0.05) / (dark + 0.05)).toFixed(2);
};

const TEXT_COLOR_FIELDS = [
  { key: 'pageTitle', label: 'Judul Halaman' },
  { key: 'subtitle', label: 'Subjudul' },
  { key: 'body', label: 'Teks Utama' },
  { key: 'secondary', label: 'Teks Sekunder' },
  { key: 'sidebarText', label: 'Teks Sidebar' },
  { key: 'activeMenuText', label: 'Teks Menu Aktif' },
  { key: 'headerText', label: 'Teks Header' },
  { key: 'labelBadge', label: 'Label & Badge' },
  { key: 'tableHeader', label: 'Judul Tabel' },
  { key: 'tableBody', label: 'Isi Tabel' },
  { key: 'totals', label: 'Total & Subtotal' },
  { key: 'formLabel', label: 'Label Formulir' },
  { key: 'placeholder', label: 'Placeholder' },
  { key: 'inputText', label: 'Teks Input' },
  { key: 'buttonText', label: 'Tulisan Tombol' },
  { key: 'notificationText', label: 'Teks Notifikasi' },
  { key: 'footerText', label: 'Teks Footer' }
];

const FINANCE_COLOR_FIELDS = [
  { key: 'income', label: 'Pemasukan' },
  { key: 'expense', label: 'Pengeluaran' },
  { key: 'balance', label: 'Saldo' },
  { key: 'profit', label: 'Keuntungan' },
  { key: 'loss', label: 'Kerugian' },
  { key: 'totalTxn', label: 'Total Transaksi' },
  { key: 'dashboardStat', label: 'Statistik Dashboard' }
];

const COMPONENT_COLOR_FIELDS = [
  { key: 'mainBg', label: 'Background Utama' },
  { key: 'sidebarBg', label: 'Background Sidebar' },
  { key: 'headerBg', label: 'Background Header' },
  { key: 'cardBg', label: 'Background Kartu' },
  { key: 'tableBg', label: 'Background Tabel' },
  { key: 'formBg', label: 'Background Formulir' },
  { key: 'buttonBg', label: 'Background Tombol' },
  { key: 'activeMenuBg', label: 'Background Menu Aktif' },
  { key: 'notificationBg', label: 'Background Notifikasi' },
  { key: 'border', label: 'Border & Garis Pembatas' }
];

const CHART_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'];

const OUTFLOW_CATEGORIES = [
  'Penjualan',
  'Pemakaian internal',
  'Barang rusak',
  'Barang hilang',
  'Barang diberikan atau sampel',
  'Pemindahan stok',
  'Keperluan proyek',
  'Lainnya'
];

const buildInitialData = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : DEFAULT_USERS,
        categories: { ...DEFAULT_CATEGORIES, ...(parsed.categories || {}) },
        projects: Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_PROJECTS,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : DEFAULT_TRANSACTIONS,
        logs: Array.isArray(parsed.logs) ? parsed.logs : DEFAULT_LOGS,
        customization: { ...DEFAULT_CUSTOMIZATION, ...(parsed.customization || {}) },
        system: { ...DEFAULT_SYSTEM, ...(parsed.system || {}) },
        products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_PRODUCTS,
        stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : DEFAULT_STOCK_MOVEMENTS,
        priceHistory: Array.isArray(parsed.priceHistory) ? parsed.priceHistory : DEFAULT_PRICE_HISTORY,
        opnameRecords: Array.isArray(parsed.opnameRecords) ? parsed.opnameRecords : DEFAULT_OPNAME_RECORDS
      };
    }
  } catch (err) {
    console.error('Failed to load state from localStorage:', err);
  }
  return {
    users: DEFAULT_USERS,
    categories: DEFAULT_CATEGORIES,
    projects: DEFAULT_PROJECTS,
    transactions: DEFAULT_TRANSACTIONS,
    logs: DEFAULT_LOGS,
    customization: DEFAULT_CUSTOMIZATION,
    system: DEFAULT_SYSTEM,
    products: DEFAULT_PRODUCTS,
    stockMovements: DEFAULT_STOCK_MOVEMENTS,
    priceHistory: DEFAULT_PRICE_HISTORY,
    opnameRecords: DEFAULT_OPNAME_RECORDS
  };
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [data, setData] = useState(buildInitialData);
  const [currentUser, setCurrentUser] = useState(null);
  const [activePage, setActivePage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState({ toko: true, stok: true, proyek: false, pengaturan: false });
  const [globalSearch, setGlobalSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [customStart, setCustomStart] = useState('2026-12-01');
  const [customEnd, setCustomEnd] = useState(getTodayISO());
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [txnModal, setTxnModal] = useState({ open: false, unit: 'Toko', type: 'Masuk', editing: null, projectId: '' });
  const [confirmModal, setConfirmModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(() => buildInitialData().projects?.[0]?.id || '');

  const toastTimerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Failed to persist state to localStorage:', err);
    }
  }, [data]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  };

  const addLog = (action, detail, actor = null) => {
    const userObj = actor || currentUser;
    const newLog = {
      id: 'l-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      user: userObj?.name || 'Sistem',
      role: userObj?.role || 'Admin',
      action,
      detail,
      timestamp: new Date().toISOString()
    };
    setData((prev) => ({
      ...prev,
      logs: [newLog, ...(prev.logs || [])].slice(0, 250)
    }));
  };

  const alerts = useMemo(() => {
    const list = [];
    const warningPct = Number(data.system?.budgetWarningPct) || 80;

    (data.projects || []).forEach((p) => {
      const spent = (data.transactions || [])
        .filter((t) => t.unit === 'Proyek' && t.type === 'Keluar' && t.projectId === p.id)
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const pct = Number(p.budget) > 0 ? Math.round((spent / Number(p.budget)) * 100) : 0;
      if (pct >= warningPct) {
        list.push({
          id: `b-${p.id}`,
          title: 'Peringatan Anggaran Proyek',
          desc: `${p.name} telah menggunakan ${pct}% dari anggaran.`,
          type: 'warning'
        });
      }
    });

    (data.products || []).forEach((prd) => {
      if (Number(prd.stock) <= 0) {
        list.push({
          id: `stk-out-${prd.id}`,
          title: `Stok Habis: ${prd.name}`,
          desc: `Kode ${prd.code} stok tersedia 0 ${prd.unit}. Segera restok.`,
          type: 'warning'
        });
      } else if (Number(prd.stock) <= Number(prd.minStock)) {
        list.push({
          id: `stk-low-${prd.id}`,
          title: `Stok Menipis: ${prd.name}`,
          desc: `Sisa ${prd.stock} ${prd.unit} (batas minimum ${prd.minStock} ${prd.unit}).`,
          type: 'warning'
        });
      }
    });

    if (data.system?.dailyReminder) {
      const today = getTodayISO();
      const todayTxns = (data.transactions || []).filter((t) => t.date === today).length;
      if (todayTxns === 0) {
        list.push({
          id: 'daily-rem',
          title: 'Pengingat Laporan Harian',
          desc: 'Belum ada transaksi yang dicatat untuk hari ini.',
          type: 'info'
        });
      }
    }

    return list;
  }, [data.projects, data.transactions, data.system, data.products]);

  const recordStockMovement = ({
    kind,
    category,
    productId,
    qty,
    unitCost,
    unitPrice,
    party,
    notes,
    officer,
    date,
    financeRef = null,
    projectId = null,
    setExactStock = null
  }) => {
    setData((prev) => {
      const prodIdx = (prev.products || []).findIndex((p) => p.id === productId);
      if (prodIdx === -1) return prev;
      const prod = prev.products[prodIdx];
      const currentStock = Number(prod.stock || 0);
      const numericQty = Math.abs(Number(qty || 0));

      let nextStock = currentStock;
      let qtyIn = 0;
      let qtyOut = 0;

      if (setExactStock !== null && setExactStock !== undefined) {
        const diff = Number(setExactStock) - currentStock;
        nextStock = Math.max(0, Number(setExactStock));
        if (diff >= 0) qtyIn = diff;
        else qtyOut = Math.abs(diff);
      } else if (kind === 'IN') {
        qtyIn = numericQty;
        nextStock = currentStock + numericQty;
      } else {
        qtyOut = numericQty;
        nextStock = Math.max(0, currentStock - numericQty);
      }

      const effectiveCost =
        unitCost !== undefined && unitCost !== null ? Number(unitCost) : Number(prod.costPrice || 0);
      const effectiveSell =
        unitPrice !== undefined && unitPrice !== null ? Number(unitPrice) : Number(prod.sellPrice || 0);
      const refNo = generateTxnId('WJ-STK', prev.stockMovements || [], 'refNo');

      const updatedProduct = {
        ...prod,
        stock: nextStock,
        costPrice: kind === 'IN' && unitCost !== undefined && unitCost !== null ? Number(unitCost) : prod.costPrice,
        updatedAt: new Date().toISOString()
      };

      const nextProducts = [...prev.products];
      nextProducts[prodIdx] = updatedProduct;

      const movement = {
        id: 'sm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        refNo,
        date: date || getTodayISO(),
        timestamp: new Date().toISOString(),
        kind,
        category,
        productId: prod.id,
        productCode: prod.code,
        productName: prod.name,
        unitLabel: prod.unit,
        qtyIn,
        qtyOut,
        unitCost: effectiveCost,
        unitPrice: effectiveSell,
        balanceAfter: nextStock,
        party: party || '-',
        notes: notes || '',
        officer: officer || currentUser?.name || 'Admin',
        financeRef,
        projectId,
        status: 'ACTIVE'
      };

      return {
        ...prev,
        products: nextProducts,
        stockMovements: [movement, ...(prev.stockMovements || [])]
      };
    });
  };

  const reverseStockMovement = (movement) => {
    if (!movement || movement.status === 'REVERSED' || movement.status === 'REVERSAL') return;
    setData((prev) => {
      const prodIdx = (prev.products || []).findIndex((p) => p.id === movement.productId);
      if (prodIdx === -1) return prev;
      const prod = prev.products[prodIdx];
      const currentStock = Number(prod.stock || 0);
      const delta = Number(movement.qtyIn || 0) - Number(movement.qtyOut || 0);
      const revertedStock = Math.max(0, currentStock - delta);

      const nextProducts = [...prev.products];
      nextProducts[prodIdx] = {
        ...prod,
        stock: revertedStock,
        updatedAt: new Date().toISOString()
      };

      const revRefNo = generateTxnId('WJ-REV', prev.stockMovements || [], 'refNo');
      const revEntry = {
        id: 'sm-rev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        refNo: revRefNo,
        date: getTodayISO(),
        timestamp: new Date().toISOString(),
        kind: delta >= 0 ? 'OUT' : 'IN',
        category: `Pembatalan (${movement.refNo})`,
        productId: prod.id,
        productCode: prod.code,
        productName: prod.name,
        unitLabel: prod.unit,
        qtyIn: delta >= 0 ? 0 : Math.abs(delta),
        qtyOut: delta >= 0 ? Math.abs(delta) : 0,
        unitCost: Number(movement.unitCost || prod.costPrice || 0),
        unitPrice: Number(movement.unitPrice || prod.sellPrice || 0),
        balanceAfter: revertedStock,
        party: movement.party || '-',
        notes: `Reversal transaksi ${movement.refNo}`,
        officer: currentUser?.name || 'Admin',
        financeRef: movement.financeRef || null,
        projectId: movement.projectId || null,
        status: 'REVERSAL'
      };

      const nextMovements = (prev.stockMovements || []).map((m) =>
        m.id === movement.id ? { ...m, status: 'REVERSED' } : m
      );

      const nextTransactions = movement.financeRef
        ? (prev.transactions || []).filter((t) => t.txnId !== movement.financeRef)
        : prev.transactions;

      return {
        ...prev,
        products: nextProducts,
        stockMovements: [revEntry, ...nextMovements],
        transactions: nextTransactions
      };
    });

    addLog('Reversal Pergerakan Stok', `Membatalkan pergerakan ${movement.refNo} (${movement.productName})`);
    showToast(`Transaksi ${movement.refNo} dibatalkan (reversal) & stok disesuaikan.`);
  };

  const c = data.customization || DEFAULT_CUSTOMIZATION;
  const isDark = Boolean(c.darkMode);

  const filteredByDate = useMemo(() => {
    const today = getTodayISO();
    const now = new Date(`${today}T00:00:00+07:00`);
    return (data.transactions || []).filter((t) => {
      if (dateFilter === 'all') return true;
      if (!t.date) return false;
      const td = new Date(`${t.date}T00:00:00+07:00`);
      if (dateFilter === 'today') return t.date === today;
      if (dateFilter === 'week') {
        const weekAgo = new Date(now);
        weekAgo.setDate(now.getDate() - 7);
        return td >= weekAgo && td <= now;
      }
      if (dateFilter === 'month') {
        return t.date.slice(0, 7) === today.slice(0, 7);
      }
      if (dateFilter === 'year') {
        return t.date.slice(0, 4) === today.slice(0, 4);
      }
      if (dateFilter === 'custom') {
        return t.date >= customStart && t.date <= customEnd;
      }
      return true;
    });
  }, [data.transactions, dateFilter, customStart, customEnd]);

  const totals = useMemo(() => {
    const sum = (arr) => arr.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const tokoMasuk = sum(filteredByDate.filter((t) => t.unit === 'Toko' && t.type === 'Masuk'));
    const tokoKeluar = sum(filteredByDate.filter((t) => t.unit === 'Toko' && t.type === 'Keluar'));
    const proyekMasuk = sum(filteredByDate.filter((t) => t.unit === 'Proyek' && t.type === 'Masuk'));
    const proyekKeluar = sum(filteredByDate.filter((t) => t.unit === 'Proyek' && t.type === 'Keluar'));
    const saldoToko = tokoMasuk - tokoKeluar;
    const saldoProyek = proyekMasuk - proyekKeluar;
    return {
      tokoMasuk,
      tokoKeluar,
      proyekMasuk,
      proyekKeluar,
      saldoToko,
      saldoProyek,
      totalMasuk: tokoMasuk + proyekMasuk,
      totalKeluar: tokoKeluar + proyekKeluar,
      totalSaldo: saldoToko + saldoProyek
    };
  }, [filteredByDate]);

  const handleLogout = () => {
    addLog('Logout', `${currentUser?.name || 'Pengguna'} keluar dari sistem`);
    setCurrentUser(null);
    setShowProfileDropdown(false);
    setShowNotifDropdown(false);
    setActivePage('dashboard');
  };

  const requestDelete = (title, message, onConfirm, confirmLabel = 'Ya, Hapus') => {
    setConfirmModal({ title, message, onConfirm, confirmLabel });
  };

  const renderAppIcon = (size = 24, className = '') => {
    if (c.appIconStyle === 'building') return <Building2 size={size} className={className} />;
    if (c.appIconStyle === 'wallet') return <Wallet size={size} className={className} />;
    return <Droplets size={size} className={className} />;
  };

  const cardClass = `${
    isDark ? 'bg-slate-800/90 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
  } ${c.glassCards ? 'backdrop-blur-md bg-opacity-75' : ''} border shadow-sm transition-all ${
    c.animations ? 'duration-200 hover:shadow-md' : ''
  }`;
  const cardStyle = { borderRadius: `${c.cardRadius}px` };

  if (!currentUser) {
    return (
      <LoginScreen
        users={data.users}
        system={data.system}
        onLogin={(user) => {
          setCurrentUser(user);
          setActivePage('dashboard');
          addLog('Login', `Masuk sebagai ${user.role}`, user);
          showToast(`Selamat datang kembali, ${user.name}!`);
        }}
      />
    );
  }

  const canAccess = (page) => {
    if (currentUser.role === 'Admin') return true;
    if (currentUser.role === 'Toko') {
      return [
        'dashboard',
        'toko-masuk',
        'toko-keluar',
        'toko-rekap',
        'stok-dashboard',
        'stok-master',
        'stok-masuk',
        'stok-keluar',
        'stok-harga',
        'stok-opname',
        'stok-kartu',
        'stok-riwayat',
        'stok-laporan',
        'pengaturan-akun'
      ].includes(page);
    }
    if (currentUser.role === 'Proyek') {
      return [
        'dashboard',
        'proyek-daftar',
        'proyek-masuk',
        'proyek-keluar',
        'proyek-rekap',
        'pengaturan-akun'
      ].includes(page);
    }
    return false;
  };

  const navigateTo = (page) => {
    if (!canAccess(page)) {
      showToast('Akses ditolak untuk peran akun Anda.', 'error');
      return;
    }
    setActivePage(page);
    setSidebarOpen(false);
  };

  const toggleMenu = (key) => {
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getBackgroundLayerStyle = () => {
    if (c.bgType === 'gradient' && c.bgValue) {
      return { background: c.bgValue };
    }
    if (c.bgType === 'image' && c.bgValue) {
      return {
        backgroundImage: `url(${c.bgValue})`,
        backgroundSize: c.bgSize || 'cover',
        backgroundPosition: c.bgPosition || 'center',
        opacity: c.bgOpacity ?? 0.15,
        filter: `blur(${c.bgBlur ?? 0}px)`
      };
    }
    return {};
  };

  return (
    <div
      className={`min-h-screen flex relative overflow-x-hidden ${
        isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
      style={{
        fontFamily: c.fontFamily,
        fontSize: `${c.fontSize}px`,
        fontWeight: c.fontWeight
      }}
    >
      {c.bgType !== 'none' && c.bgValue && (
        <div className="fixed inset-0 pointer-events-none z-0" style={getBackgroundLayerStyle()} />
      )}

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen z-50 flex flex-col text-white shadow-xl transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          width: `${c.sidebarWidth}px`,
          backgroundColor: c.sidebarColor,
          flexShrink: 0
        }}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 overflow-hidden">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg shrink-0"
              style={{ backgroundColor: c.primaryColor }}
            >
              {renderAppIcon(20, 'text-white')}
            </div>
            <div className="truncate">
              <div className="font-bold text-sm tracking-wide leading-tight truncate">
                WATER JAYA
              </div>
              <div className="text-[10px] text-slate-300 tracking-wider uppercase truncate">
                Management System
              </div>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden p-1 rounded hover:bg-white/10"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav
          className="flex-1 overflow-y-auto py-4 px-3 space-y-1"
          style={{ fontSize: `${c.menuSize}px` }}
        >
          <SidebarItem
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
            active={activePage === 'dashboard'}
            primaryColor={c.primaryColor}
            onClick={() => navigateTo('dashboard')}
          />

          {(currentUser.role === 'Admin' || currentUser.role === 'Toko') && (
            <div>
              <button
                type="button"
                onClick={() => toggleMenu('toko')}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
              >
                <span className="flex items-center gap-3 font-medium">
                  <Store size={18} /> Keuangan Toko
                </span>
                {openMenus.toko ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {openMenus.toko && (
                <div className="ml-6 mt-1 space-y-1 border-l border-white/10 pl-3">
                  <SidebarSubItem label="Pemasukan Toko" active={activePage === 'toko-masuk'} onClick={() => navigateTo('toko-masuk')} />
                  <SidebarSubItem label="Pengeluaran Toko" active={activePage === 'toko-keluar'} onClick={() => navigateTo('toko-keluar')} />
                  <SidebarSubItem label="Rekap Keuangan Toko" active={activePage === 'toko-rekap'} onClick={() => navigateTo('toko-rekap')} />
                  <div className="pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
                    Stok & Inventaris
                  </div>
                  <SidebarSubItem label="Dashboard Stok" active={activePage === 'stok-dashboard'} onClick={() => navigateTo('stok-dashboard')} />
                  <SidebarSubItem label="Master Data Barang" active={activePage === 'stok-master'} onClick={() => navigateTo('stok-master')} />
                  <SidebarSubItem label="Barang Masuk" active={activePage === 'stok-masuk'} onClick={() => navigateTo('stok-masuk')} />
                  <SidebarSubItem label="Barang Keluar" active={activePage === 'stok-keluar'} onClick={() => navigateTo('stok-keluar')} />
                  <SidebarSubItem label="Harga Produk" active={activePage === 'stok-harga'} onClick={() => navigateTo('stok-harga')} />
                  <SidebarSubItem label="Stock Opname" active={activePage === 'stok-opname'} onClick={() => navigateTo('stok-opname')} />
                  <SidebarSubItem label="Kartu Stok" active={activePage === 'stok-kartu'} onClick={() => navigateTo('stok-kartu')} />
                  <SidebarSubItem label="Riwayat Pergerakan Barang" active={activePage === 'stok-riwayat'} onClick={() => navigateTo('stok-riwayat')} />
                  <SidebarSubItem label="Laporan Persediaan" active={activePage === 'stok-laporan'} onClick={() => navigateTo('stok-laporan')} />
                </div>
              )}
            </div>
          )}

          {(currentUser.role === 'Admin' || currentUser.role === 'Proyek') && (
            <div>
              <button
                type="button"
                onClick={() => toggleMenu('proyek')}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
              >
                <span className="flex items-center gap-3 font-medium">
                  <Briefcase size={18} /> Keuangan Proyek
                </span>
                {openMenus.proyek ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {openMenus.proyek && (
                <div className="ml-6 mt-1 space-y-1 border-l border-white/10 pl-3">
                  <SidebarSubItem label="Daftar Proyek" active={activePage === 'proyek-daftar'} onClick={() => navigateTo('proyek-daftar')} />
                  <SidebarSubItem label="Pemasukan Proyek" active={activePage === 'proyek-masuk'} onClick={() => navigateTo('proyek-masuk')} />
                  <SidebarSubItem label="Pengeluaran Proyek" active={activePage === 'proyek-keluar'} onClick={() => navigateTo('proyek-keluar')} />
                  <SidebarSubItem label="Rekap Keuangan Proyek" active={activePage === 'proyek-rekap'} onClick={() => navigateTo('proyek-rekap')} />
                </div>
              )}
            </div>
          )}

          {currentUser.role === 'Admin' && (
            <>
              <SidebarItem icon={<FileBarChart size={18} />} label="Laporan Keseluruhan" active={activePage === 'laporan'} primaryColor={c.primaryColor} onClick={() => navigateTo('laporan')} />
              <SidebarItem icon={<History size={18} />} label="Riwayat Aktivitas" active={activePage === 'aktivitas'} primaryColor={c.primaryColor} onClick={() => navigateTo('aktivitas')} />
              <div className="pt-2 pb-1 px-3 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Tampilan</div>
              <SidebarItem icon={<Palette size={18} />} label="Kustomisasi" active={activePage === 'kustomisasi'} primaryColor={c.primaryColor} onClick={() => navigateTo('kustomisasi')} />
              <SidebarItem icon={<Sparkles size={18} />} label="Dekorasi" active={activePage === 'dekorasi'} primaryColor={c.primaryColor} onClick={() => navigateTo('dekorasi')} />
            </>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => toggleMenu('pengaturan')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-3 font-medium">
                <Settings size={18} /> Pengaturan
              </span>
              {openMenus.pengaturan ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {openMenus.pengaturan && (
              <div className="ml-6 mt-1 space-y-1 border-l border-white/10 pl-3">
                <SidebarSubItem label="Akun" active={activePage === 'pengaturan-akun'} onClick={() => navigateTo('pengaturan-akun')} />
                {currentUser.role === 'Admin' && (
                  <>
                    <SidebarSubItem label="Pengguna & Hak Akses" active={activePage === 'pengaturan-users'} onClick={() => navigateTo('pengaturan-users')} />
                    <SidebarSubItem label="Pengaturan Sistem" active={activePage === 'pengaturan-sistem'} onClick={() => navigateTo('pengaturan-sistem')} />
                    <SidebarSubItem label="Pengaturan Data" active={activePage === 'pengaturan-data'} onClick={() => navigateTo('pengaturan-data')} />
                    <SidebarSubItem label="Notifikasi" active={activePage === 'pengaturan-notif'} onClick={() => navigateTo('pengaturan-notif')} />
                  </>
                )}
              </div>
            )}
          </div>
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-rose-300 hover:bg-rose-500/20 transition-colors font-medium"
          >
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header
          className={`sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between border-b ${
            isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-white/90 border-slate-200'
          } backdrop-blur-md`}
        >
          <div className="flex items-center gap-3 flex-1 max-w-lg">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka Menu"
            >
              <Menu size={20} />
            </button>
            <div className="relative flex-1 hidden sm:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari cepat transaksi, proyek, kategori, barang..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className={`w-full pl-9 pr-4 py-2 text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifDropdown((prev) => !prev);
                  setShowProfileDropdown(false);
                }}
                className={`p-2 rounded-xl relative ${isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'}`}
                aria-label="Notifikasi"
              >
                <Bell size={20} />
                {alerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-800" />
                )}
              </button>
              {showNotifDropdown && (
                <div
                  className={`absolute right-0 mt-2 w-80 rounded-2xl shadow-xl border p-3 z-50 ${
                    isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                    <span className="font-semibold text-sm">Notifikasi ({alerts.length})</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                    {alerts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">Tidak ada peringatan baru.</div>
                    ) : (
                      alerts.map((a) => (
                        <div key={a.id} className="py-2.5 flex gap-2.5 items-start">
                          <AlertTriangle size={16} className={a.type === 'warning' ? 'text-amber-500 shrink-0 mt-0.5' : 'text-sky-500 shrink-0 mt-0.5'} />
                          <div>
                            <div className="text-xs font-semibold">{a.title}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{a.desc}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileDropdown((prev) => !prev);
                  setShowNotifDropdown(false);
                }}
                className={`flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border ${
                  isDark ? 'border-slate-700 hover:bg-slate-700' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt="avatar" className="w-7 h-7 rounded-full object-cover" />
                ) : (
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                    style={{ backgroundColor: c.primaryColor }}
                  >
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold leading-tight">{currentUser.name}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{currentUser.role}</div>
                </div>
                <ChevronDown size={14} className="text-slate-400" />
              </button>
              {showProfileDropdown && (
                <div
                  className={`absolute right-0 mt-2 w-48 rounded-2xl shadow-xl border p-1.5 z-50 ${
                    isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      navigateTo('pengaturan-akun');
                      setShowProfileDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 ${
                      isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                    }`}
                  >
                    <Settings size={15} /> Profil & Akun
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                  >
                    <LogOut size={15} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              totals={totals}
              transactions={filteredByDate}
              allTransactions={data.transactions}
              dateFilter={dateFilter}
              setDateFilter={setDateFilter}
              customStart={customStart}
              setCustomStart={setCustomStart}
              customEnd={customEnd}
              setCustomEnd={setCustomEnd}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onQuickAdd={(unit, type) =>
                setTxnModal({ open: true, unit, type, editing: null, projectId: data.projects[0]?.id || '' })
              }
              onNavigate={navigateTo}
              globalSearch={globalSearch}
            />
          )}

          {(activePage === 'toko-masuk' || activePage === 'toko-keluar') && (
            <TransactionPage
              unit="Toko"
              type={activePage === 'toko-masuk' ? 'Masuk' : 'Keluar'}
              transactions={data.transactions}
              categories={activePage === 'toko-masuk' ? data.categories.tokoMasuk : data.categories.tokoKeluar}
              projects={data.projects}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              globalSearch={globalSearch}
              onAdd={() => setTxnModal({ open: true, unit: 'Toko', type: activePage === 'toko-masuk' ? 'Masuk' : 'Keluar', editing: null, projectId: '' })}
              onEdit={(t) => setTxnModal({ open: true, unit: t.unit, type: t.type, editing: t, projectId: t.projectId || '' })}
              onDelete={(t) =>
                requestDelete('Hapus Transaksi', `Yakin ingin menghapus transaksi ${t.txnId} (${formatRupiah(t.amount)})?`, () => {
                  setData((prev) => ({ ...prev, transactions: prev.transactions.filter((x) => x.id !== t.id) }));
                  addLog('Hapus Transaksi', `Menghapus ${t.txnId} (${formatRupiah(t.amount)})`);
                  showToast('Transaksi berhasil dihapus.');
                })
              }
              onAddCategory={(newCat) => {
                const key = activePage === 'toko-masuk' ? 'tokoMasuk' : 'tokoKeluar';
                if (!data.categories[key].includes(newCat)) {
                  setData((prev) => ({ ...prev, categories: { ...prev.categories, [key]: [...prev.categories[key], newCat] } }));
                  addLog('Tambah Kategori', `Menambahkan kategori "${newCat}"`);
                  showToast('Kategori baru ditambahkan.');
                }
              }}
            />
          )}

          {activePage === 'toko-rekap' && (
            <RekapTokoView transactions={data.transactions} cardClass={cardClass} cardStyle={cardStyle} c={c} isDark={isDark} />
          )}

          {activePage === 'proyek-daftar' && (
            <DaftarProyekView
              projects={data.projects}
              transactions={data.transactions}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onSaveProject={(proj, isEdit) => {
                if (isEdit) {
                  setData((prev) => ({ ...prev, projects: prev.projects.map((p) => (p.id === proj.id ? proj : p)) }));
                  addLog('Edit Proyek', `Memperbarui ${proj.code} - ${proj.name}`);
                  showToast('Data proyek berhasil diperbarui.');
                } else {
                  setData((prev) => ({ ...prev, projects: [proj, ...prev.projects] }));
                  setSelectedProjectId(proj.id);
                  addLog('Tambah Proyek', `Menambahkan ${proj.code} - ${proj.name}`);
                  showToast('Proyek baru berhasil ditambahkan.');
                }
              }}
              onDeleteProject={(p) =>
                requestDelete('Hapus Proyek', `Hapus proyek "${p.name}" (${p.code})? Transaksi terkait tidak akan ikut terhapus.`, () => {
                  setData((prev) => ({ ...prev, projects: prev.projects.filter((x) => x.id !== p.id) }));
                  addLog('Hapus Proyek', `Menghapus ${p.code} - ${p.name}`);
                  showToast('Proyek berhasil dihapus.');
                })
              }
              onSelectRekap={(projectId) => {
                setSelectedProjectId(projectId);
                navigateTo('proyek-rekap');
              }}
            />
          )}

          {(activePage === 'proyek-masuk' || activePage === 'proyek-keluar') && (
            <TransactionPage
              unit="Proyek"
              type={activePage === 'proyek-masuk' ? 'Masuk' : 'Keluar'}
              transactions={data.transactions}
              categories={activePage === 'proyek-masuk' ? ['Pembayaran Termin', 'Uang Muka / DP', 'Pelunasan', 'Dana Tambahan'] : data.categories.proyekKeluar}
              projects={data.projects}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              globalSearch={globalSearch}
              onAdd={() => setTxnModal({ open: true, unit: 'Proyek', type: activePage === 'proyek-masuk' ? 'Masuk' : 'Keluar', editing: null, projectId: selectedProjectId || data.projects[0]?.id || '' })}
              onEdit={(t) => setTxnModal({ open: true, unit: t.unit, type: t.type, editing: t, projectId: t.projectId || '' })}
              onDelete={(t) =>
                requestDelete('Hapus Transaksi Proyek', `Yakin ingin menghapus transaksi ${t.txnId} (${formatRupiah(t.amount)})?`, () => {
                  setData((prev) => ({ ...prev, transactions: prev.transactions.filter((x) => x.id !== t.id) }));
                  addLog('Hapus Transaksi Proyek', `Menghapus ${t.txnId} (${formatRupiah(t.amount)})`);
                  showToast('Transaksi proyek berhasil dihapus.');
                })
              }
              onAddCategory={
                activePage === 'proyek-keluar'
                  ? (newCat) => {
                      if (!data.categories.proyekKeluar.includes(newCat)) {
                        setData((prev) => ({ ...prev, categories: { ...prev.categories, proyekKeluar: [...prev.categories.proyekKeluar, newCat] } }));
                        addLog('Tambah Kategori Proyek', `Menambahkan kategori "${newCat}"`);
                        showToast('Kategori baru ditambahkan.');
                      }
                    }
                  : null
              }
            />
          )}

          {activePage === 'proyek-rekap' && (
            <RekapProyekView
              projects={data.projects}
              transactions={data.transactions}
              selectedProjectId={selectedProjectId || data.projects[0]?.id || ''}
              setSelectedProjectId={setSelectedProjectId}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              warningPct={data.system.budgetWarningPct}
            />
          )}

          {activePage === 'laporan' && (
            <LaporanKeseluruhanView transactions={data.transactions} cardClass={cardClass} cardStyle={cardStyle} c={c} isDark={isDark} globalSearch={globalSearch} />
          )}

          {activePage === 'aktivitas' && (
            <RiwayatAktivitasView logs={data.logs} cardClass={cardClass} cardStyle={cardStyle} c={c} />
          )}

          {activePage === 'stok-dashboard' && (
            <DashboardStokView products={data.products || []} movements={data.stockMovements || []} cardClass={cardClass} cardStyle={cardStyle} c={c} isDark={isDark} onNavigate={navigateTo} />
          )}

          {activePage === 'stok-master' && (
            <MasterBarangView
              products={data.products || []}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              globalSearch={globalSearch}
              onSaveProduct={(prod, isEdit) => {
                if (isEdit) {
                  setData((prev) => ({ ...prev, products: prev.products.map((p) => (p.id === prod.id ? prod : p)) }));
                  addLog('Edit Master Barang', `Memperbarui ${prod.code} - ${prod.name}`);
                  showToast('Data barang berhasil diperbarui.');
                } else {
                  setData((prev) => ({ ...prev, products: [prod, ...(prev.products || [])] }));
                  addLog('Tambah Master Barang', `Menambahkan ${prod.code} - ${prod.name}`);
                  showToast('Barang baru ditambahkan ke Master Data.');
                }
              }}
              onDeleteProduct={(prod) =>
                requestDelete('Hapus Barang', `Hapus produk "${prod.name}" (${prod.code}) dari Master Data?`, () => {
                  setData((prev) => ({ ...prev, products: prev.products.filter((x) => x.id !== prod.id) }));
                  addLog('Hapus Master Barang', `Menghapus ${prod.code} - ${prod.name}`);
                  showToast('Barang berhasil dihapus.');
                })
              }
            />
          )}

          {activePage === 'stok-masuk' && (
            <BarangMasukView
              products={data.products || []}
              movements={data.stockMovements || []}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onSubmitGoodsIn={({ date, supplier, method, notes, receipt, recordExpense, items }) => {
                const finRef = recordExpense ? generateTxnId(data.system.txnPrefixTokoOut || 'WJ-TK', data.transactions, 'txnId') : null;
                let totalPurchase = 0;
                const priceEntries = [];

                items.forEach((line) => {
                  const qty = Number(line.qty || 0);
                  const cost = Number(line.costPrice || 0);
                  totalPurchase += qty * cost;
                  const prod = (data.products || []).find((p) => p.id === line.productId);
                  if (prod && line.updateCost && Number(prod.costPrice) !== cost) {
                    priceEntries.push({
                      id: 'ph-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
                      productId: prod.id,
                      productCode: prod.code,
                      productName: prod.name,
                      oldCostPrice: Number(prod.costPrice),
                      newCostPrice: cost,
                      oldSellPrice: Number(prod.sellPrice),
                      newSellPrice: Number(prod.sellPrice),
                      user: currentUser.name,
                      timestamp: new Date().toISOString(),
                      reason: `Barang Masuk dari ${supplier || 'Supplier'}`
                    });
                  }
                  recordStockMovement({
                    kind: 'IN',
                    category: 'Pembelian Barang',
                    productId: line.productId,
                    qty,
                    unitCost: cost,
                    unitPrice: prod?.sellPrice,
                    party: supplier || 'Supplier',
                    notes: notes || `Pembelian dari ${supplier}`,
                    officer: currentUser.name,
                    date,
                    financeRef: finRef
                  });
                });

                setData((prev) => {
                  const nextPriceHistory = priceEntries.length ? [...priceEntries, ...(prev.priceHistory || [])] : prev.priceHistory || [];
                  const alreadyExists = finRef ? (prev.transactions || []).some((t) => t.txnId === finRef) : true;
                  const nextTransactions =
                    recordExpense && totalPurchase > 0 && finRef && !alreadyExists
                      ? [
                          {
                            id: 't-' + Date.now(),
                            txnId: finRef,
                            unit: 'Toko',
                            type: 'Keluar',
                            projectId: null,
                            date,
                            source: 'Stok Barang Masuk',
                            category: 'Pembelian barang',
                            recipient: supplier || 'Supplier',
                            description: notes || `Pembelian stok ${items.length} jenis barang (${finRef})`,
                            amount: totalPurchase,
                            method,
                            recorder: currentUser.name,
                            proof: receipt || null
                          },
                          ...(prev.transactions || [])
                        ]
                      : prev.transactions || [];
                  return { ...prev, priceHistory: nextPriceHistory, transactions: nextTransactions };
                });

                addLog('Barang Masuk', `Mencatat ${items.length} item dari ${supplier} (${formatRupiah(totalPurchase)})`);
                showToast('Barang masuk berhasil dicatat & stok diperbarui.');
              }}
            />
          )}

          {activePage === 'stok-keluar' && (
            <BarangKeluarView
              products={data.products || []}
              movements={data.stockMovements || []}
              projects={data.projects || []}
              currentUser={currentUser}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onSubmitGoodsOut={({ date, category, recipient, notes, officer, recordIncome, recordProjectExpense, projectId, items }) => {
                const isSale = category === 'Penjualan';
                const isProject = category === 'Keperluan proyek';
                const finRef =
                  isSale && recordIncome
                    ? generateTxnId(data.system.txnPrefixTokoIn || 'WJ-TM', data.transactions, 'txnId')
                    : isProject && recordProjectExpense && projectId
                      ? generateTxnId(data.system.txnPrefixProyekOut || 'WJ-PK', data.transactions, 'txnId')
                      : null;

                let totalSaleValue = 0;
                let totalProjectCostValue = 0;

                items.forEach((line) => {
                  const prod = (data.products || []).find((p) => p.id === line.productId);
                  const qty = Number(line.qty || 0);
                  totalSaleValue += qty * Number(prod?.sellPrice || 0);
                  totalProjectCostValue += qty * Number(prod?.costPrice || 0);

                  recordStockMovement({
                    kind: 'OUT',
                    category,
                    productId: line.productId,
                    qty,
                    unitCost: prod?.costPrice,
                    unitPrice: prod?.sellPrice,
                    party: recipient || '-',
                    notes,
                    officer: officer || currentUser.name,
                    date,
                    financeRef: finRef,
                    projectId: isProject ? projectId : null
                  });
                });

                if (finRef && (totalSaleValue > 0 || totalProjectCostValue > 0)) {
                  setData((prev) => {
                    if ((prev.transactions || []).some((t) => t.txnId === finRef)) return prev;
                    if (isSale && recordIncome && totalSaleValue > 0) {
                      return {
                        ...prev,
                        transactions: [
                          {
                            id: 't-' + Date.now(),
                            txnId: finRef,
                            unit: 'Toko',
                            type: 'Masuk',
                            projectId: null,
                            date,
                            source: 'Penjualan Barang Stok',
                            category: 'Penjualan Barang',
                            recipient: recipient || 'Pelanggan',
                            description: notes || `Penjualan barang stok (${finRef})`,
                            amount: totalSaleValue,
                            method: 'Tunai',
                            recorder: officer || currentUser.name,
                            proof: null
                          },
                          ...(prev.transactions || [])
                        ]
                      };
                    }
                    if (isProject && recordProjectExpense && projectId && totalProjectCostValue > 0) {
                      const proj = (prev.projects || []).find((p) => p.id === projectId);
                      return {
                        ...prev,
                        transactions: [
                          {
                            id: 't-' + Date.now(),
                            txnId: finRef,
                            unit: 'Proyek',
                            type: 'Keluar',
                            projectId,
                            date,
                            source: 'Pemakaian Barang Toko',
                            category: 'Pembelian material',
                            recipient: proj ? proj.name : 'Proyek',
                            description: notes || `Alokasi barang keluar untuk proyek ${proj?.code || ''} (${finRef})`,
                            amount: totalProjectCostValue,
                            method: 'Transfer',
                            recorder: officer || currentUser.name,
                            proof: null
                          },
                          ...(prev.transactions || [])
                        ]
                      };
                    }
                    return prev;
                  });
                }

                addLog('Barang Keluar', `${category} (${items.length} item) ke ${recipient || '-'}`);
                showToast('Barang keluar berhasil dicatat & stok dikurangi.');
              }}
            />
          )}

          {activePage === 'stok-harga' && (
            <HargaProdukView
              products={data.products || []}
              priceHistory={data.priceHistory || []}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onUpdateSinglePrice={(productId, newCost, newSell, reason) => {
                const prod = (data.products || []).find((p) => p.id === productId);
                if (!prod) return;
                const entry = {
                  id: 'ph-' + Date.now(),
                  productId: prod.id,
                  productCode: prod.code,
                  productName: prod.name,
                  oldCostPrice: Number(prod.costPrice),
                  newCostPrice: Number(newCost),
                  oldSellPrice: Number(prod.sellPrice),
                  newSellPrice: Number(newSell),
                  user: currentUser.name,
                  timestamp: new Date().toISOString(),
                  reason: reason || 'Update harga manual'
                };
                setData((prev) => ({
                  ...prev,
                  products: prev.products.map((p) =>
                    p.id === productId
                      ? { ...p, costPrice: Number(newCost), sellPrice: Number(newSell), updatedAt: new Date().toISOString() }
                      : p
                  ),
                  priceHistory: [entry, ...(prev.priceHistory || [])]
                }));
                addLog('Update Harga Produk', `${prod.code} (${prod.name}): Jual ${formatRupiah(newSell)}`);
                showToast('Harga produk diperbarui tanpa mengubah riwayat transaksi lama.');
              }}
              onBulkAdjustSellPrice={(percentDelta, reason) => {
                const factor = 1 + Number(percentDelta) / 100;
                const newEntries = [];
                const updatedProducts = (data.products || []).map((p) => {
                  const newSell = Math.max(0, Math.round(Number(p.sellPrice) * factor));
                  newEntries.push({
                    id: 'ph-' + Date.now() + '-' + p.id,
                    productId: p.id,
                    productCode: p.code,
                    productName: p.name,
                    oldCostPrice: Number(p.costPrice),
                    newCostPrice: Number(p.costPrice),
                    oldSellPrice: Number(p.sellPrice),
                    newSellPrice: newSell,
                    user: currentUser.name,
                    timestamp: new Date().toISOString(),
                    reason: reason || `Penyesuaian massal ${percentDelta}%`
                  });
                  return { ...p, sellPrice: newSell, updatedAt: new Date().toISOString() };
                });
                setData((prev) => ({
                  ...prev,
                  products: updatedProducts,
                  priceHistory: [...newEntries, ...(prev.priceHistory || [])]
                }));
                addLog('Update Harga Massal', `Penyesuaian harga jual ${percentDelta}% untuk ${updatedProducts.length} produk`);
                showToast(`Harga jual ${updatedProducts.length} produk berhasil disesuaikan.`);
              }}
            />
          )}

          {activePage === 'stok-opname' && (
            <StockOpnameView
              products={data.products || []}
              opnameRecords={data.opnameRecords || []}
              currentUser={currentUser}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onApproveOpname={({ date, categoryFilter, inspector, notes, rows }) => {
                const opnameNo = generateTxnId('OPN', data.opnameRecords || [], 'opnameNo');
                const record = {
                  id: 'op-' + Date.now(),
                  opnameNo,
                  date,
                  categoryFilter,
                  inspector: inspector || currentUser.name,
                  approvedBy: currentUser.name,
                  status: 'Disetujui',
                  notes,
                  items: rows
                };
                setData((prev) => ({ ...prev, opnameRecords: [record, ...(prev.opnameRecords || [])] }));
                rows.forEach((r) => {
                  if (Number(r.variance) !== 0) {
                    recordStockMovement({
                      kind: 'OPNAME',
                      category: 'Stock Opname',
                      productId: r.productId,
                      qty: Math.abs(Number(r.variance)),
                      party: `Opname (${opnameNo})`,
                      notes: r.note || notes || `Selisih opname ${r.variance > 0 ? '+' : ''}${r.variance}`,
                      officer: currentUser.name,
                      date,
                      setExactStock: Number(r.physicalStock)
                    });
                  }
                });
                addLog('Stock Opname Disetujui', `${opnameNo} oleh ${currentUser.name}`);
                showToast(`Stock opname ${opnameNo} disetujui & stok sistem diperbarui.`);
              }}
              onDeleteOpname={(rec) => {
                if (currentUser.role !== 'Admin') {
                  showToast('Hanya Admin yang diizinkan menghapus riwayat stock opname.', 'error');
                  return;
                }
                requestDelete('Hapus Riwayat Stock Opname', `Hapus catatan opname ${rec.opnameNo}?`, () => {
                  setData((prev) => ({ ...prev, opnameRecords: (prev.opnameRecords || []).filter((x) => x.id !== rec.id) }));
                  addLog('Hapus Stock Opname', `Menghapus ${rec.opnameNo}`);
                  showToast('Riwayat stock opname dihapus.');
                });
              }}
            />
          )}

          {activePage === 'stok-kartu' && (
            <KartuStokView products={data.products || []} movements={data.stockMovements || []} cardClass={cardClass} cardStyle={cardStyle} c={c} isDark={isDark} />
          )}

          {activePage === 'stok-riwayat' && (
            <RiwayatPergerakanView
              movements={data.stockMovements || []}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
              onReverse={(m) =>
                requestDelete(
                  'Batalkan / Reversal Transaksi Stok',
                  `Batalkan pergerakan ${m.refNo} (${m.productName})? Riwayat asli akan ditandai dibatalkan dan saldo stok akan dikoreksi.`,
                  () => reverseStockMovement(m),
                  'Ya, Reversal'
                )
              }
            />
          )}

          {activePage === 'stok-laporan' && (
            <LaporanPersediaanView products={data.products || []} cardClass={cardClass} cardStyle={cardStyle} c={c} isDark={isDark} />
          )}

          {activePage === 'kustomisasi' && (
            <KustomisasiView
              customization={data.customization}
              onSave={(newCust) => {
                setData((prev) => ({ ...prev, customization: newCust }));
                addLog('Kustomisasi Tampilan', 'Menyimpan pengaturan tampilan aplikasi');
                showToast('Pengaturan tampilan berhasil disimpan.');
              }}
              cardClass={cardClass}
              cardStyle={cardStyle}
              isDark={isDark}
            />
          )}

          {activePage === 'dekorasi' && (
            <DekorasiView
              customization={data.customization}
              currentUser={currentUser}
              onApply={(patch) => {
                setData((prev) => ({ ...prev, customization: { ...prev.customization, ...patch } }));
                addLog('Dekorasi', 'Menerapkan tema/dekorasi baru');
                showToast('Dekorasi berhasil diterapkan.');
              }}
              onUpdateAvatar={(avatar) => {
                setData((prev) => ({ ...prev, users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, avatar } : u)) }));
                setCurrentUser((prev) => ({ ...prev, avatar }));
                showToast('Foto profil diperbarui.');
              }}
              cardClass={cardClass}
              cardStyle={cardStyle}
            />
          )}

          {activePage === 'pengaturan-akun' && (
            <PengaturanAkunView
              currentUser={currentUser}
              onUpdateProfile={(updated) => {
                setData((prev) => ({ ...prev, users: prev.users.map((u) => (u.id === updated.id ? updated : u)) }));
                setCurrentUser(updated);
                addLog('Update Profil', `Memperbarui profil akun ${updated.name}`);
                showToast('Profil akun berhasil diperbarui.');
              }}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
            />
          )}

          {activePage === 'pengaturan-users' && (
            <PengaturanUsersView
              users={data.users}
              currentUser={currentUser}
              onSaveUser={(user, isEdit) => {
                if (isEdit) {
                  setData((prev) => ({ ...prev, users: prev.users.map((u) => (u.id === user.id ? user : u)) }));
                  addLog('Edit Pengguna', `Memperbarui akun ${user.email} (${user.role})`);
                  showToast('Pengguna berhasil diperbarui.');
                } else {
                  setData((prev) => ({ ...prev, users: [...prev.users, user] }));
                  addLog('Tambah Pengguna', `Menambahkan akun ${user.email} (${user.role})`);
                  showToast('Pengguna baru ditambahkan.');
                }
              }}
              onDeleteUser={(u) =>
                requestDelete('Hapus Pengguna', `Hapus akun ${u.name} (${u.email})?`, () => {
                  setData((prev) => ({ ...prev, users: prev.users.filter((x) => x.id !== u.id) }));
                  addLog('Hapus Pengguna', `Menghapus akun ${u.email}`);
                  showToast('Pengguna berhasil dihapus.');
                })
              }
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
            />
          )}

          {activePage === 'pengaturan-sistem' && (
            <PengaturanSistemView
              system={data.system}
              onSaveSystem={(sys) => {
                setData((prev) => ({ ...prev, system: sys }));
                addLog('Pengaturan Sistem', 'Memperbarui konfigurasi sistem');
                showToast('Pengaturan sistem disimpan.');
              }}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
            />
          )}

          {activePage === 'pengaturan-data' && (
            <PengaturanDataView
              data={data}
              onRestore={(parsed) => {
                setData((prev) => ({
                  ...prev,
                  ...parsed,
                  customization: { ...DEFAULT_CUSTOMIZATION, ...(parsed.customization || {}) },
                  system: { ...DEFAULT_SYSTEM, ...(parsed.system || {}) }
                }));
                showToast('Database berhasil dipulihkan!');
              }}
              onReset={() =>
                requestDelete('Reset Data Sample', 'Semua data saat ini akan dikembalikan ke data contoh awal. Lanjutkan?', () => {
                  const fresh = {
                    users: DEFAULT_USERS,
                    categories: DEFAULT_CATEGORIES,
                    projects: DEFAULT_PROJECTS,
                    transactions: DEFAULT_TRANSACTIONS,
                    logs: DEFAULT_LOGS,
                    customization: DEFAULT_CUSTOMIZATION,
                    system: DEFAULT_SYSTEM,
                    products: DEFAULT_PRODUCTS,
                    stockMovements: DEFAULT_STOCK_MOVEMENTS,
                    priceHistory: DEFAULT_PRICE_HISTORY,
                    opnameRecords: DEFAULT_OPNAME_RECORDS
                  };
                  setData(fresh);
                  showToast('Data berhasil direset ke contoh awal.');
                }, 'Ya, Reset')
              }
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
            />
          )}

          {activePage === 'pengaturan-notif' && (
            <PengaturanNotifView
              system={data.system}
              onSave={(sys) => {
                setData((prev) => ({ ...prev, system: sys }));
                showToast('Pengaturan notifikasi disimpan.');
              }}
              cardClass={cardClass}
              cardStyle={cardStyle}
              c={c}
              isDark={isDark}
            />
          )}
        </main>
      </div>

      {txnModal.open && (
        <TransactionModal
          modalState={txnModal}
          onClose={() => setTxnModal({ ...txnModal, open: false, editing: null })}
          categories={data.categories}
          projects={data.projects}
          currentUser={currentUser}
          system={data.system}
          existingTxns={data.transactions}
          isDark={isDark}
          onSave={(txn, isEdit) => {
            if (isEdit) {
              setData((prev) => ({ ...prev, transactions: prev.transactions.map((t) => (t.id === txn.id ? txn : t)) }));
              addLog('Edit Transaksi', `${txn.txnId} (${formatRupiah(txn.amount)})`);
              showToast('Transaksi berhasil diperbarui.');
            } else {
              setData((prev) => ({ ...prev, transactions: [txn, ...(prev.transactions || [])] }));
              addLog(`Tambah ${txn.type === 'Masuk' ? 'Pemasukan' : 'Pengeluaran'} ${txn.unit}`, `${txn.txnId} sebesar ${formatRupiah(txn.amount)}`);
              if (txn.type === 'Keluar' && Number(txn.amount) >= Number(data.system.expenseThreshold || 0)) {
                showToast(`Peringatan: Pengeluaran melebihi batas ${formatRupiah(data.system.expenseThreshold)}!`, 'warning');
              } else {
                showToast('Transaksi berhasil dicatat.');
              }
            }
            setTxnModal({ ...txnModal, open: false, editing: null });
          }}
        />
      )}

      {confirmModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`max-w-md w-full rounded-2xl p-6 shadow-2xl border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center gap-3 text-rose-500 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center">
                <AlertTriangle size={20} />
              </div>
              <h3 className="text-lg font-bold">{confirmModal.title}</h3>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-300 mb-6">{confirmModal.message}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmModal(null)} className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700">
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700"
              >
                {confirmModal.confirmLabel || 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[110] flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium text-white transition-all ${toast.type === 'error' ? 'bg-rose-600' : toast.type === 'warning' ? 'bg-amber-600' : 'bg-emerald-600'}`}>
          {toast.type === 'error' || toast.type === 'warning' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SIDEBAR HELPERS
// ============================================================================

function SidebarItem({ icon, label, active, onClick, primaryColor }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
        active ? 'text-white shadow-md' : 'text-slate-300 hover:bg-white/10 hover:text-white'
      }`}
      style={active ? { backgroundColor: primaryColor } : {}}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function SidebarSubItem({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-lg text-[0.9em] transition-colors ${
        active ? 'bg-white/15 text-white font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'
      }`}
    >
      {label}
    </button>
  );
}

// ============================================================================
// LOGIN SCREEN COMPONENT
// ============================================================================

function LoginScreen({ users, system, onLogin }) {
  const [identifier, setIdentifier] = useState('admin@waterjaya.com');
  const [password, setPassword] = useState('admin123');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = identifier.trim().toLowerCase();
    const found = users.find((u) => (u.email.toLowerCase() === q || u.username.toLowerCase() === q) && u.password === password);
    if (!found) {
      setError('Username/email atau password salah. Silakan coba lagi.');
      return;
    }
    setError('');
    onLogin(found);
  };

  const quickFill = (roleKey) => {
    const target = users.find((u) => u.role.toLowerCase() === roleKey.toLowerCase());
    if (target) {
      setIdentifier(target.email);
      setPassword(target.password);
      setError('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-slate-900 to-sky-900 text-white">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-2xl bg-sky-500 flex items-center justify-center shadow-lg">
                <Droplets size={24} className="text-white" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-wide">WATER JAYA</h1>
                <p className="text-xs text-sky-300 uppercase tracking-widest">Management System</p>
              </div>
            </div>
            <h2 className="text-3xl font-bold leading-tight mb-4">Kelola Keuangan Toko, Stok & Proyek Lebih Rapi dan Akurat.</h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Sistem informasi manajemen keuangan dan inventaris terpadu untuk pencatatan harian, kontrol stok barang, pemantauan anggaran proyek, dan laporan otomatis.
            </p>
          </div>
          <div className="text-xs text-slate-400">© 2026 {system.companyName} • Zona Waktu WIB</div>
        </div>

        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="flex md:hidden items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center text-white">
                <Droplets size={20} />
              </div>
              <span className="font-bold text-slate-900">WATER JAYA</span>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">Selamat Datang</h3>
            <p className="text-sm text-slate-500 mt-1">Masuk ke akun Anda untuk melanjutkan.</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
              <AlertTriangle size={15} /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username / Email</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@waterjaya.com"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 pr-11 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Tampilkan Password"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-lg shadow-sky-600/20 transition-all">
              Masuk ke Dashboard
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">Akun Demo Cepat (Klik untuk mengisi)</p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => quickFill('Admin')} className="p-2 rounded-xl border border-slate-200 hover:border-sky-500 hover:bg-sky-50 text-center transition-colors">
                <div className="text-xs font-bold text-slate-800">Admin</div>
                <div className="text-[10px] text-slate-500">Akses Penuh</div>
              </button>
              <button type="button" onClick={() => quickFill('Toko')} className="p-2 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-center transition-colors">
                <div className="text-xs font-bold text-slate-800">Toko</div>
                <div className="text-[10px] text-slate-500">Toko & Stok</div>
              </button>
              <button type="button" onClick={() => quickFill('Proyek')} className="p-2 rounded-xl border border-slate-200 hover:border-amber-500 hover:bg-amber-50 text-center transition-colors">
                <div className="text-xs font-bold text-slate-800">Proyek</div>
                <div className="text-[10px] text-slate-500">Khusus Proyek</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// DASHBOARD VIEW
// ============================================================================

function DashboardView({
  currentUser, totals, transactions, allTransactions,
  dateFilter, setDateFilter, customStart, setCustomStart, customEnd, setCustomEnd,
  cardClass, cardStyle, c, isDark, onQuickAdd, onNavigate, globalSearch
}) {
  const chartData = useMemo(() => {
    const map = {};
    transactions.forEach((t) => {
      const label = (t.date || getTodayISO()).slice(5);
      if (!map[label]) map[label] = { name: label, Pemasukan: 0, Pengeluaran: 0 };
      if (t.type === 'Masuk') map[label].Pemasukan += Number(t.amount || 0);
      else map[label].Pengeluaran += Number(t.amount || 0);
    });
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [transactions]);

  const compareUnitData = [
    { name: 'Toko', Pemasukan: totals.tokoMasuk, Pengeluaran: totals.tokoKeluar },
    { name: 'Proyek', Pemasukan: totals.proyekMasuk, Pengeluaran: totals.proyekKeluar }
  ];

  const recentTxns = useMemo(() => {
    const roleFiltered = currentUser.role === 'Admin' ? allTransactions : allTransactions.filter((t) => t.unit === currentUser.role);
    const searched = globalSearch
      ? roleFiltered.filter(
          (t) =>
            (t.txnId || '').toLowerCase().includes(globalSearch.toLowerCase()) ||
            (t.description || '').toLowerCase().includes(globalSearch.toLowerCase()) ||
            (t.category || '').toLowerCase().includes(globalSearch.toLowerCase())
        )
      : roleFiltered;
    return searched.slice(0, 6);
  }, [allTransactions, currentUser.role, globalSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold tracking-tight" style={{ fontSize: `${c.headingSize}px` }}>Dashboard Utama</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ringkasan kondisi keuangan {currentUser.role === 'Admin' ? 'Toko & Proyek' : currentUser.role} • {formatDateID(getTodayISO())}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'today', label: 'Hari ini' },
            { id: 'week', label: 'Minggu ini' },
            { id: 'month', label: 'Bulan ini' },
            { id: 'year', label: 'Tahun ini' },
            { id: 'custom', label: 'Rentang Tanggal' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDateFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                dateFilter === f.id ? 'text-white border-transparent shadow-sm' : isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
              }`}
              style={dateFilter === f.id ? { backgroundColor: c.primaryColor } : {}}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {dateFilter === 'custom' && (
        <div className={`${cardClass} p-4 flex flex-wrap items-center gap-4`} style={cardStyle}>
          <div className="flex items-center gap-2 text-sm">
            <Calendar size={16} className="text-sky-500" />
            <span className="font-medium">Dari:</span>
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className={`px-3 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">Sampai:</span>
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className={`px-3 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {(currentUser.role === 'Admin' || currentUser.role === 'Toko') && (
          <>
            <StatCard title="Pemasukan Toko" value={formatRupiah(totals.tokoMasuk)} icon={<ArrowUpRight />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
            <StatCard title="Pengeluaran Toko" value={formatRupiah(totals.tokoKeluar)} icon={<ArrowDownRight />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
          </>
        )}
        {(currentUser.role === 'Admin' || currentUser.role === 'Proyek') && (
          <>
            <StatCard title="Pemasukan Proyek" value={formatRupiah(totals.proyekMasuk)} icon={<TrendingUp />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
            <StatCard title="Pengeluaran Proyek" value={formatRupiah(totals.proyekKeluar)} icon={<TrendingDown />} color="amber" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(currentUser.role === 'Admin' || currentUser.role === 'Toko') && (
          <div className={`${cardClass} p-5 flex items-center justify-between`} style={cardStyle}>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saldo Toko</div>
              <div className="font-bold mt-1" style={{ fontSize: `${c.numberSize}px` }}>{formatRupiah(totals.saldoToko)}</div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center">
              <Store size={22} />
            </div>
          </div>
        )}
        {(currentUser.role === 'Admin' || currentUser.role === 'Proyek') && (
          <div className={`${cardClass} p-5 flex items-center justify-between`} style={cardStyle}>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saldo Proyek</div>
              <div className="font-bold mt-1" style={{ fontSize: `${c.numberSize}px` }}>{formatRupiah(totals.saldoProyek)}</div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-900/40 text-sky-600 flex items-center justify-center">
              <Briefcase size={22} />
            </div>
          </div>
        )}
        {currentUser.role === 'Admin' && (
          <div
            className="p-5 flex items-center justify-between text-white shadow-lg"
            style={{ borderRadius: `${c.cardRadius}px`, background: `linear-gradient(135deg, ${c.sidebarColor}, ${c.primaryColor})` }}
          >
            <div>
              <div className="text-xs font-medium text-sky-100">Total Keseluruhan Saldo</div>
              <div className="font-bold mt-1" style={{ fontSize: `${c.numberSize + 2}px` }}>{formatRupiah(totals.totalSaldo)}</div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center">
              <Wallet size={22} />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${cardClass} p-5 lg:col-span-2`} style={cardStyle}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm">Tren Pemasukan vs Pengeluaran</h3>
            <div className="flex gap-2">
              <button type="button" onClick={() => onQuickAdd(currentUser.role === 'Proyek' ? 'Proyek' : 'Toko', 'Masuk')} className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold">
                + Pemasukan
              </button>
              <button type="button" onClick={() => onQuickAdd(currentUser.role === 'Proyek' ? 'Proyek' : 'Toko', 'Keluar')} className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold">
                + Pengeluaran
              </button>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke={isDark ? '#94a3b8' : '#64748b'} />
                <YAxis tickFormatter={formatShortRupiah} tick={{ fontSize: 11 }} stroke={isDark ? '#94a3b8' : '#64748b'} />
                <Tooltip formatter={(val) => formatRupiah(val)} />
                <Legend />
                <Area type="monotone" dataKey="Pemasukan" stroke="#10b981" fillOpacity={1} fill="url(#colorIn)" strokeWidth={2} />
                <Area type="monotone" dataKey="Pengeluaran" stroke="#ef4444" fillOpacity={1} fill="url(#colorOut)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardClass} p-5`} style={cardStyle}>
          <h3 className="font-bold text-sm mb-4">Perbandingan Toko & Proyek</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareUnitData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
                <XAxis dataKey="name" stroke={isDark ? '#94a3b8' : '#64748b'} />
                <YAxis tickFormatter={formatShortRupiah} tick={{ fontSize: 11 }} stroke={isDark ? '#94a3b8' : '#64748b'} />
                <Tooltip formatter={(val) => formatRupiah(val)} />
                <Legend />
                <Bar dataKey="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Pengeluaran" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="p-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-sm">Aktivitas Transaksi Terbaru</h3>
          {currentUser.role === 'Admin' && (
            <button type="button" onClick={() => onNavigate('laporan')} className="text-xs font-semibold text-sky-600 hover:underline">
              Lihat Semua →
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-5 py-3">No. Transaksi</th>
                <th className="px-5 py-3">Unit</th>
                <th className="px-5 py-3">Kategori / Keterangan</th>
                <th className="px-5 py-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {recentTxns.map((t) => (
                <tr key={t.id} className={isDark ? 'hover:bg-slate-700/40' : 'hover:bg-slate-50'}>
                  <td className="px-5 py-3 whitespace-nowrap">{formatDateID(t.date)}</td>
                  <td className="px-5 py-3 font-mono text-xs">{t.txnId}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${t.unit === 'Toko' ? 'bg-sky-100 text-sky-700' : 'bg-purple-100 text-purple-700'}`}>
                      {t.unit}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="font-medium">{t.category}</div>
                    <div className="text-xs text-slate-400 truncate max-w-xs">{t.description}</div>
                  </td>
                  <td className={`px-5 py-3 text-right font-bold whitespace-nowrap ${t.type === 'Masuk' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {t.type === 'Masuk' ? '+' : '-'} {formatRupiah(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color, cardClass, cardStyle, numSize }) {
  const colorMap = {
    emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40',
    rose: 'bg-rose-100 text-rose-600 dark:bg-rose-900/40',
    sky: 'bg-sky-100 text-sky-600 dark:bg-sky-900/40',
    amber: 'bg-amber-100 text-amber-600 dark:bg-amber-900/40'
  };
  return (
    <div className={`${cardClass} p-5 flex items-start justify-between`} style={cardStyle}>
      <div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</div>
        <div className="font-bold mt-2 tracking-tight" style={{ fontSize: `${numSize}px` }}>{value}</div>
      </div>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorMap[color] || colorMap.sky}`}>
        {icon}
      </div>
    </div>
  );
}

// ============================================================================
// TRANSACTION PAGE & MODAL
// ============================================================================

function TransactionPage({
  unit, type, transactions, projects, cardClass, cardStyle, c, isDark,
  globalSearch, onAdd, onEdit, onDelete, onAddCategory
}) {
  const [search, setSearch] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [previewProof, setPreviewProof] = useState(null);

  const list = useMemo(() => {
    const q = (search || globalSearch).toLowerCase();
    return transactions.filter((t) => {
      if (t.unit !== unit || t.type !== type) return false;
      if (!q) return true;
      return (
        (t.txnId || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.recipient || '').toLowerCase().includes(q) ||
        String(t.amount).includes(q)
      );
    });
  }, [transactions, unit, type, search, globalSearch]);

  const totalAmount = list.reduce((a, b) => a + Number(b.amount || 0), 0);

  const handleExportCSV = () => {
    downloadCSV(
      `water-jaya-${unit.toLowerCase()}-${type.toLowerCase()}.csv`,
      ['No Transaksi', 'Tanggal', 'Unit', 'Jenis', 'Proyek', 'Kategori', 'Penerima/Sumber', 'Keterangan', 'Metode', 'Nominal', 'Pencatat'],
      list.map((t) => {
        const proj = projects.find((p) => p.id === t.projectId);
        return [t.txnId, t.date, t.unit, t.type, proj ? proj.name : '-', t.category, t.recipient || t.source, t.description, t.method, t.amount, t.recorder];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>
            {type === 'Masuk' ? 'Pemasukan' : 'Pengeluaran'} {unit}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Total tercatat: <span className="font-bold text-slate-800 dark:text-white">{formatRupiah(totalAmount)}</span> ({list.length} transaksi)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExportCSV} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700">
            <Download size={15} /> Ekspor CSV
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow-md"
            style={{ backgroundColor: type === 'Masuk' ? '#059669' : '#e11d48' }}
          >
            <Plus size={16} /> Tambah {type === 'Masuk' ? 'Pemasukan' : 'Pengeluaran'}
          </button>
        </div>
      </div>

      <div className={`${cardClass} p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3`} style={cardStyle}>
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari no. transaksi, kategori, nominal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-sky-500 ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}
          />
        </div>
        {onAddCategory && (
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Tambah kategori baru..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className={`px-3 py-2 text-xs rounded-xl border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}
            />
            <button
              type="button"
              onClick={() => {
                if (newCatName.trim()) {
                  onAddCategory(newCatName.trim());
                  setNewCatName('');
                }
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: c.primaryColor }}
            >
              + Kategori
            </button>
          </div>
        )}
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. TXN</th>
                {unit === 'Proyek' && <th className="px-4 py-3">Proyek</th>}
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan / Penerima</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3 text-center">Bukti</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={unit === 'Proyek' ? 9 : 8} className="py-10 text-center text-slate-400">Belum ada data transaksi.</td>
                </tr>
              ) : (
                list.map((t) => {
                  const proj = projects.find((p) => p.id === t.projectId);
                  return (
                    <tr key={t.id} className={isDark ? 'hover:bg-slate-700/40' : 'hover:bg-slate-50'}>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDateID(t.date)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{t.txnId}</td>
                      {unit === 'Proyek' && <td className="px-4 py-3 text-xs font-medium">{proj ? proj.name : '-'}</td>}
                      <td className="px-4 py-3 font-medium">{t.category}</td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold">{t.recipient || t.source || '-'}</div>
                        <div className="text-xs text-slate-400 truncate max-w-xs">{t.description}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{t.method}</td>
                      <td className={`px-4 py-3 text-right font-bold whitespace-nowrap ${type === 'Masuk' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {formatRupiah(t.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {t.proof ? (
                          <button type="button" onClick={() => setPreviewProof(t.proof)} className="text-sky-600 hover:underline text-xs font-medium">Lihat</button>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button type="button" onClick={() => onEdit(t)} className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/30" aria-label="Edit Transaksi"><Edit3 size={15} /></button>
                          <button type="button" onClick={() => onDelete(t)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30" aria-label="Hapus Transaksi"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {previewProof && (
        <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4" onClick={() => setPreviewProof(null)}>
          <div className="bg-white rounded-2xl p-4 max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <span className="font-bold text-slate-800">Bukti Transaksi</span>
              <button type="button" onClick={() => setPreviewProof(null)} className="p-1 hover:bg-slate-100 rounded text-slate-700"><X size={18} /></button>
            </div>
            <img src={previewProof} alt="Bukti" className="w-full max-h-[70vh] object-contain rounded-xl border" />
          </div>
        </div>
      )}
    </div>
  );
}

function TransactionModal({ modalState, onClose, categories, projects, currentUser, system, existingTxns, isDark, onSave }) {
  const editing = modalState.editing;
  const [unit, setUnit] = useState(editing?.unit || modalState.unit);
  const [type, setType] = useState(editing?.type || modalState.type);
  const [projectId, setProjectId] = useState(editing?.projectId || modalState.projectId || projects[0]?.id || '');
  const [date, setDate] = useState(editing?.date || getTodayISO());
  const [category, setCategory] = useState(editing?.category || '');
  const [recipient, setRecipient] = useState(editing?.recipient || editing?.source || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [amount, setAmount] = useState(editing?.amount ?? '');
  const [method, setMethod] = useState(editing?.method || 'Tunai');
  const [proof, setProof] = useState(editing?.proof || null);

  const catOptions = useMemo(() => {
    if (unit === 'Toko') return type === 'Masuk' ? categories.tokoMasuk : categories.tokoKeluar;
    return type === 'Masuk' ? ['Pembayaran Termin', 'Uang Muka / DP', 'Pelunasan', 'Dana Tambahan'] : categories.proyekKeluar;
  }, [unit, type, categories]);

  useEffect(() => {
    if (!catOptions.includes(category)) setCategory(catOptions[0] || '');
  }, [catOptions, category]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProof(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const prefix =
      unit === 'Toko'
        ? type === 'Masuk' ? system.txnPrefixTokoIn : system.txnPrefixTokoOut
        : type === 'Masuk' ? system.txnPrefixProyekIn : system.txnPrefixProyekOut;

    onSave(
      {
        id: editing?.id || 't-' + Date.now(),
        txnId: editing?.txnId || generateTxnId(prefix, existingTxns, 'txnId'),
        unit,
        type,
        projectId: unit === 'Proyek' ? projectId : null,
        date,
        category: category || catOptions[0] || 'Lainnya',
        source: recipient,
        recipient,
        description,
        amount: Number(amount),
        method,
        recorder: editing?.recorder || currentUser.name,
        proof
      },
      Boolean(editing)
    );
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`w-full max-w-lg rounded-2xl shadow-2xl border overflow-hidden ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="font-bold text-lg">{editing ? 'Edit Transaksi' : `Catat ${type === 'Masuk' ? 'Pemasukan' : 'Pengeluaran'} ${unit}`}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Unit</label>
              <select value={unit} disabled={currentUser.role !== 'Admin' || Boolean(editing)} onChange={(e) => setUnit(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="Toko">Toko</option>
                <option value="Proyek">Proyek</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Jenis</label>
              <select value={type} onChange={(e) => setType(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="Masuk">Pemasukan</option>
                <option value="Keluar">Pengeluaran</option>
              </select>
            </div>
          </div>

          {unit === 'Proyek' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Pilih Proyek</label>
              <select required value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal</label>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nominal (Rp)</label>
              <input type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000000" className={`w-full px-3 py-2 rounded-xl border text-sm font-bold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Kategori</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                {catOptions.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Metode Pembayaran</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="Tunai">Tunai</option>
                <option value="Transfer">Transfer</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{type === 'Masuk' ? 'Sumber Pemasukan' : 'Penerima / Tujuan'}</label>
            <input type="text" required value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={type === 'Masuk' ? 'Nama pelanggan / klien' : 'Nama toko / supplier / tukang'} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Keterangan</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detail transaksi..." className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Upload Bukti Transaksi (Foto/Nota)</label>
            <input type="file" accept="image/*" onChange={handleFile} className="text-xs w-full" />
            {proof && <img src={proof} alt="preview" className="mt-2 h-24 rounded-lg border object-cover" />}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm border border-slate-300 dark:border-slate-600">Batal</button>
            <button type="submit" className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700">Simpan Transaksi</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// REKAP KEUANGAN TOKO
// ============================================================================

function RekapTokoView({ transactions, cardClass, cardStyle, c }) {
  const tokoTxns = transactions.filter((t) => t.unit === 'Toko');
  const totalMasuk = tokoTxns.filter((t) => t.type === 'Masuk').reduce((a, b) => a + Number(b.amount || 0), 0);
  const totalKeluar = tokoTxns.filter((t) => t.type === 'Keluar').reduce((a, b) => a + Number(b.amount || 0), 0);
  const saldo = totalMasuk - totalKeluar;

  const catBreakdown = useMemo(() => {
    const map = {};
    tokoTxns.filter((t) => t.type === 'Keluar').forEach((t) => {
      map[t.category] = (map[t.category] || 0) + Number(t.amount || 0);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [tokoTxns]);

  const handleExport = () => {
    downloadCSV(
      'rekap-keuangan-toko-water-jaya.csv',
      ['No TXN', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Nominal'],
      tokoTxns.map((t) => [t.txnId, t.date, t.type, t.category, t.description, t.method, t.amount])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Rekap Keuangan Toko</h1>
          <p className="text-sm text-slate-500">Laporan otomatis pemasukan, pengeluaran, dan kategori toko.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5">
            <Printer size={15} /> Cetak
          </button>
          <button type="button" onClick={handleExport} className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5" style={{ backgroundColor: c.primaryColor }}>
            <Download size={15} /> Ekspor Excel/CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Total Pemasukan Toko" value={formatRupiah(totalMasuk)} icon={<ArrowUpRight />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Pengeluaran Toko" value={formatRupiah(totalKeluar)} icon={<ArrowDownRight />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Saldo Bersih Toko" value={formatRupiah(saldo)} icon={<Wallet />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardClass} p-5`} style={cardStyle}>
          <h3 className="font-bold text-sm mb-4">Komposisi Pengeluaran per Kategori</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={catBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {catBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatRupiah(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardClass} p-5`} style={cardStyle}>
          <h3 className="font-bold text-sm mb-4">Ringkasan Kategori Pengeluaran</h3>
          <div className="space-y-3">
            {catBreakdown.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                  {item.name}
                </span>
                <span className="font-bold">{formatRupiah(item.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// DAFTAR PROYEK & REKAP PROYEK
// ============================================================================

function DaftarProyekView({ projects, transactions, cardClass, cardStyle, c, isDark, onSaveProject, onDeleteProject, onSelectRekap }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '', location: '', client: '', startDate: getTodayISO(),
    targetDate: getTodayISO(), budget: '', status: 'Perencanaan', description: ''
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', location: '', client: '', startDate: getTodayISO(), targetDate: getTodayISO(), budget: '', status: 'Perencanaan', description: '' });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ ...p });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const code = editing?.code || `PRJ-${String(projects.length + 1).padStart(3, '0')}`;
    onSaveProject({ ...form, id: editing?.id || 'p-' + Date.now(), code, budget: Number(form.budget) }, Boolean(editing));
    setModalOpen(false);
  };

  const statusBadge = (status) => {
    const map = {
      Perencanaan: 'bg-slate-100 text-slate-700',
      Berjalan: 'bg-sky-100 text-sky-700',
      Selesai: 'bg-emerald-100 text-emerald-700',
      Ditunda: 'bg-amber-100 text-amber-700'
    };
    return map[status] || map.Perencanaan;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Daftar Proyek</h1>
          <p className="text-sm text-slate-500">Kelola beberapa proyek sekaligus dengan anggaran terpisah.</p>
        </div>
        <button type="button" onClick={openAdd} className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow-md" style={{ backgroundColor: c.primaryColor }}>
          <Plus size={16} /> Tambah Proyek
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {projects.map((p) => {
          const spent = transactions.filter((t) => t.unit === 'Proyek' && t.type === 'Keluar' && t.projectId === p.id).reduce((a, b) => a + Number(b.amount || 0), 0);
          const pct = p.budget > 0 ? Math.min(100, Math.round((spent / p.budget) * 100)) : 0;
          return (
            <div key={p.id} className={`${cardClass} p-5 flex flex-col justify-between gap-4`} style={cardStyle}>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs text-slate-400">{p.code}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadge(p.status)}`}>{p.status}</span>
                </div>
                <h3 className="font-bold text-base leading-snug">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{p.client} • {p.location}</p>
                <div className="mt-4">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Realisasi Anggaran</span>
                    <span className="font-bold">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div className={`h-full rounded-full ${pct >= 80 ? 'bg-rose-500' : 'bg-sky-500'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs mt-1.5 font-medium">
                    <span>{formatRupiah(spent)}</span>
                    <span className="text-slate-400">dari {formatRupiah(p.budget)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-700">
                <button type="button" onClick={() => onSelectRekap(p.id)} className="text-xs font-semibold text-sky-600 hover:underline">Lihat Rekap →</button>
                <div className="flex gap-1">
                  <button type="button" onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"><Edit3 size={15} /></button>
                  <button type="button" onClick={() => onDeleteProject(p)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-2xl shadow-2xl border overflow-hidden ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h3 className="font-bold">{editing ? 'Edit Proyek' : 'Tambah Proyek Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3 max-h-[80vh] overflow-y-auto">
              <input required placeholder="Nama Proyek" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Nama Klien" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                <input required placeholder="Lokasi" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold">Tanggal Mulai</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Target Selesai</label>
                  <input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" required min="0" placeholder="Anggaran (Rp)" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                  <option value="Perencanaan">Perencanaan</option>
                  <option value="Berjalan">Berjalan</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Ditunda">Ditunda</option>
                </select>
              </div>
              <textarea rows={2} placeholder="Keterangan proyek..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl text-sm border">Batal</button>
                <button type="submit" className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-sky-600">Simpan Proyek</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function RekapProyekView({ projects, transactions, selectedProjectId, setSelectedProjectId, cardClass, cardStyle, c, isDark, warningPct }) {
  const project = projects.find((p) => p.id === selectedProjectId) || projects[0];
  if (!project) return <div className="text-center py-10 text-slate-400">Belum ada proyek.</div>;

  const pTxns = transactions.filter((t) => t.unit === 'Proyek' && t.projectId === project.id);
  const pemasukan = pTxns.filter((t) => t.type === 'Masuk').reduce((a, b) => a + Number(b.amount || 0), 0);
  const pengeluaran = pTxns.filter((t) => t.type === 'Keluar').reduce((a, b) => a + Number(b.amount || 0), 0);
  const sisaAnggaran = Number(project.budget || 0) - pengeluaran;
  const pct = Number(project.budget) > 0 ? Math.round((pengeluaran / Number(project.budget)) * 100) : 0;

  const compareChart = [
    { name: 'Anggaran vs Realisasi', Anggaran: Number(project.budget || 0), Realisasi: pengeluaran, Pemasukan: pemasukan }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Rekap Keuangan Proyek</h1>
          <p className="text-sm text-slate-500">Perbandingan anggaran dan realisasi pengeluaran proyek.</p>
        </div>
        <select value={project.id} onChange={(e) => setSelectedProjectId(e.target.value)} className={`px-4 py-2 rounded-xl border text-sm font-semibold ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Anggaran" value={formatRupiah(project.budget)} icon={<Briefcase />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Pemasukan" value={formatRupiah(pemasukan)} icon={<ArrowUpRight />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Pengeluaran" value={formatRupiah(pengeluaran)} icon={<ArrowDownRight />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Sisa Anggaran" value={formatRupiah(sisaAnggaran)} icon={<Wallet />} color={sisaAnggaran < 0 ? 'rose' : 'amber'} cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
      </div>

      <div className={`${cardClass} p-5`} style={cardStyle}>
        <div className="flex justify-between text-sm font-semibold mb-2">
          <span>Persentase Penggunaan Anggaran</span>
          <span className={pct >= warningPct ? 'text-rose-500' : 'text-sky-600'}>{pct}%</span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div className={`h-full transition-all ${pct >= warningPct ? 'bg-rose-500' : 'bg-sky-600'}`} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        {pct >= warningPct && (
          <p className="text-xs text-rose-500 mt-2 flex items-center gap-1.5 font-medium">
            <AlertTriangle size={14} /> Peringatan: Pengeluaran telah mencapai atau melebihi {warningPct}% dari anggaran proyek!
          </p>
        )}
      </div>

      <div className={`${cardClass} p-5`} style={cardStyle}>
        <h3 className="font-bold text-sm mb-4">Grafik Anggaran vs Realisasi Pengeluaran</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={compareChart}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
              <XAxis dataKey="name" />
              <YAxis tickFormatter={formatShortRupiah} />
              <Tooltip formatter={(v) => formatRupiah(v)} />
              <Legend />
              <Bar dataKey="Anggaran" fill="#0284c7" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Realisasi" fill="#ef4444" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LAPORAN KESELURUHAN & RIWAYAT AKTIVITAS
// ============================================================================

function LaporanKeseluruhanView({ transactions, cardClass, cardStyle, c, isDark, globalSearch }) {
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (unitFilter !== 'ALL' && t.unit !== unitFilter) return false;
      if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
      if (globalSearch) {
        const q = globalSearch.toLowerCase();
        return (t.txnId || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q) || (t.category || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [transactions, unitFilter, typeFilter, globalSearch]);

  const sum = (arr) => arr.reduce((a, b) => a + Number(b.amount || 0), 0);
  const tokoIn = sum(transactions.filter((t) => t.unit === 'Toko' && t.type === 'Masuk'));
  const tokoOut = sum(transactions.filter((t) => t.unit === 'Toko' && t.type === 'Keluar'));
  const proyIn = sum(transactions.filter((t) => t.unit === 'Proyek' && t.type === 'Masuk'));
  const proyOut = sum(transactions.filter((t) => t.unit === 'Proyek' && t.type === 'Keluar'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Laporan Keseluruhan</h1>
          <p className="text-sm text-slate-500">Gabungan laporan keuangan Toko dan seluruh Proyek.</p>
        </div>
        <button
          type="button"
          onClick={() => downloadCSV('laporan-keseluruhan-water-jaya.csv', ['Tanggal', 'No TXN', 'Unit', 'Jenis', 'Kategori', 'Keterangan', 'Nominal'], filtered.map((t) => [t.date, t.txnId, t.unit, t.type, t.category, t.description, t.amount]))}
          className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5"
          style={{ backgroundColor: c.primaryColor }}
        >
          <Download size={15} /> Ekspor CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Pemasukan Toko" value={formatRupiah(tokoIn)} icon={<Store />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={Math.max(16, c.numberSize - 2)} />
        <StatCard title="Pengeluaran Toko" value={formatRupiah(tokoOut)} icon={<Store />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={Math.max(16, c.numberSize - 2)} />
        <StatCard title="Pemasukan Proyek" value={formatRupiah(proyIn)} icon={<Briefcase />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={Math.max(16, c.numberSize - 2)} />
        <StatCard title="Pengeluaran Proyek" value={formatRupiah(proyOut)} icon={<Briefcase />} color="amber" cardClass={cardClass} cardStyle={cardStyle} numSize={Math.max(16, c.numberSize - 2)} />
      </div>

      <div className={`${cardClass} p-4 flex flex-wrap gap-3`} style={cardStyle}>
        <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} className={`px-3 py-2 rounded-xl border text-xs font-semibold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
          <option value="ALL">Semua Unit (Toko & Proyek)</option>
          <option value="Toko">Toko Saja</option>
          <option value="Proyek">Proyek Saja</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={`px-3 py-2 rounded-xl border text-xs font-semibold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
          <option value="ALL">Semua Jenis</option>
          <option value="Masuk">Pemasukan Saja</option>
          <option value="Keluar">Pengeluaran Saja</option>
        </select>
        <div className="ml-auto text-sm font-bold flex items-center">
          Saldo Bersih Gabungan: <span className="ml-2 text-sky-600">{formatRupiah(tokoIn + proyIn - (tokoOut + proyOut))}</span>
        </div>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No TXN</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateID(t.date)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{t.txnId}</td>
                  <td className="px-4 py-3">{t.unit}</td>
                  <td className="px-4 py-3">{t.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{t.description}</td>
                  <td className={`px-4 py-3 text-right font-bold ${t.type === 'Masuk' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {t.type === 'Masuk' ? '+' : '-'} {formatRupiah(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RiwayatAktivitasView({ logs, cardClass, cardStyle, c }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Riwayat Aktivitas</h1>
        <p className="text-sm text-slate-500">Log audit seluruh perubahan data dan aktivitas pengguna (WIB).</p>
      </div>
      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {logs.map((l) => (
            <div key={l.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{l.action}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 font-semibold">{l.role}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{l.user} — {l.detail}</div>
              </div>
              <div className="text-xs font-mono text-slate-400 whitespace-nowrap">{formatDateTimeWIB(l.timestamp)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// KUSTOMISASI TAMPILAN VIEW
// ============================================================================

function KustomisasiView({ customization, onSave, cardClass, cardStyle, isDark }) {
  const [draft, setDraft] = useState(() => ({
    ...DEFAULT_CUSTOMIZATION,
    ...customization,
    textColors: { ...DEFAULT_CUSTOMIZATION.textColors, ...(customization?.textColors || {}) },
    financeColors: { ...DEFAULT_CUSTOMIZATION.financeColors, ...(customization?.financeColors || {}) },
    componentColors: { ...DEFAULT_CUSTOMIZATION.componentColors, ...(customization?.componentColors || {}) },
    customPresets: Array.isArray(customization?.customPresets) ? customization.customPresets : []
  }));
  const [activeTab, setActiveTab] = useState('mode');
  const [newPresetName, setNewPresetName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const handleModeChange = (mode) => {
    let nextDark = draft.darkMode;
    if (mode === 'light') nextDark = false;
    else if (mode === 'dark') nextDark = true;
    else if (mode === 'auto' && typeof window !== 'undefined' && window.matchMedia) {
      nextDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    setDraft((prev) => ({ ...prev, themeMode: mode, darkMode: nextDark }));
  };

  const applyBuiltInPreset = (preset) => {
    setDraft((prev) => ({
      ...prev,
      themePreset: preset.name,
      primaryColor: preset.primaryColor,
      sidebarColor: preset.sidebarColor,
      darkMode: preset.darkMode,
      themeMode: preset.themeMode,
      glassCards: preset.glassCards,
      bgType: preset.bgType,
      bgValue: preset.bgValue,
      componentColors: { ...prev.componentColors, ...(preset.componentColors || {}) }
    }));
  };

  const updateGroupColor = (group, key, value) => {
    setDraft((prev) => ({
      ...prev,
      [group]: { ...(prev[group] || {}), [key]: value },
      ...(group === 'componentColors' && key === 'sidebarBg' ? { sidebarColor: value } : {}),
      ...(group === 'componentColors' && key === 'buttonBg' ? { primaryColor: value } : {})
    }));
  };

  const resetGroupColor = (group, key) => {
    const defVal = DEFAULT_CUSTOMIZATION[group]?.[key];
    if (defVal) updateGroupColor(group, key, defVal);
  };

  const handleBgUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setDraft((prev) => ({ ...prev, bgType: 'image', bgValue: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleSaveCustomPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const { customPresets, ...snapshot } = draft;
    const newPreset = { id: 'cp-' + Date.now(), name: trimmed, createdAt: new Date().toISOString(), config: snapshot };
    setDraft((prev) => ({ ...prev, themePreset: trimmed, customPresets: [newPreset, ...(prev.customPresets || [])] }));
    setNewPresetName('');
  };

  const handleApplyCustomPreset = (preset) => {
    setDraft((prev) => ({ ...DEFAULT_CUSTOMIZATION, ...preset.config, themePreset: preset.name, customPresets: prev.customPresets }));
  };

  const handleRenamePreset = (id) => {
    const trimmed = renameText.trim();
    if (!trimmed) return;
    setDraft((prev) => ({ ...prev, customPresets: (prev.customPresets || []).map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }));
    setRenamingId(null);
    setRenameText('');
  };

  const handleDeletePreset = (id) => {
    setDraft((prev) => ({ ...prev, customPresets: (prev.customPresets || []).filter((p) => p.id !== id) }));
  };

  const handleResetAll = () => {
    setDraft((prev) => ({ ...DEFAULT_CUSTOMIZATION, customPresets: prev.customPresets || [] }));
  };

  const contrastRatio = getContrastRatio(draft.textColors?.body || '#1e293b', draft.componentColors?.cardBg || '#ffffff');
  const contrastGood = Number(contrastRatio) >= 4.5;

  const tabs = [
    { id: 'mode', label: 'Mode & Preset' },
    { id: 'text', label: 'Warna Tulisan' },
    { id: 'finance', label: 'Warna Keuangan' },
    { id: 'component', label: 'Warna Komponen' },
    { id: 'background', label: 'Background' },
    { id: 'font', label: 'Font & Tipografi' },
    { id: 'layout', label: 'Layout & Animasi' },
    { id: 'presets', label: 'Preset Saya' }
  ];

  const renderColorRow = (group, field) => {
    const val = draft[group]?.[field.key] || DEFAULT_CUSTOMIZATION[group]?.[field.key] || '#000000';
    return (
      <div key={`${group}-${field.key}`} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{field.label}</div>
          <div className="text-[10px] font-mono text-slate-400">{hexToRgb(val)}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input type="color" value={val} onChange={(e) => updateGroupColor(group, field.key, e.target.value)} className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent" aria-label={`Color picker ${field.label}`} />
          <input type="text" value={val} onChange={(e) => updateGroupColor(group, field.key, e.target.value)} className={`w-24 px-2 py-1 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          <button type="button" onClick={() => resetGroupColor(group, field.key)} className="px-2 py-1 rounded-lg text-[10px] font-semibold border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700">
            Reset
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold text-2xl">Kustomisasi Tampilan</h1>
          <p className="text-sm text-slate-500">Atur tema, warna terpisah, background, font, layout, animasi, dan kelola preset kustom.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleResetAll} className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700">Reset Default</button>
          <button type="button" onClick={() => onSave(draft)} className="px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-md" style={{ backgroundColor: draft.primaryColor }}>Simpan & Terapkan</button>
        </div>
      </div>

      <div className={`${cardClass} p-4 border-2`} style={{ ...cardStyle, backgroundColor: draft.componentColors?.cardBg, borderColor: draft.componentColors?.border, fontFamily: draft.fontFamily }}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: draft.textColors?.pageTitle }}>Pratinjau Langsung (Live Preview)</div>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${contrastGood ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
            Kontras Teks/Kartu: {contrastRatio}:1 ({contrastGood ? 'Nyaman Dibaca' : 'Kurang Kontras'})
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <div>
            <div className="font-bold text-sm" style={{ color: draft.textColors?.pageTitle }}>Judul Halaman</div>
            <div className="text-xs" style={{ color: draft.textColors?.subtitle }}>Subjudul ringkasan keuangan</div>
          </div>
          <div className="text-xs font-semibold" style={{ color: draft.financeColors?.income }}>Pemasukan: Rp 4.250.000</div>
          <div className="text-xs font-semibold" style={{ color: draft.financeColors?.expense }}>Pengeluaran: Rp 1.150.000</div>
          <div className="flex justify-start sm:justify-end">
            <span className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ backgroundColor: draft.componentColors?.buttonBg || draft.primaryColor, color: draft.textColors?.buttonText || '#ffffff', borderRadius: `${Math.min(16, draft.cardRadius)}px` }}>
              Contoh Tombol
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
              activeTab === tab.id ? 'text-white border-transparent shadow-sm' : isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
            }`}
            style={activeTab === tab.id ? { backgroundColor: draft.primaryColor } : {}}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'mode' && (
        <div className="space-y-6">
          <div className={`${cardClass} p-5 space-y-3`} style={cardStyle}>
            <h3 className="font-bold text-sm">Mode Tampilan</h3>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              {[{ id: 'light', label: 'Light Mode' }, { id: 'dark', label: 'Dark Mode' }, { id: 'auto', label: 'Auto Mode' }].map((m) => (
                <button key={m.id} type="button" onClick={() => handleModeChange(m.id)} className={`py-2.5 rounded-xl border text-xs font-semibold transition-all ${draft.themeMode === m.id ? 'border-sky-500 bg-sky-50 text-sky-700 ring-2 ring-sky-500/20' : 'border-slate-200 dark:border-slate-700'}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
            <h3 className="font-bold text-sm">8 Preset Tema Profesional</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {THEME_PRESETS.map((preset) => (
                <button key={preset.name} type="button" onClick={() => applyBuiltInPreset(preset)} className={`p-3 rounded-xl border text-left transition-all ${draft.themePreset === preset.name ? 'border-sky-500 ring-2 ring-sky-500/30' : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'}`}>
                  <div className="h-10 rounded-lg mb-2 flex overflow-hidden border border-slate-200 dark:border-slate-700">
                    <div className="w-1/3" style={{ backgroundColor: preset.sidebarColor }} />
                    <div className="flex-1" style={{ backgroundColor: preset.primaryColor }} />
                  </div>
                  <div className="font-bold text-xs">{preset.name}</div>
                  <div className="text-[10px] text-slate-400">{preset.darkMode ? 'Dark Executive' : 'Light Theme'}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'text' && (
        <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
          <h3 className="font-bold text-sm">17 Pengaturan Warna Tulisan Terpisah</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {TEXT_COLOR_FIELDS.map((field) => renderColorRow('textColors', field))}
          </div>
        </div>
      )}

      {activeTab === 'finance' && (
        <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
          <h3 className="font-bold text-sm">7 Pengaturan Warna Keuangan</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FINANCE_COLOR_FIELDS.map((field) => renderColorRow('financeColors', field))}
          </div>
        </div>
      )}

      {activeTab === 'component' && (
        <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
          <h3 className="font-bold text-sm">10 Pengaturan Warna Komponen</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {COMPONENT_COLOR_FIELDS.map((field) => renderColorRow('componentColors', field))}
          </div>
        </div>
      )}

      {activeTab === 'background' && (
        <div className={`${cardClass} p-5 space-y-5 max-w-2xl`} style={cardStyle}>
          <h3 className="font-bold text-sm">Pengaturan Background</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BG_PRESETS.map((p) => (
              <button key={p.name} type="button" onClick={() => setDraft({ ...draft, bgType: p.type, bgValue: p.value })} className={`p-2.5 rounded-xl border text-xs font-medium ${draft.bgValue === p.value ? 'border-sky-500 ring-2 ring-sky-500/30' : 'border-slate-200 dark:border-slate-700'}`}>
                {p.name}
              </button>
            ))}
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Upload Gambar Background</label>
            <input type="file" accept="image/*" onChange={handleBgUpload} className="text-xs w-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Transparansi / Opacity ({Math.round((draft.bgOpacity ?? 0.15) * 100)}%)</label>
              <input type="range" min="0.05" max="1" step="0.05" value={draft.bgOpacity ?? 0.15} onChange={(e) => setDraft({ ...draft, bgOpacity: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Blur ({draft.bgBlur ?? 0}px)</label>
              <input type="range" min="0" max="12" value={draft.bgBlur ?? 0} onChange={(e) => setDraft({ ...draft, bgBlur: Number(e.target.value) })} className="w-full" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Posisi Background</label>
              <select value={draft.bgPosition || 'center'} onChange={(e) => setDraft({ ...draft, bgPosition: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="center">Tengah (Center)</option>
                <option value="top">Atas (Top)</option>
                <option value="bottom">Bawah (Bottom)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Background</label>
              <select value={draft.bgSize || 'cover'} onChange={(e) => setDraft({ ...draft, bgSize: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="cover">Penuh (Cover)</option>
                <option value="contain">Sesuai (Contain)</option>
                <option value="auto">Asli (Auto)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'font' && (
        <div className={`${cardClass} p-5 space-y-4 max-w-2xl`} style={cardStyle}>
          <h3 className="font-bold text-sm">Pengaturan Font & Tipografi</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Jenis Font</label>
              <select value={draft.fontFamily} onChange={(e) => setDraft({ ...draft, fontFamily: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="Inter, system-ui, sans-serif">Inter (Default)</option>
                <option value="Plus Jakarta Sans, sans-serif">Plus Jakarta Sans</option>
                <option value="Roboto, sans-serif">Roboto</option>
                <option value="Poppins, sans-serif">Poppins</option>
                <option value="monospace">Monospace</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Ketebalan Teks (Font Weight)</label>
              <select value={draft.fontWeight} onChange={(e) => setDraft({ ...draft, fontWeight: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="400">Normal (400)</option>
                <option value="500">Medium (500)</option>
                <option value="600">Semi Bold (600)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Teks Dasar ({draft.fontSize}px)</label>
              <input type="range" min="12" max="18" value={draft.fontSize} onChange={(e) => setDraft({ ...draft, fontSize: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Judul ({draft.headingSize}px)</label>
              <input type="range" min="18" max="32" value={draft.headingSize} onChange={(e) => setDraft({ ...draft, headingSize: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Menu Sidebar ({draft.menuSize}px)</label>
              <input type="range" min="12" max="18" value={draft.menuSize} onChange={(e) => setDraft({ ...draft, menuSize: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Angka Dashboard ({draft.numberSize}px)</label>
              <input type="range" min="16" max="32" value={draft.numberSize} onChange={(e) => setDraft({ ...draft, numberSize: Number(e.target.value) })} className="w-full" />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'layout' && (
        <div className={`${cardClass} p-5 space-y-4 max-w-2xl`} style={cardStyle}>
          <h3 className="font-bold text-sm">Pengaturan Layout & Animasi</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Lebar Sidebar ({draft.sidebarWidth}px)</label>
              <input type="range" min="220" max="300" value={draft.sidebarWidth} onChange={(e) => setDraft({ ...draft, sidebarWidth: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Sudut Kartu ({draft.cardRadius}px)</label>
              <input type="range" min="0" max="28" value={draft.cardRadius} onChange={(e) => setDraft({ ...draft, cardRadius: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Jarak Antar Elemen ({draft.spacing}px)</label>
              <input type="range" min="12" max="36" value={draft.spacing} onChange={(e) => setDraft({ ...draft, spacing: Number(e.target.value) })} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Kepadatan Tabel</label>
              <select value={draft.tableDensity || 'normal'} onChange={(e) => setDraft({ ...draft, tableDensity: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <option value="normal">Normal</option>
                <option value="compact">Rapat (Compact)</option>
              </select>
            </div>
          </div>
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
            <label className="flex items-center justify-between text-sm cursor-pointer">
              <span>Aktifkan Animasi & Transisi Halus</span>
              <input type="checkbox" checked={draft.animations} onChange={(e) => setDraft({ ...draft, animations: e.target.checked })} className="w-4 h-4" />
            </label>
            <label className="flex items-center justify-between text-sm cursor-pointer">
              <span>Efek Kartu Glassmorphism (Transparan & Blur)</span>
              <input type="checkbox" checked={draft.glassCards} onChange={(e) => setDraft({ ...draft, glassCards: e.target.checked })} className="w-4 h-4" />
            </label>
          </div>
        </div>
      )}

      {activeTab === 'presets' && (
        <div className={`${cardClass} p-5 space-y-5`} style={cardStyle}>
          <div>
            <h3 className="font-bold text-sm mb-2">Simpan Pengaturan Saat Ini sebagai Preset Baru</h3>
            <div className="flex flex-wrap gap-2 max-w-lg">
              <input type="text" placeholder="Nama preset kustom (mis: Tema Kantor 2027)..." value={newPresetName} onChange={(e) => setNewPresetName(e.target.value)} className={`flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              <button type="button" onClick={handleSaveCustomPreset} className="px-4 py-2 rounded-xl text-white text-xs font-semibold" style={{ backgroundColor: draft.primaryColor }}>
                + Simpan Preset
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-sm">Daftar Preset Saya ({(draft.customPresets || []).length})</h3>
            {(draft.customPresets || []).length === 0 ? (
              <div className="text-xs text-slate-400 py-4">Belum ada preset kustom yang disimpan.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(draft.customPresets || []).map((preset) => (
                  <div key={preset.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col gap-3">
                    {renamingId === preset.id ? (
                      <div className="flex gap-2">
                        <input value={renameText} onChange={(e) => setRenameText(e.target.value)} className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                        <button type="button" onClick={() => handleRenamePreset(preset.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Simpan</button>
                        <button type="button" onClick={() => setRenamingId(null)} className="px-2 py-1.5 rounded-lg border text-xs">Batal</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-sm">{preset.name}</div>
                          <div className="text-[10px] text-slate-400">{formatDateTimeWIB(preset.createdAt)}</div>
                        </div>
                        <div className="flex gap-1">
                          <div className="w-5 h-5 rounded-full border" style={{ backgroundColor: preset.config?.sidebarColor || '#0f172a' }} />
                          <div className="w-5 h-5 rounded-full border" style={{ backgroundColor: preset.config?.primaryColor || '#0284c7' }} />
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                      <button type="button" onClick={() => handleApplyCustomPreset(preset)} className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold" style={{ backgroundColor: draft.primaryColor }}>Terapkan</button>
                      <button type="button" onClick={() => { setRenamingId(preset.id); setRenameText(preset.name); }} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold">Ubah Nama</button>
                      <button type="button" onClick={() => handleDeletePreset(preset.id)} className="ml-auto px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold">Hapus</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// STOK & INVENTARIS VIEWS
// ============================================================================

function BarangMasukView({ products, movements, cardClass, cardStyle, c, isDark, onSubmitGoodsIn }) {
  const [date, setDate] = useState(getTodayISO());
  const [supplier, setSupplier] = useState('');
  const [method, setMethod] = useState('Transfer');
  const [notes, setNotes] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [recordExpense, setRecordExpense] = useState(true);
  const [lines, setLines] = useState([{ productId: products[0]?.id || '', qty: 1, costPrice: products[0]?.costPrice || 0, updateCost: true }]);

  const addLine = () => {
    const first = products[0];
    setLines((prev) => [...prev, { productId: first?.id || '', qty: 1, costPrice: first?.costPrice || 0, updateCost: true }]);
  };

  const removeLine = (idx) => {
    if (lines.length === 1) return;
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateLine = (idx, patch) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        if (patch.productId) {
          const prod = products.find((p) => p.id === patch.productId);
          if (prod) next.costPrice = prod.costPrice;
        }
        return next;
      })
    );
  };

  const totalPembelian = lines.reduce((acc, l) => acc + Number(l.qty || 0) * Number(l.costPrice || 0), 0);

  const handleReceipt = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setReceipt(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.productId && Number(l.qty) > 0);
    if (validLines.length === 0) return;
    onSubmitGoodsIn({ date, supplier, method, notes, receipt, recordExpense, items: validLines });
    setSupplier('');
    setNotes('');
    setReceipt(null);
    setLines([{ productId: products[0]?.id || '', qty: 1, costPrice: products[0]?.costPrice || 0, updateCost: true }]);
  };

  const recentIn = movements.filter((m) => m.kind === 'IN').slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Barang Masuk</h1>
        <p className="text-sm text-slate-500">Catat pembelian/penerimaan barang (multi-item) dan integrasikan dengan pengeluaran toko.</p>
      </div>

      <form onSubmit={handleSave} className={`${cardClass} p-6 space-y-5`} style={cardStyle}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">Tanggal Barang Masuk</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Nama Supplier *</label>
            <input required value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Contoh: Distributor Rucika" className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Metode Pembayaran</label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <option value="Tunai">Tunai</option>
              <option value="Transfer">Transfer</option>
              <option value="Tempo">Tempo</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Daftar Barang Masuk</label>
            <button type="button" onClick={addLine} className="text-xs font-semibold text-sky-600 hover:underline">+ Tambah Baris Barang</button>
          </div>
          {lines.map((l, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="sm:col-span-5">
                <select value={l.productId} onChange={(e) => updateLine(idx, { productId: e.target.value })} className={`w-full px-3 py-2 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} - {p.name} (Stok: {p.stock})</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <input type="number" min="1" required placeholder="Qty" value={l.qty} onChange={(e) => updateLine(idx, { qty: e.target.value })} className={`w-full px-3 py-2 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              </div>
              <div className="sm:col-span-3">
                <input type="number" min="0" required placeholder="Harga Modal" value={l.costPrice} onChange={(e) => updateLine(idx, { costPrice: e.target.value })} className={`w-full px-3 py-2 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              </div>
              <div className="sm:col-span-1 flex items-center justify-center" title="Perbarui harga modal master">
                <input type="checkbox" checked={l.updateCost} onChange={(e) => updateLine(idx, { updateCost: e.target.checked })} className="w-4 h-4" />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                {lines.length > 1 && (
                  <button type="button" onClick={() => removeLine(idx)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"><Trash2 size={14} /></button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">Keterangan</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nomor surat jalan / catatan..." className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Upload Nota / Bukti Pembelian</label>
            <input type="file" accept="image/*" onChange={handleReceipt} className="text-xs w-full" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-700">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={recordExpense} onChange={(e) => setRecordExpense(e.target.checked)} className="w-4 h-4" />
            Catat otomatis sebagai Pengeluaran Keuangan Toko (1x referensi terhubung)
          </label>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Total Pembelian</div>
              <div className="font-bold text-lg text-sky-600">{formatRupiah(totalPembelian)}</div>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md" style={{ backgroundColor: c.primaryColor }}>
              Simpan Barang Masuk
            </button>
          </div>
        </div>
      </form>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="p-4 font-bold text-sm border-b border-slate-100 dark:border-slate-700">Riwayat Barang Masuk Terbaru</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Ref</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Masuk</th>
                <th className="px-4 py-3">Ref Keuangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {recentIn.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateID(m.date)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{m.refNo}</td>
                  <td className="px-4 py-3 font-medium">{m.productName}</td>
                  <td className="px-4 py-3 text-xs">{m.party}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-600">+{m.qtyIn} {m.unitLabel}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{m.financeRef || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BarangKeluarView({ products, movements, projects, currentUser, cardClass, cardStyle, c, isDark, onSubmitGoodsOut }) {
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('Penjualan');
  const [recipient, setRecipient] = useState('');
  const [officer, setOfficer] = useState(currentUser.name);
  const [notes, setNotes] = useState('');
  const [recordIncome, setRecordIncome] = useState(true);
  const [recordProjectExpense, setRecordProjectExpense] = useState(true);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [stockError, setStockError] = useState('');
  const [lines, setLines] = useState([{ productId: products[0]?.id || '', qty: 1 }]);

  const addLine = () => setLines((prev) => [...prev, { productId: products[0]?.id || '', qty: 1 }]);
  const removeLine = (idx) => { if (lines.length > 1) setLines((prev) => prev.filter((_, i) => i !== idx)); };
  const updateLine = (idx, patch) => {
    setStockError('');
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.productId && Number(l.qty) > 0);
    if (validLines.length === 0) return;
    for (const l of validLines) {
      const prod = products.find((p) => p.id === l.productId);
      if (prod && Number(l.qty) > Number(prod.stock)) {
        setStockError(`Stok tidak mencukupi untuk "${prod.name}". Stok tersedia: ${prod.stock} ${prod.unit}, diminta: ${l.qty}.`);
        return;
      }
    }
    setStockError('');
    onSubmitGoodsOut({ date, category, recipient, notes, officer, recordIncome, recordProjectExpense, projectId, items: validLines });
    setRecipient('');
    setNotes('');
    setLines([{ productId: products[0]?.id || '', qty: 1 }]);
  };

  const recentOut = movements.filter((m) => m.kind === 'OUT').slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Barang Keluar</h1>
        <p className="text-sm text-slate-500">Catat pengeluaran stok dengan validasi ketersediaan stok otomatis.</p>
      </div>

      {stockError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2 font-semibold">
          <AlertTriangle size={16} className="shrink-0" /> {stockError}
        </div>
      )}

      <form onSubmit={handleSave} className={`${cardClass} p-6 space-y-5`} style={cardStyle}>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">Tanggal</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Kategori Keluar</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              {OUTFLOW_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Penerima / Tujuan</label>
            <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Pelanggan / teknisi / lokasi" className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Petugas</label>
            <input value={officer} onChange={(e) => setOfficer(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
        </div>

        {category === 'Keperluan proyek' && (
          <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="text-xs font-semibold block mb-1">Pilih Proyek Tujuan</label>
                <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'}`}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold pt-4 cursor-pointer">
                <input type="checkbox" checked={recordProjectExpense} onChange={(e) => setRecordProjectExpense(e.target.checked)} className="w-4 h-4" />
                Catat sebagai Pengeluaran Proyek (berdasarkan harga modal)
              </label>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Daftar Barang Keluar</label>
            <button type="button" onClick={addLine} className="text-xs font-semibold text-sky-600 hover:underline">+ Tambah Baris</button>
          </div>
          {lines.map((l, idx) => {
            const prod = products.find((p) => p.id === l.productId);
            return (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="sm:col-span-7">
                  <select value={l.productId} onChange={(e) => updateLine(idx, { productId: e.target.value })} className={`w-full px-3 py-2 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.code} - {p.name} (Stok: {p.stock} {p.unit})</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <input type="number" min="1" required value={l.qty} onChange={(e) => updateLine(idx, { qty: e.target.value })} className={`w-full px-3 py-2 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div className="sm:col-span-1 text-xs text-slate-400 text-center">{prod ? prod.unit : ''}</div>
                <div className="sm:col-span-1 flex justify-end">
                  {lines.length > 1 && <button type="button" onClick={() => removeLine(idx)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"><Trash2 size={14} /></button>}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label className="text-xs font-semibold block mb-1">Keterangan</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan transaksi keluar..." className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-700">
          {category === 'Penjualan' ? (
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={recordIncome} onChange={(e) => setRecordIncome(e.target.checked)} className="w-4 h-4" />
              Catat otomatis sebagai Pemasukan Keuangan Toko (berdasarkan harga jual)
            </label>
          ) : (
            <div className="text-xs text-slate-400">Kategori "{category}" mengurangi stok tanpa mempengaruhi pemasukan kas.</div>
          )}
          <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md bg-rose-600 hover:bg-rose-700">
            Simpan Barang Keluar
          </button>
        </div>
      </form>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="p-4 font-bold text-sm border-b border-slate-100 dark:border-slate-700">Riwayat Barang Keluar Terbaru</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Ref</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3 text-right">Keluar</th>
                <th className="px-4 py-3">Tujuan / Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {recentOut.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateID(m.date)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{m.refNo}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{m.category}</td>
                  <td className="px-4 py-3 font-medium">{m.productName}</td>
                  <td className="px-4 py-3 text-right font-bold text-rose-600">-{m.qtyOut} {m.unitLabel}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{m.party} • {m.officer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function HargaProdukView({ products, priceHistory, cardClass, cardStyle, c, isDark, onUpdateSinglePrice, onBulkAdjustSellPrice }) {
  const [search, setSearch] = useState('');
  const [bulkPct, setBulkPct] = useState(5);
  const [bulkReason, setBulkReason] = useState('Penyesuaian inflasi / harga supplier');
  const [edits, setEdits] = useState({});

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter((p) => !q || (p.name || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q));
  }, [products, search]);

  const getRowEdit = (p) => edits[p.id] || { costPrice: p.costPrice, sellPrice: p.sellPrice, reason: '' };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Harga Produk & Riwayat Perubahan</h1>
        <p className="text-sm text-slate-500">Perubahan harga berlaku untuk transaksi baru tanpa mengubah riwayat transaksi lama.</p>
      </div>

      <div className={`${cardClass} p-5 space-y-3`} style={cardStyle}>
        <h3 className="font-bold text-sm">Penyesuaian Harga Jual Massal (%)</h3>
        <div className="flex flex-wrap gap-3 items-center">
          <input type="number" step="0.5" value={bulkPct} onChange={(e) => setBulkPct(e.target.value)} className={`w-28 px-3 py-2 rounded-xl border text-sm font-bold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          <input value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} placeholder="Alasan penyesuaian..." className={`flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          <button type="button" onClick={() => onBulkAdjustSellPrice(bulkPct, bulkReason)} className="px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm" style={{ backgroundColor: c.primaryColor }}>
            Terapkan ke Semua Produk
          </button>
        </div>
      </div>

      <div className={`${cardClass} p-4`} style={cardStyle}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari produk berdasarkan nama atau kode..." className={`w-full max-w-md px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Harga Modal</th>
                <th className="px-4 py-3">Harga Jual</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3">Alasan</th>
                <th className="px-4 py-3 text-center">Simpan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((p) => {
                const row = getRowEdit(p);
                const margin = Number(row.sellPrice || 0) - Number(row.costPrice || 0);
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-xs">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{p.code}</div>
                    </td>
                    <td className="px-4 py-3">
                      <input type="number" min="0" value={row.costPrice} onChange={(e) => setEdits((prev) => ({ ...prev, [p.id]: { ...row, costPrice: e.target.value } }))} className={`w-32 px-2.5 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                    </td>
                    <td className="px-4 py-3">
                      <input type="number" min="0" value={row.sellPrice} onChange={(e) => setEdits((prev) => ({ ...prev, [p.id]: { ...row, sellPrice: e.target.value } }))} className={`w-32 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                    </td>
                    <td className={`px-4 py-3 text-right text-xs font-bold ${margin >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatRupiah(margin)}</td>
                    <td className="px-4 py-3">
                      <input value={row.reason} onChange={(e) => setEdits((prev) => ({ ...prev, [p.id]: { ...row, reason: e.target.value } }))} placeholder="Catatan..." className={`w-40 px-2.5 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button type="button" onClick={() => onUpdateSinglePrice(p.id, row.costPrice, row.sellPrice, row.reason)} className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold" style={{ backgroundColor: c.primaryColor }}>Update</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="p-4 font-bold text-sm border-b border-slate-100 dark:border-slate-700">Riwayat Perubahan Harga</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Modal (Lama → Baru)</th>
                <th className="px-4 py-3">Jual (Lama → Baru)</th>
                <th className="px-4 py-3">Petugas / Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {priceHistory.slice(0, 15).map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 text-xs font-mono whitespace-nowrap">{formatDateTimeWIB(h.timestamp)}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{h.productName} ({h.productCode})</td>
                  <td className="px-4 py-3 text-xs">{formatRupiah(h.oldCostPrice)} → <span className="font-bold">{formatRupiah(h.newCostPrice)}</span></td>
                  <td className="px-4 py-3 text-xs">{formatRupiah(h.oldSellPrice)} → <span className="font-bold text-sky-600">{formatRupiah(h.newSellPrice)}</span></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{h.user} • {h.reason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StockOpnameView({ products, opnameRecords, currentUser, cardClass, cardStyle, c, isDark, onApproveOpname, onDeleteOpname }) {
  const [date, setDate] = useState(getTodayISO());
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [inspector, setInspector] = useState(currentUser.name);
  const [notes, setNotes] = useState('');
  const [physicalMap, setPhysicalMap] = useState(() => {
    const m = {};
    products.forEach((p) => { m[p.id] = p.stock; });
    return m;
  });
  const [noteMap, setNoteMap] = useState({});

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))), [products]);
  const visibleProducts = useMemo(() => products.filter((p) => categoryFilter === 'ALL' || p.category === categoryFilter), [products, categoryFilter]);

  const handleApprove = (e) => {
    e.preventDefault();
    const rows = visibleProducts.map((p) => {
      const sysStock = Number(p.stock || 0);
      const physStock = Math.max(0, Number(physicalMap[p.id] ?? sysStock));
      return { productId: p.id, productCode: p.code, productName: p.name, systemStock: sysStock, physicalStock: physStock, variance: physStock - sysStock, note: noteMap[p.id] || '' };
    });
    onApproveOpname({ date, categoryFilter, inspector, notes, rows });
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Stock Opname (Pemeriksaan Stok Fisik)</h1>
        <p className="text-sm text-slate-500">Bandingkan stok sistem dengan stok fisik dan setujui penyesuaian selisih.</p>
      </div>

      <form onSubmit={handleApprove} className={`${cardClass} p-6 space-y-5`} style={cardStyle}>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">Tanggal Opname</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Filter Kategori</label>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <option value="ALL">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Pemeriksa</label>
            <input value={inspector} onChange={(e) => setInspector(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Catatan Umum</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan opname..." className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Kode & Produk</th>
                <th className="px-4 py-3 text-center">Stok Sistem</th>
                <th className="px-4 py-3 text-center">Stok Fisik</th>
                <th className="px-4 py-3 text-center">Selisih</th>
                <th className="px-4 py-3">Catatan Item</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {visibleProducts.map((p) => {
                const sysStock = Number(p.stock || 0);
                const physStock = Math.max(0, Number(physicalMap[p.id] ?? sysStock));
                const diff = physStock - sysStock;
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-xs">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{p.code} • {p.unit}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-bold">{sysStock}</td>
                    <td className="px-4 py-3 text-center">
                      <input type="number" min="0" value={physStock} onChange={(e) => setPhysicalMap((prev) => ({ ...prev, [p.id]: e.target.value }))} className={`w-24 px-2.5 py-1.5 rounded-lg border text-center text-xs font-bold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                    </td>
                    <td className={`px-4 py-3 text-center font-bold ${diff === 0 ? 'text-slate-400' : diff > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{diff > 0 ? `+${diff}` : diff}</td>
                    <td className="px-4 py-3">
                      <input value={noteMap[p.id] || ''} onChange={(e) => setNoteMap((prev) => ({ ...prev, [p.id]: e.target.value }))} placeholder="Alasan selisih..." className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-700">
          <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md" style={{ backgroundColor: c.primaryColor }}>Setujui & Sesuaikan Stok Sistem</button>
        </div>
      </form>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="p-4 font-bold text-sm border-b border-slate-100 dark:border-slate-700">Riwayat Stock Opname</div>
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {opnameRecords.map((rec) => (
            <div key={rec.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs">{rec.opnameNo}</span>
                  <span className="text-xs text-slate-400">• {formatDateID(rec.date)}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">{rec.status}</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">Pemeriksa: {rec.inspector} • Disetujui: {rec.approvedBy} • {rec.notes || 'Tanpa catatan'}</div>
              </div>
              {currentUser.role === 'Admin' && (
                <button type="button" onClick={() => onDeleteOpname(rec)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 size={15} /></button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function KartuStokView({ products, movements, cardClass, cardStyle, c, isDark }) {
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const prod = products.find((p) => p.id === selectedId) || products[0];

  const prodMovements = useMemo(() => {
    if (!prod) return [];
    return movements.filter((m) => m.productId === prod.id).slice().sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  }, [movements, prod]);

  if (!prod) return <div className="text-center py-10 text-slate-400">Belum ada produk.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Kartu Stok Barang</h1>
          <p className="text-sm text-slate-500">Buku besar pergerakan masuk, keluar, dan saldo berjalan per produk.</p>
        </div>
        <select value={prod.id} onChange={(e) => setSelectedId(e.target.value)} className={`px-4 py-2 rounded-xl border text-xs font-bold ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
          ))}
        </select>
      </div>

      <div className={`${cardClass} p-5 grid grid-cols-2 sm:grid-cols-4 gap-4`} style={cardStyle}>
        <div><div className="text-xs text-slate-400">Kode / Kategori</div><div className="font-bold text-sm mt-0.5">{prod.code} • {prod.category}</div></div>
        <div><div className="text-xs text-slate-400">Stok Saat Ini</div><div className="font-bold text-lg text-sky-600">{prod.stock} {prod.unit}</div></div>
        <div><div className="text-xs text-slate-400">Harga Modal</div><div className="font-bold text-sm mt-0.5">{formatRupiah(prod.costPrice)}</div></div>
        <div><div className="text-xs text-slate-400">Harga Jual</div><div className="font-bold text-sm mt-0.5">{formatRupiah(prod.sellPrice)}</div></div>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Ref</th>
                <th className="px-4 py-3">Jenis / Keterangan</th>
                <th className="px-4 py-3 text-right">Masuk</th>
                <th className="px-4 py-3 text-right">Keluar</th>
                <th className="px-4 py-3 text-right">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {prodMovements.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">Belum ada mutasi untuk produk ini.</td></tr>
              ) : (
                prodMovements.map((m) => (
                  <tr key={m.id} className={m.status === 'REVERSED' ? 'opacity-50 line-through' : ''}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateID(m.date)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{m.refNo}</td>
                    <td className="px-4 py-3"><div className="text-xs font-semibold">{m.category}</div><div className="text-[11px] text-slate-400">{m.party} • {m.notes}</div></td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-600">{m.qtyIn > 0 ? `+${m.qtyIn}` : '-'}</td>
                    <td className="px-4 py-3 text-right font-bold text-rose-600">{m.qtyOut > 0 ? `-${m.qtyOut}` : '-'}</td>
                    <td className="px-4 py-3 text-right font-bold">{m.balanceAfter} {m.unitLabel}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RiwayatPergerakanView({ movements, cardClass, cardStyle, c, isDark, onReverse }) {
  const [filterKind, setFilterKind] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return movements.filter((m) => {
      if (filterKind !== 'ALL' && m.kind !== filterKind) return false;
      if (!q) return true;
      return (m.refNo || '').toLowerCase().includes(q) || (m.productName || '').toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q) || (m.party || '').toLowerCase().includes(q);
    });
  }, [movements, filterKind, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Riwayat Pergerakan Barang</h1>
        <p className="text-sm text-slate-500">Audit seluruh transaksi stok masuk, keluar, dan opname. Penghapusan menggunakan mekanisme pembatalan/reversal.</p>
      </div>

      <div className={`${cardClass} p-4 flex flex-wrap gap-3`} style={cardStyle}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari no. ref, produk, kategori, pihak..." className={`flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        <select value={filterKind} onChange={(e) => setFilterKind(e.target.value)} className={`px-3 py-2 rounded-xl border text-xs font-semibold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
          <option value="ALL">Semua Mutasi</option>
          <option value="IN">Barang Masuk</option>
          <option value="OUT">Barang Keluar</option>
          <option value="OPNAME">Stock Opname</option>
        </select>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Ref</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">Mutasi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Reversal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((m) => (
                <tr key={m.id} className={m.status === 'REVERSED' ? 'opacity-60' : ''}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateID(m.date)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{m.refNo}</td>
                  <td className="px-4 py-3 font-medium text-xs">{m.productName}</td>
                  <td className="px-4 py-3 text-xs">{m.category}</td>
                  <td className="px-4 py-3 text-right font-bold text-xs">
                    {m.qtyIn > 0 && <span className="text-emerald-600">+{m.qtyIn} </span>}
                    {m.qtyOut > 0 && <span className="text-rose-600">-{m.qtyOut} </span>}
                    <span className="text-slate-400 font-normal">{m.unitLabel}</span>
                  </td>
                  <td className="px-4 py-3">
                    {m.status === 'REVERSED' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">Dibatalkan</span>
                    ) : m.status === 'REVERSAL' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">Reversal</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Aktif</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {m.status === 'ACTIVE' ? (
                      <button type="button" onClick={() => onReverse(m)} className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50 text-[11px] font-semibold">Batalkan</button>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function LaporanPersediaanView({ products, cardClass, cardStyle, c, isDark }) {
  const totalCostValue = products.reduce((a, p) => a + Number(p.stock || 0) * Number(p.costPrice || 0), 0);
  const totalSellValue = products.reduce((a, p) => a + Number(p.stock || 0) * Number(p.sellPrice || 0), 0);
  const potentialProfit = totalSellValue - totalCostValue;

  const handleExport = () => {
    downloadCSV(
      'laporan-persediaan-water-jaya.csv',
      ['Kode', 'Nama Barang', 'Kategori', 'Satuan', 'Stok', 'Harga Modal', 'Nilai Modal', 'Harga Jual', 'Nilai Jual', 'Potensi Laba'],
      products.map((p) => {
        const valCost = Number(p.stock) * Number(p.costPrice);
        const valSell = Number(p.stock) * Number(p.sellPrice);
        return [p.code, p.name, p.category, p.unit, p.stock, p.costPrice, valCost, p.sellPrice, valSell, valSell - valCost];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Laporan Persediaan & Valuasi Stok</h1>
          <p className="text-sm text-slate-500">Ringkasan nilai persediaan berdasarkan harga modal dan proyeksi harga jual.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5"><Printer size={15} /> Cetak</button>
          <button type="button" onClick={handleExport} className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5" style={{ backgroundColor: c.primaryColor }}><Download size={15} /> Ekspor CSV</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Total Nilai Modal Persediaan" value={formatRupiah(totalCostValue)} icon={<Wallet />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Proyeksi Nilai Jual" value={formatRupiah(totalSellValue)} icon={<DollarSign />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Potensi Keuntungan Kotor" value={formatRupiah(potentialProfit)} icon={<TrendingUp />} color="amber" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3 text-right">Nilai Modal</th>
                <th className="px-4 py-3 text-right">Nilai Jual</th>
                <th className="px-4 py-3 text-right">Potensi Laba</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {products.map((p) => {
                const vc = Number(p.stock || 0) * Number(p.costPrice || 0);
                const vs = Number(p.stock || 0) * Number(p.sellPrice || 0);
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-right">{p.stock} {p.unit}</td>
                    <td className="px-4 py-3 text-right">{formatRupiah(vc)}</td>
                    <td className="px-4 py-3 text-right">{formatRupiah(vs)}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-600">{formatRupiah(vs - vc)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DashboardStokView({ products, movements, cardClass, cardStyle, c, isDark, onNavigate }) {
  const totalJenis = products.length;
  const totalStok = products.reduce((a, p) => a + Number(p.stock || 0), 0);
  const lowStock = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= Number(p.minStock));
  const outStock = products.filter((p) => Number(p.stock) <= 0);
  const inventoryValue = products.reduce((a, p) => a + Number(p.stock || 0) * Number(p.costPrice || 0), 0);

  const monthPrefix = getTodayISO().slice(0, 7);
  const monthlyIn = movements.filter((m) => m.kind === 'IN' && m.status === 'ACTIVE' && (m.date || '').startsWith(monthPrefix)).reduce((a, m) => a + Number(m.qtyIn || 0), 0);
  const monthlyOut = movements.filter((m) => m.kind === 'OUT' && m.status === 'ACTIVE' && (m.date || '').startsWith(monthPrefix)).reduce((a, m) => a + Number(m.qtyOut || 0), 0);

  const chartData = useMemo(() => {
    const map = {};
    movements.filter((m) => m.status === 'ACTIVE').forEach((m) => {
      const label = (m.date || getTodayISO()).slice(5);
      if (!map[label]) map[label] = { name: label, Masuk: 0, Keluar: 0 };
      map[label].Masuk += Number(m.qtyIn || 0);
      map[label].Keluar += Number(m.qtyOut || 0);
    });
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [movements]);

  const catData = useMemo(() => {
    const map = {};
    products.forEach((p) => { map[p.category] = (map[p.category] || 0) + Number(p.stock || 0); });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [products]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Dashboard Stok & Inventaris</h1>
          <p className="text-sm text-slate-500">Ringkasan ketersediaan barang, peringatan stok, dan nilai persediaan toko.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onNavigate('stok-masuk')} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">+ Barang Masuk</button>
          <button type="button" onClick={() => onNavigate('stok-keluar')} className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700">- Barang Keluar</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Jenis Barang" value={`${totalJenis} Produk`} icon={<Layers />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Stok Tersedia" value={`${totalStok} Unit`} icon={<Store />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Barang Hampir Habis" value={`${lowStock.length} Item`} icon={<AlertTriangle />} color="amber" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Barang Habis" value={`${outStock.length} Item`} icon={<AlertTriangle />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Nilai Persediaan (Modal)" value={formatRupiah(inventoryValue)} icon={<Wallet />} color="sky" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Masuk Bulan Ini" value={`${monthlyIn} Unit`} icon={<ArrowUpRight />} color="emerald" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
        <StatCard title="Total Keluar Bulan Ini" value={`${monthlyOut} Unit`} icon={<ArrowDownRight />} color="rose" cardClass={cardClass} cardStyle={cardStyle} numSize={c.numberSize} />
      </div>

      {(outStock.length > 0 || lowStock.length > 0) && (
        <div className={`${cardClass} p-5 border-l-4 border-l-amber-500`} style={cardStyle}>
          <h3 className="font-bold text-sm flex items-center gap-2 text-amber-600 mb-2">
            <AlertTriangle size={16} /> Peringatan Stok Otomatis
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {outStock.map((p) => (
              <div key={p.id} className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 font-medium">
                HABIS: {p.name} ({p.code}) — Stok 0 {p.unit}
              </div>
            ))}
            {lowStock.map((p) => (
              <div key={p.id} className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 font-medium">
                MENIPIS: {p.name} ({p.code}) — Sisa {p.stock} {p.unit} (Min: {p.minStock})
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${cardClass} p-5 lg:col-span-2`} style={cardStyle}>
          <h3 className="font-bold text-sm mb-4">Pergerakan Stok Masuk vs Keluar</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="Masuk" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Keluar" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardClass} p-5`} style={cardStyle}>
          <h3 className="font-bold text-sm mb-4">Distribusi Stok per Kategori</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={catData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label>
                  {catData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function MasterBarangView({ products, cardClass, cardStyle, c, isDark, globalSearch, onSaveProduct, onDeleteProduct }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '', barcode: '', name: '', category: 'Pipa & Fitting', brand: '',
    unit: 'pcs', initialStock: 0, stock: 0, minStock: 5, costPrice: 0, sellPrice: 0, description: '', photo: null
  });

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))), [products]);

  const filtered = useMemo(() => {
    const q = (search || globalSearch).toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (!q) return true;
      return (p.name || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q);
    });
  }, [products, search, globalSearch, catFilter]);

  const openAdd = () => {
    setEditing(null);
    const nextCode = `BRG-${String(products.length + 1).padStart(3, '0')}`;
    setForm({ code: nextCode, barcode: '', name: '', category: 'Pipa & Fitting', brand: '', unit: 'pcs', initialStock: 0, stock: 0, minStock: 5, costPrice: 0, sellPrice: 0, description: '', photo: null });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ ...p });
    setModalOpen(true);
  };

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, photo: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveProduct(
      {
        ...form,
        id: editing?.id || 'prd-' + Date.now(),
        initialStock: Number(form.initialStock || 0),
        stock: editing ? Number(form.stock || 0) : Number(form.initialStock || 0),
        minStock: Number(form.minStock || 0),
        costPrice: Number(form.costPrice || 0),
        sellPrice: Number(form.sellPrice || 0),
        updatedAt: new Date().toISOString()
      },
      Boolean(editing)
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Master Data Barang</h1>
          <p className="text-sm text-slate-500">Kelola katalog barang, satuan, stok minimum, harga modal & jual.</p>
        </div>
        <button type="button" onClick={openAdd} className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow-md" style={{ backgroundColor: c.primaryColor }}>
          <Plus size={16} /> Tambah Barang
        </button>
      </div>

      <div className={`${cardClass} p-4 flex flex-wrap gap-3`} style={cardStyle}>
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, kode, barcode, merek..." className={`w-full pl-9 pr-4 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={`px-3 py-2 rounded-xl border text-xs font-semibold ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
          <option value="ALL">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3 text-right">Harga Modal</th>
                <th className="px-4 py-3 text-right">Harga Jual</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((p) => {
                const isOut = Number(p.stock) <= 0;
                const isLow = !isOut && Number(p.stock) <= Number(p.minStock);
                return (
                  <tr key={p.id} className={isDark ? 'hover:bg-slate-700/40' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {p.photo ? (
                          <img src={p.photo} alt={p.name} className="w-8 h-8 rounded-lg object-cover border" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-400"><Layers size={14} /></div>
                        )}
                        <div>
                          <div className="font-semibold text-xs">{p.name}</div>
                          <div className="text-[11px] text-slate-400">{p.brand || '-'} • {p.barcode || 'No barcode'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">{p.category}</td>
                    <td className="px-4 py-3 text-right font-bold">{p.stock} <span className="text-xs font-normal text-slate-400">{p.unit}</span></td>
                    <td className="px-4 py-3 text-right text-xs">{formatRupiah(p.costPrice)}</td>
                    <td className="px-4 py-3 text-right text-xs font-semibold text-sky-600">{formatRupiah(p.sellPrice)}</td>
                    <td className="px-4 py-3 text-center">
                      {isOut ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">Habis</span>
                      ) : isLow ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">Menipis</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Aman</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center gap-1">
                        <button type="button" onClick={() => openEdit(p)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit3 size={15} /></button>
                        <button type="button" onClick={() => onDeleteProduct(p)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-2xl shadow-2xl border overflow-hidden ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h3 className="font-bold">{editing ? 'Edit Data Barang' : 'Tambah Barang Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold">Kode Barang</label>
                  <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Barcode (Opsional)</label>
                  <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold">Nama Barang</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold">Kategori</label>
                  <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Merek</label>
                  <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Satuan</label>
                  <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                    <option value="pcs">pcs</option>
                    <option value="unit">unit</option>
                    <option value="meter">meter</option>
                    <option value="box">box</option>
                    <option value="liter">liter</option>
                    <option value="kg">kg</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold">{editing ? 'Stok Saat Ini' : 'Stok Awal'}</label>
                  <input type="number" min="0" required value={editing ? form.stock : form.initialStock} onChange={(e) => setForm(editing ? { ...form, stock: e.target.value } : { ...form, initialStock: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Stok Minimum</label>
                  <input type="number" min="0" required value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold">Harga Modal (Rp)</label>
                  <input type="number" min="0" required value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Harga Jual (Rp)</label>
                  <input type="number" min="0" required value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold">Foto Barang (Opsional)</label>
                <input type="file" accept="image/*" onChange={handlePhoto} className="text-xs w-full" />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Keterangan</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl text-xs border">Batal</button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-sky-600">Simpan Barang</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// DEKORASI & PENGATURAN
// ============================================================================

const DEKORASI_PRESETS = [
  ...THEME_PRESETS,
  { name: 'Sunset Amber', primaryColor: '#d97706', sidebarColor: '#451a03', darkMode: false, themeMode: 'light', glassCards: false, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #f8fafc 100%)', componentColors: { mainBg: '#fffbeb', sidebarBg: '#451a03', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#fffbeb', buttonBg: '#d97706', activeMenuBg: '#d97706', notificationBg: '#ffffff', border: '#fde68a' } },
  { name: 'Plum Executive', primaryColor: '#7c3aed', sidebarColor: '#2e1065', darkMode: false, themeMode: 'light', glassCards: true, bgType: 'gradient', bgValue: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 50%, #f8fafc 100%)', componentColors: { mainBg: '#f5f3ff', sidebarBg: '#2e1065', headerBg: '#ffffff', cardBg: '#ffffff', tableBg: '#ffffff', formBg: '#f5f3ff', buttonBg: '#7c3aed', activeMenuBg: '#7c3aed', notificationBg: '#ffffff', border: '#ddd6fe' } }
];

const DEKORASI_MENU_ITEMS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'toko', label: 'Keuangan Toko' },
  { key: 'stok', label: 'Stok & Inventaris' },
  { key: 'proyek', label: 'Keuangan Proyek' },
  { key: 'laporan', label: 'Laporan' },
  { key: 'aktivitas', label: 'Aktivitas' },
  { key: 'kustomisasi', label: 'Kustomisasi' },
  { key: 'dekorasi', label: 'Dekorasi' },
  { key: 'pengaturan', label: 'Pengaturan' }
];

const BUILTIN_APP_ICONS = [
  { id: 'droplets', label: 'Tetesan Air' },
  { id: 'building', label: 'Bangunan' },
  { id: 'wallet', label: 'Dompet' },
  { id: 'layers', label: 'Lapisan' },
  { id: 'chart', label: 'Grafik' }
];

const renderBuiltinIcon = (id, size = 20, className = '') => {
  if (id === 'building') return <Building2 size={size} className={className} />;
  if (id === 'wallet') return <Wallet size={size} className={className} />;
  if (id === 'layers') return <Layers size={size} className={className} />;
  if (id === 'chart') return <FileBarChart size={size} className={className} />;
  return <Droplets size={size} className={className} />;
};

function DekorasiView({ customization, currentUser, onApply, onUpdateAvatar, cardClass, cardStyle }) {
  const buildDraftFromCust = (src) => ({
    themePreset: src?.themePreset || 'Corporate Blue',
    primaryColor: src?.primaryColor || '#0284c7',
    sidebarColor: src?.sidebarColor || '#0f172a',
    darkMode: Boolean(src?.darkMode),
    glassCards: Boolean(src?.glassCards),
    appIconStyle: src?.appIconStyle || 'droplets',
    customAppIcon: src?.customAppIcon || '',
    customThemes: Array.isArray(src?.customThemes) ? src.customThemes : [],
    uploadedIcons: Array.isArray(src?.uploadedIcons) ? src.uploadedIcons : [],
    menuIcons: src?.menuIcons && typeof src.menuIcons === 'object' ? { ...src.menuIcons } : {},
    appLogo: src?.appLogo || '',
    logoSize: Number(src?.logoSize) || 40,
    logoRadius: Number(src?.logoRadius) ?? 10,
    logoPosition: src?.logoPosition || 'left',
    logoShowText: src?.logoShowText !== undefined ? Boolean(src.logoShowText) : true,
    avatarShape: src?.avatarShape || 'circle',
    componentColors: {
      ...DEFAULT_CUSTOMIZATION.componentColors,
      ...(src?.componentColors || {})
    }
  });

  const [draft, setDraft] = useState(() => buildDraftFromCust(customization));
  const [activeTab, setActiveTab] = useState('tema');
  const [statusMsg, setStatusMsg] = useState('');

  // Custom Theme Builder state
  const [newThemeName, setNewThemeName] = useState('');
  const [newThemeColors, setNewThemeColors] = useState({
    primaryColor: draft.primaryColor,
    sidebarColor: draft.sidebarColor,
    mainBg: draft.componentColors?.mainBg || '#f8fafc',
    cardBg: draft.componentColors?.cardBg || '#ffffff',
    darkMode: draft.darkMode,
    glassCards: draft.glassCards
  });

  // Avatar & Crop state
  const [rawAvatar, setRawAvatar] = useState(currentUser?.avatar || '');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const cropImgRef = useRef(null);

  const notify = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  // Sync draft save to localStorage key without altering main UI until "Terapkan" is clicked
  const handleSaveDraftLocal = () => {
    try {
      localStorage.setItem(`water_jaya_dekorasi_draft_${currentUser?.id || 'default'}`, JSON.stringify(draft));
      notify('Draft dekorasi berhasil disimpan secara lokal.');
    } catch (err) {
      console.error('Gagal menyimpan draft:', err);
      notify('Gagal menyimpan draft lokal (ukuran file mungkin terlalu besar).');
    }
  };

  const handleApplyToApp = () => {
    onApply({
      ...draft,
      componentColors: {
        ...(customization?.componentColors || DEFAULT_CUSTOMIZATION.componentColors),
        ...(draft.componentColors || {}),
        sidebarBg: draft.sidebarColor,
        buttonBg: draft.primaryColor,
        activeMenuBg: draft.primaryColor
      }
    });
    notify('Dekorasi berhasil diterapkan ke aplikasi!');
  };

  const handleCancelChanges = () => {
    setDraft(buildDraftFromCust(customization));
    setRawAvatar(currentUser?.avatar || '');
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
    notify('Perubahan dibatalkan, kembali ke konfigurasi aktif.');
  };

  const handleResetDefault = () => {
    const def = buildDraftFromCust(DEFAULT_CUSTOMIZATION);
    setDraft(def);
    setNewThemeColors({
      primaryColor: def.primaryColor,
      sidebarColor: def.sidebarColor,
      mainBg: def.componentColors.mainBg,
      cardBg: def.componentColors.cardBg,
      darkMode: def.darkMode,
      glassCards: def.glassCards
    });
    notify('Draft dikembalikan ke pengaturan default. Tekan Terapkan untuk mengaktifkan.');
  };

  const handleSelectPreset = (p) => {
    setDraft((prev) => ({
      ...prev,
      themePreset: p.name,
      primaryColor: p.primaryColor,
      sidebarColor: p.sidebarColor,
      darkMode: Boolean(p.darkMode),
      glassCards: Boolean(p.glassCards),
      componentColors: {
        ...prev.componentColors,
        ...(p.componentColors || {})
      }
    }));
  };

  const handleSaveCustomTheme = (e) => {
    e.preventDefault();
    const name = newThemeName.trim();
    if (!name) return;
    const customObj = {
      id: 'ct-' + Date.now(),
      name,
      primaryColor: newThemeColors.primaryColor,
      sidebarColor: newThemeColors.sidebarColor,
      darkMode: Boolean(newThemeColors.darkMode),
      glassCards: Boolean(newThemeColors.glassCards),
      componentColors: {
        ...draft.componentColors,
        mainBg: newThemeColors.mainBg,
        cardBg: newThemeColors.cardBg,
        sidebarBg: newThemeColors.sidebarColor,
        buttonBg: newThemeColors.primaryColor
      }
    };
    setDraft((prev) => ({
      ...prev,
      themePreset: name,
      primaryColor: customObj.primaryColor,
      sidebarColor: customObj.sidebarColor,
      darkMode: customObj.darkMode,
      glassCards: customObj.glassCards,
      componentColors: customObj.componentColors,
      customThemes: [customObj, ...(prev.customThemes || [])]
    }));
    setNewThemeName('');
    notify(`Tema kustom "${name}" ditambahkan ke daftar.`);
  };

  const handleDeleteCustomTheme = (id) => {
    setDraft((prev) => ({
      ...prev,
      customThemes: (prev.customThemes || []).filter((t) => t.id !== id)
    }));
  };

  const handleUploadAppIcon = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const newIcon = {
        id: 'ico-' + Date.now(),
        name: file.name.replace(/\.[^/.]+$/, ''),
        dataUrl
      };
      setDraft((prev) => ({
        ...prev,
        appIconStyle: 'custom',
        customAppIcon: dataUrl,
        uploadedIcons: [newIcon, ...(prev.uploadedIcons || [])]
      }));
      notify('Ikon berhasil diunggah dan masuk ke Galeri.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteUploadedIcon = (iconObj) => {
    setDraft((prev) => {
      const nextUploaded = (prev.uploadedIcons || []).filter((i) => i.id !== iconObj.id);
      const nextMenuIcons = { ...(prev.menuIcons || {}) };
      Object.keys(nextMenuIcons).forEach((k) => {
        if (nextMenuIcons[k] === iconObj.dataUrl) delete nextMenuIcons[k];
      });
      return {
        ...prev,
        uploadedIcons: nextUploaded,
        menuIcons: nextMenuIcons,
        customAppIcon: prev.customAppIcon === iconObj.dataUrl ? '' : prev.customAppIcon,
        appIconStyle: prev.customAppIcon === iconObj.dataUrl ? 'droplets' : prev.appIconStyle
      };
    });
  };

  const handleUploadLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((prev) => ({ ...prev, appLogo: reader.result }));
      notify('Logo aplikasi berhasil dimuat ke pratinjau.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUploadAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawAvatar(reader.result);
      setCropZoom(1);
      setCropX(0);
      setCropY(0);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyCroppedAvatar = () => {
    const img = cropImgRef.current;
    if (!img || !rawAvatar) return;
    const canvas = document.createElement('canvas');
    const size = 240;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);
    const iw = img.naturalWidth || img.width || size;
    const ih = img.naturalHeight || img.height || size;
    const baseScale = Math.max(size / iw, size / ih);
    const drawW = iw * baseScale * cropZoom;
    const drawH = ih * baseScale * cropZoom;
    const dx = (size - drawW) / 2 + (cropX / 100) * (size * 0.5);
    const dy = (size - drawH) / 2 + (cropY / 100) * (size * 0.5);

    ctx.drawImage(img, dx, dy, drawW, drawH);
    const croppedDataUrl = canvas.toDataURL('image/png');
    onUpdateAvatar(croppedDataUrl);
    setRawAvatar(croppedDataUrl);
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
    notify('Foto profil hasil crop berhasil disimpan!');
  };

  const tabs = [
    { id: 'tema', label: 'Preset Tema & Tema Kustom' },
    { id: 'ikon', label: 'Ikon Aplikasi & Galeri' },
    { id: 'logo', label: 'Logo Aplikasi' },
    { id: 'profil', label: 'Foto Profil & Crop' }
  ];

  const renderPreviewIcon = (size = 18) => {
    if (draft.appIconStyle === 'custom' && draft.customAppIcon) {
      return <img src={draft.customAppIcon} alt="icon" style={{ width: size, height: size }} className="object-contain rounded" />;
    }
    return renderBuiltinIcon(draft.appIconStyle, size, 'text-white');
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold text-2xl">Dekorasi & Preset Tema</h1>
          <p className="text-sm text-slate-500">
            Kelola preset tema, tema kustom, ikon aplikasi & menu, logo, serta crop foto profil dengan pratinjau langsung.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveDraftLocal}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Simpan
          </button>
          <button
            type="button"
            onClick={handleCancelChanges}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Batalkan
          </button>
          <button
            type="button"
            onClick={handleResetDefault}
            className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-900/20"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleApplyToApp}
            className="px-5 py-2 rounded-xl text-white text-xs font-semibold shadow-md"
            style={{ backgroundColor: draft.primaryColor }}
          >
            Terapkan
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={15} /> {statusMsg}
        </div>
      )}

      {/* Persistent Live Preview */}
      <div className={`${cardClass} p-4 border-2`} style={{ ...cardStyle, borderColor: draft.primaryColor + '55' }}>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Live Preview — {draft.themePreset}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-semibold">
            {draft.darkMode ? 'Dark Mode' : 'Light Mode'} {draft.glassCards ? '• Glass' : ''}
          </span>
        </div>
        <div
          className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 flex min-h-[150px]"
          style={{ backgroundColor: draft.darkMode ? '#0f172a' : (draft.componentColors?.mainBg || '#f8fafc') }}
        >
          {/* Mini Sidebar */}
          <div className="w-40 p-3 flex flex-col gap-2 text-white shrink-0" style={{ backgroundColor: draft.sidebarColor }}>
            <div className={`flex items-center gap-2 pb-2 border-b border-white/10 ${draft.logoPosition === 'center' ? 'justify-center' : draft.logoPosition === 'top' ? 'flex-col text-center' : ''}`}>
              {draft.appLogo ? (
                <img
                  src={draft.appLogo}
                  alt="logo"
                  style={{ width: Math.min(44, draft.logoSize), height: Math.min(44, draft.logoSize), borderRadius: `${draft.logoRadius}px` }}
                  className="object-cover bg-white/10"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: draft.primaryColor }}>
                  {renderPreviewIcon(16)}
                </div>
              )}
              {draft.logoShowText && (
                <div className="leading-tight truncate">
                  <div className="text-[10px] font-bold">WATER JAYA</div>
                  <div className="text-[8px] text-slate-300">MS Preview</div>
                </div>
              )}
            </div>
            {DEKORASI_MENU_ITEMS.slice(0, 3).map((m, idx) => (
              <div
                key={m.key}
                className="flex items-center gap-2 px-2 py-1 rounded text-[10px]"
                style={idx === 0 ? { backgroundColor: draft.primaryColor } : { opacity: 0.75 }}
              >
                {draft.menuIcons?.[m.key] ? (
                  <img src={draft.menuIcons[m.key]} alt={m.label} className="w-3.5 h-3.5 object-contain rounded" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-white/70" />
                )}
                <span className="truncate">{m.label}</span>
              </div>
            ))}
          </div>

          {/* Mini Content */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className={`h-10 px-3 flex items-center justify-between border-b ${draft.darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
              <span className="text-[11px] font-semibold truncate">Header Aplikasi</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] hidden sm:inline">{currentUser.name}</span>
                {rawAvatar ? (
                  <img
                    src={rawAvatar}
                    alt="avatar"
                    className={`w-6 h-6 object-cover border ${draft.avatarShape === 'rounded' ? 'rounded-md' : 'rounded-full'}`}
                  />
                ) : (
                  <div
                    className={`w-6 h-6 flex items-center justify-center text-white text-[10px] font-bold ${draft.avatarShape === 'rounded' ? 'rounded-md' : 'rounded-full'}`}
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    {currentUser.name.charAt(0)}
                  </div>
                )}
              </div>
            </div>
            <div className="p-3 grid grid-cols-2 gap-2 flex-1">
              <div
                className={`p-2.5 rounded-lg border text-xs ${draft.glassCards ? 'backdrop-blur-md bg-opacity-75' : ''}`}
                style={{
                  backgroundColor: draft.darkMode ? '#1e293b' : (draft.componentColors?.cardBg || '#ffffff'),
                  borderColor: draft.darkMode ? '#334155' : '#e2e8f0',
                  color: draft.darkMode ? '#f1f5f9' : '#1e293b'
                }}
              >
                <div className="text-[10px] opacity-60">Saldo Toko</div>
                <div className="font-bold text-xs mt-0.5">Rp 6.200.000</div>
              </div>
              <div
                className={`p-2.5 rounded-lg border text-xs ${draft.glassCards ? 'backdrop-blur-md bg-opacity-75' : ''}`}
                style={{
                  backgroundColor: draft.darkMode ? '#1e293b' : (draft.componentColors?.cardBg || '#ffffff'),
                  borderColor: draft.darkMode ? '#334155' : '#e2e8f0',
                  color: draft.darkMode ? '#f1f5f9' : '#1e293b'
                }}
              >
                <div className="text-[10px] opacity-60">Status Tema</div>
                <div className="font-bold text-xs mt-0.5" style={{ color: draft.primaryColor }}>Siap Diterapkan</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
              activeTab === t.id
                ? 'text-white border-transparent shadow-sm'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
            style={activeTab === t.id ? { backgroundColor: draft.primaryColor } : {}}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRESET TEMA & TEMA KUSTOM */}
      {activeTab === 'tema' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {DEKORASI_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`${cardClass} p-3.5 text-left border-2 ${draft.themePreset === p.name ? 'border-sky-500 ring-2 ring-sky-500/20' : 'border-transparent'}`}
                style={cardStyle}
              >
                <div className="h-12 rounded-xl mb-2.5 flex overflow-hidden shadow-inner">
                  <div className="w-1/3" style={{ backgroundColor: p.sidebarColor }} />
                  <div className="flex-1" style={{ backgroundColor: p.primaryColor }} />
                </div>
                <div className="font-bold text-xs truncate">{p.name}</div>
                <div className="text-[10px] text-slate-400">
                  {p.darkMode ? 'Dark Mode' : 'Light Mode'} {p.glassCards ? '• Glass' : ''}
                </div>
              </button>
            ))}
          </div>

          <form onSubmit={handleSaveCustomTheme} className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
            <h3 className="font-bold text-sm">Buat Tema Kustom Sendiri</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="text-xs font-semibold block mb-1">Nama Tema Kustom</label>
                <input
                  required
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  placeholder="Misal: Tema Biru Laut 2027"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Warna Primer</label>
                <input type="color" value={newThemeColors.primaryColor} onChange={(e) => setNewThemeColors({ ...newThemeColors, primaryColor: e.target.value })} className="w-full h-9 rounded-lg cursor-pointer" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Warna Sidebar</label>
                <input type="color" value={newThemeColors.sidebarColor} onChange={(e) => setNewThemeColors({ ...newThemeColors, sidebarColor: e.target.value })} className="w-full h-9 rounded-lg cursor-pointer" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Background Utama</label>
                <input type="color" value={newThemeColors.mainBg} onChange={(e) => setNewThemeColors({ ...newThemeColors, mainBg: e.target.value })} className="w-full h-9 rounded-lg cursor-pointer" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span>Warna Kartu:</span>
                  <input type="color" value={newThemeColors.cardBg} onChange={(e) => setNewThemeColors({ ...newThemeColors, cardBg: e.target.value })} className="w-7 h-7 rounded cursor-pointer" />
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={newThemeColors.darkMode} onChange={(e) => setNewThemeColors({ ...newThemeColors, darkMode: e.target.checked })} />
                  Dark Mode
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={newThemeColors.glassCards} onChange={(e) => setNewThemeColors({ ...newThemeColors, glassCards: e.target.checked })} />
                  Glassmorphism
                </label>
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl text-white text-xs font-semibold" style={{ backgroundColor: newThemeColors.primaryColor }}>
                + Simpan ke Daftar Tema Kustom
              </button>
            </div>
          </form>

          {(draft.customThemes || []).length > 0 && (
            <div className={`${cardClass} p-5 space-y-3`} style={cardStyle}>
              <h3 className="font-bold text-sm">Daftar Tema Kustom Tersimpan</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(draft.customThemes || []).map((ct) => (
                  <div key={ct.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                    <div className="h-8 rounded-lg flex overflow-hidden">
                      <div className="w-1/3" style={{ backgroundColor: ct.sidebarColor }} />
                      <div className="flex-1" style={{ backgroundColor: ct.primaryColor }} />
                    </div>
                    <div className="font-bold text-xs truncate">{ct.name}</div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleSelectPreset(ct)} className="flex-1 py-1 rounded-lg text-[11px] font-semibold text-white" style={{ backgroundColor: ct.primaryColor }}>Pilih</button>
                      <button type="button" onClick={() => handleDeleteCustomTheme(ct.id)} className="px-2 py-1 rounded-lg text-[11px] text-rose-600 border border-rose-200">Hapus</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: IKON APLIKASI & GALERI */}
      {activeTab === 'ikon' && (
        <div className="space-y-6">
          <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm">Galeri Ikon Aplikasi Bawaan</h3>
                <p className="text-xs text-slate-400">Pilih gaya ikon utama aplikasi atau unggah ikon manual.</p>
              </div>
              <label className="px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5" style={{ backgroundColor: draft.primaryColor }}>
                <Upload size={14} /> Upload Ikon Manual
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleUploadAppIcon} className="hidden" />
              </label>
            </div>
            <div className="flex flex-wrap gap-3">
              {BUILTIN_APP_ICONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, appIconStyle: item.id }))}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-medium min-w-[92px] ${
                    draft.appIconStyle === item.id ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {renderBuiltinIcon(item.id, 22)}
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`${cardClass} p-5 space-y-3`} style={cardStyle}>
            <h3 className="font-bold text-sm">Galeri Ikon yang Pernah Diunggah ({(draft.uploadedIcons || []).length})</h3>
            {(draft.uploadedIcons || []).length === 0 ? (
              <div className="text-xs text-slate-400 py-4">Belum ada ikon yang diunggah. Gunakan tombol &quot;Upload Ikon Manual&quot; di atas.</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {(draft.uploadedIcons || []).map((ico) => (
                  <div
                    key={ico.id}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${
                      draft.appIconStyle === 'custom' && draft.customAppIcon === ico.dataUrl ? 'border-sky-500 ring-2 ring-sky-500/20' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <img src={ico.dataUrl} alt={ico.name} className="w-10 h-10 object-contain rounded" />
                    <div className="text-[10px] font-medium truncate w-full text-center">{ico.name}</div>
                    <div className="flex gap-1 w-full">
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, appIconStyle: 'custom', customAppIcon: ico.dataUrl }))}
                        className="flex-1 py-1 rounded text-[10px] font-semibold bg-sky-600 text-white"
                      >
                        Pakai
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUploadedIcon(ico)}
                        className="px-1.5 py-1 rounded text-[10px] text-rose-600 border border-rose-200"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`${cardClass} p-5 space-y-4`} style={cardStyle}>
            <h3 className="font-bold text-sm">Pengaturan Ikon per Menu</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {DEKORASI_MENU_ITEMS.map((m) => (
                <div key={m.key} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {draft.menuIcons?.[m.key] ? (
                      <img src={draft.menuIcons[m.key]} alt={m.label} className="w-6 h-6 object-contain rounded border" />
                    ) : (
                      <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold">
                        {m.label.charAt(0)}
                      </div>
                    )}
                    <span className="text-xs font-semibold truncate">{m.label}</span>
                  </div>
                  <select
                    value={draft.menuIcons?.[m.key] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => {
                        const next = { ...(prev.menuIcons || {}) };
                        if (!val) delete next[m.key];
                        else next[m.key] = val;
                        return { ...prev, menuIcons: next };
                      });
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-[11px] max-w-[120px]"
                  >
                    <option value="">Bawaan</option>
                    {(draft.uploadedIcons || []).map((ico) => (
                      <option key={ico.id} value={ico.dataUrl}>{ico.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOGO APLIKASI */}
      {activeTab === 'logo' && (
        <div className={`${cardClass} p-6 space-y-5 max-w-2xl`} style={cardStyle}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm">Upload & Pengaturan Logo Aplikasi</h3>
              <p className="text-xs text-slate-400">Sesuaikan logo yang tampil pada pratinjau sidebar aplikasi.</p>
            </div>
            <div className="flex gap-2">
              <label className="px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5" style={{ backgroundColor: draft.primaryColor }}>
                <Upload size={14} /> Upload Logo
                <input type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
              </label>
              {draft.appLogo && (
                <button type="button" onClick={() => setDraft((prev) => ({ ...prev, appLogo: '' }))} className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold">
                  Hapus Logo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">Ukuran Logo ({draft.logoSize}px)</label>
              <input type="range" min="24" max="80" value={draft.logoSize} onChange={(e) => setDraft((prev) => ({ ...prev, logoSize: Number(e.target.value) }))} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Border Radius ({draft.logoRadius}px)</label>
              <input type="range" min="0" max="40" value={draft.logoRadius} onChange={(e) => setDraft((prev) => ({ ...prev, logoRadius: Number(e.target.value) }))} className="w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Posisi Logo</label>
              <select
                value={draft.logoPosition}
                onChange={(e) => setDraft((prev) => ({ ...prev, logoPosition: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              >
                <option value="left">Kiri (Sejajar Teks)</option>
                <option value="center">Tengah</option>
                <option value="top">Atas (Teks di Bawah)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold pt-5 cursor-pointer">
              <input type="checkbox" checked={draft.logoShowText} onChange={(e) => setDraft((prev) => ({ ...prev, logoShowText: e.target.checked }))} className="w-4 h-4" />
              Tampilkan teks pendamping logo
            </label>
          </div>
        </div>
      )}

      {/* TAB 4: FOTO PROFIL & CROP */}
      {activeTab === 'profil' && (
        <div className={`${cardClass} p-6 space-y-5 max-w-2xl`} style={cardStyle}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm">Foto Profil & Crop ({currentUser.name})</h3>
              <p className="text-xs text-slate-400">Unggah foto lalu atur zoom dan posisi untuk memotong dengan kanvas.</p>
            </div>
            <div className="flex gap-2">
              <label className="px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5" style={{ backgroundColor: draft.primaryColor }}>
                <Upload size={14} /> Pilih Foto
                <input type="file" accept="image/*" onChange={handleUploadAvatarFile} className="hidden" />
              </label>
              {rawAvatar && (
                <button
                  type="button"
                  onClick={() => { setRawAvatar(''); onUpdateAvatar(''); }}
                  className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold"
                >
                  Hapus Foto
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 items-center">
            <div
              className={`w-40 h-40 overflow-hidden border-2 border-sky-500 bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0 relative ${
                draft.avatarShape === 'rounded' ? 'rounded-2xl' : 'rounded-full'
              }`}
            >
              {rawAvatar ? (
                <img
                  ref={cropImgRef}
                  src={rawAvatar}
                  alt="crop preview"
                  className="w-full h-full object-cover select-none pointer-events-none"
                  style={{
                    transform: `translate(${cropX * 0.5}%, ${cropY * 0.5}%) scale(${cropZoom})`
                  }}
                />
              ) : (
                <span className="text-4xl font-bold text-slate-400">{currentUser.name.charAt(0)}</span>
              )}
            </div>

            <div className="flex-1 w-full space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Bentuk Bingkai Foto</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, avatarShape: 'circle' }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${draft.avatarShape === 'circle' ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 dark:border-slate-700'}`}
                  >
                    Lingkaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, avatarShape: 'rounded' }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${draft.avatarShape === 'rounded' ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 dark:border-slate-700'}`}
                  >
                    Rounded Square
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Zoom / Scale ({cropZoom.toFixed(2)}x)</label>
                <input type="range" min="1" max="2.5" step="0.05" value={cropZoom} onChange={(e) => setCropZoom(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Geser Horizontal X ({cropX}%)</label>
                <input type="range" min="-50" max="50" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Geser Vertikal Y ({cropY}%)</label>
                <input type="range" min="-50" max="50" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="w-full" />
              </div>
              {rawAvatar && (
                <button
                  type="button"
                  onClick={handleApplyCroppedAvatar}
                  className="px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm"
                  style={{ backgroundColor: draft.primaryColor }}
                >
                  Terapkan Hasil Crop
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PengaturanAkunView({ currentUser, onUpdateProfile, cardClass, cardStyle, c, isDark }) {
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [password, setPassword] = useState(currentUser.password);

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Pengaturan Akun</h1>
      <form onSubmit={(e) => { e.preventDefault(); onUpdateProfile({ ...currentUser, name, email, password }); }} className={`${cardClass} p-6 space-y-4`} style={cardStyle}>
        <div>
          <label className="text-xs font-semibold block mb-1">Nama Lengkap</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <div>
          <label className="text-xs font-semibold block mb-1">Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <div>
          <label className="text-xs font-semibold block mb-1">Ubah Password</label>
          <input type="text" required value={password} onChange={(e) => setPassword(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold" style={{ backgroundColor: c.primaryColor }}>Simpan Profil</button>
      </form>
    </div>
  );
}

function PengaturanUsersView({ users, currentUser, onSaveUser, onDeleteUser, cardClass, cardStyle, c, isDark }) {
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', role: 'Toko' });

  const handleAdd = (e) => {
    e.preventDefault();
    onSaveUser({ ...form, id: 'u-' + Date.now(), avatar: '', createdAt: new Date().toISOString() }, false);
    setForm({ name: '', username: '', email: '', password: '', role: 'Toko' });
  };

  return (
    <div className="space-y-6">
      <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Pengguna & Hak Akses</h1>
      <form onSubmit={handleAdd} className={`${cardClass} p-5 grid grid-cols-1 sm:grid-cols-5 gap-3`} style={cardStyle}>
        <input required placeholder="Nama Lengkap" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={`px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={`px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        <input required placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`px-3 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        <div className="flex gap-2">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={`flex-1 px-2 py-2 rounded-xl border text-xs ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <option value="Admin">Admin</option>
            <option value="Toko">Toko</option>
            <option value="Proyek">Proyek</option>
          </select>
          <button type="submit" className="px-3 py-2 rounded-xl text-white text-xs font-semibold" style={{ backgroundColor: c.primaryColor }}>+</button>
        </div>
      </form>

      <div className={`${cardClass} overflow-hidden`} style={cardStyle}>
        <table className="w-full text-sm text-left">
          <thead className={`text-xs uppercase ${isDark ? 'bg-slate-900/50 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
            <tr>
              <th className="px-5 py-3">Nama</th>
              <th className="px-5 py-3">Username / Email</th>
              <th className="px-5 py-3">Peran</th>
              <th className="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-3 font-medium">{u.name}</td>
                <td className="px-5 py-3 text-xs text-slate-500">{u.username} • {u.email}</td>
                <td className="px-5 py-3"><span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-700">{u.role}</span></td>
                <td className="px-5 py-3 text-right">
                  {u.id !== currentUser.id && <button type="button" onClick={() => onDeleteUser(u)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PengaturanSistemView({ system, onSaveSystem, cardClass, cardStyle, c, isDark }) {
  const [form, setForm] = useState(system);
  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Pengaturan Sistem</h1>
      <form onSubmit={(e) => { e.preventDefault(); onSaveSystem(form); }} className={`${cardClass} p-6 space-y-4`} style={cardStyle}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">Nama Aplikasi</label>
            <input value={form.appName} onChange={(e) => setForm({ ...form, appName: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Nama Perusahaan</label>
            <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Prefix TXN Toko Masuk</label>
            <input value={form.txnPrefixTokoIn} onChange={(e) => setForm({ ...form, txnPrefixTokoIn: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Prefix TXN Toko Keluar</label>
            <input value={form.txnPrefixTokoOut} onChange={(e) => setForm({ ...form, txnPrefixTokoOut: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
          </div>
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold" style={{ backgroundColor: c.primaryColor }}>Simpan Pengaturan Sistem</button>
      </form>
    </div>
  );
}

function PengaturanDataView({ data, onRestore, onReset, cardClass, cardStyle, c }) {
  const handleBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-water-jaya-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        onRestore(parsed);
      } catch (err) {
        console.error('Restore JSON parse failed:', err);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Pengaturan Data & Backup</h1>
      <div className={`${cardClass} p-6 space-y-5`} style={cardStyle}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm">Backup Database (JSON)</h3>
            <p className="text-xs text-slate-500">Unduh seluruh data transaksi, proyek, pengguna, stok, dan pengaturan.</p>
          </div>
          <button type="button" onClick={handleBackup} className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shrink-0" style={{ backgroundColor: c.primaryColor }}><Database size={15} /> Backup</button>
        </div>
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm">Restore Database (JSON)</h3>
            <p className="text-xs text-slate-500">Pulihkan database dari file backup sebelumnya.</p>
          </div>
          <label className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer flex items-center gap-1.5 shrink-0">
            <Upload size={15} /> Pilih File
            <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
          </label>
        </div>
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm text-rose-600">Reset ke Data Contoh Awal</h3>
            <p className="text-xs text-slate-500">Mengembalikan aplikasi ke data simulasi awal Water Jaya.</p>
          </div>
          <button type="button" onClick={onReset} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"><RefreshCw size={15} /> Reset Data</button>
        </div>
      </div>
    </div>
  );
}

function PengaturanNotifView({ system, onSave, cardClass, cardStyle, c, isDark }) {
  const [form, setForm] = useState(system);
  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="font-bold" style={{ fontSize: `${c.headingSize}px` }}>Pengaturan Notifikasi</h1>
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className={`${cardClass} p-6 space-y-4`} style={cardStyle}>
        <label className="flex items-center justify-between text-sm">
          <span>Notifikasi Transaksi Baru</span>
          <input type="checkbox" checked={form.notifyNewTxn} onChange={(e) => setForm({ ...form, notifyNewTxn: e.target.checked })} className="w-4 h-4" />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span>Pengingat Laporan Harian</span>
          <input type="checkbox" checked={form.dailyReminder} onChange={(e) => setForm({ ...form, dailyReminder: e.target.checked })} className="w-4 h-4" />
        </label>
        <div>
          <label className="text-xs font-semibold block mb-1">Batas Peringatan Pengeluaran Besar (Rp)</label>
          <input type="number" value={form.expenseThreshold} onChange={(e) => setForm({ ...form, expenseThreshold: Number(e.target.value) })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <div>
          <label className="text-xs font-semibold block mb-1">Batas Peringatan Anggaran Proyek (%)</label>
          <input type="number" min="10" max="100" value={form.budgetWarningPct} onChange={(e) => setForm({ ...form, budgetWarningPct: Number(e.target.value) })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'}`} />
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold" style={{ backgroundColor: c.primaryColor }}>Simpan Pengaturan</button>
      </form>
    </div>
  );
}
