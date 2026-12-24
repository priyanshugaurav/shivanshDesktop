import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Activity, AlertCircle, ArrowUpRight, Bell, Calendar, CheckCircle2,
    Clock, Flame, MapPin, Package, Phone, RefreshCw, Target, Truck,
    UserCheck, Wrench, X
} from 'lucide-react';
import {
    Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
    ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { useAuth } from '../context/AuthContext';

const API_URL = (import.meta.env.VITE_API_URL || '') + '/api';

const THEME_CONFIG = {
    emerald: { hex: '#10b981', hexSoft: '#ecfdf5', gradient: 'from-emerald-500 to-teal-600' },
    blue: { hex: '#3b82f6', hexSoft: '#eff6ff', gradient: 'from-blue-500 to-indigo-600' },
    violet: { hex: '#8b5cf6', hexSoft: '#f5f3ff', gradient: 'from-violet-500 to-purple-600' },
    amber: { hex: '#f59e0b', hexSoft: '#fffbeb', gradient: 'from-amber-500 to-orange-500' },
    rose: { hex: '#f43f5e', hexSoft: '#fff1f2', gradient: 'from-rose-500 to-pink-600' },
    slate: { hex: '#334155', hexSoft: '#f1f5f9', gradient: 'from-slate-700 to-slate-900' },
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const getThemeMeta = (theme) => {
    const key = Object.keys(THEME_CONFIG).find((k) => theme?.primary?.includes(k));
    return key ? THEME_CONFIG[key] : THEME_CONFIG.emerald;
};

const formatISTTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
    });
};

const formatShortDate = (val) => {
    if (!val) return '-';
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
};

const getInitials = (name) => {
    if (!name) return '?';
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();
};

const PriorityTag = ({ type }) => {
    const t = String(type || 'Warm').toLowerCase();
    const cls =
        t === 'hot'
            ? 'bg-rose-50 text-rose-700'
            : t === 'warm'
            ? 'bg-amber-50 text-amber-700'
            : 'bg-slate-100 text-slate-600';
    return (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}`}>
            {type || 'Warm'}
        </span>
    );
};

const StatusBadge = ({ status }) => {
    if (status === 'checked_out') {
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">Full Day</span>;
    }
    if (status === 'present') {
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700">In Field</span>;
    }
    return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500">Offline</span>;
};

const CleanTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-xl shadow-lg text-xs">
            {label && <p className="text-[11px] font-bold text-slate-400 mb-1">{label}</p>}
            <div className="space-y-1">
                {payload.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-slate-200">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || '#10b981' }} />
                            {entry.name}
                        </span>
                        <span className="font-extrabold tabular-nums">{entry.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const SectionTitle = ({ number, title, subtitle, theme, actionLabel, onAction }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
            <span className={`h-6 w-6 rounded-lg ${theme.primary} text-white flex items-center justify-center text-[10px] font-black`}>
                {number}
            </span>
            <div>
                <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">{title}</h2>
                <p className="text-[11px] text-slate-400 font-medium">{subtitle}</p>
            </div>
        </div>
        {actionLabel && onAction && (
            <button
                onClick={onAction}
                className={`self-start sm:self-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold ${theme.light} ${theme.text} hover:opacity-90 transition-opacity cursor-pointer`}
            >
                <span>{actionLabel}</span>
                <ArrowUpRight className="w-3 h-3" />
            </button>
        )}
    </div>
);

const Home = ({ theme: t, setActiveTab }) => {
    const { user } = useAuth();
    const themeMeta = getThemeMeta(t);
    const THEME_COLOR = themeMeta.hex;

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const [activeSection, setActiveSection] = useState('all'); // 'all' | 'enquiry' | 'sales' | 'spares'
    const [timeRange, setTimeRange] = useState('All Time');
    const [customMonth, setCustomMonth] = useState(MONTHS_SHORT[new Date().getMonth()]);
    const [customYear, setCustomYear] = useState(new Date().getFullYear().toString());

    const [followupTab, setFollowupTab] = useState('overdue');
    const [salesBreakdownTab, setSalesBreakdownTab] = useState('models');
    const [salesModelFilter, setSalesModelFilter] = useState('all'); // 'all' | 'rajhans' | 'bajaj'
    const [stockBrandTab, setStockBrandTab] = useState('rajhans'); // 'rajhans' | 'bajaj'
    const [sparesListTab, setSparesListTab] = useState('alerts');
    const [selectedStaff, setSelectedStaff] = useState(null);

    const getDateRange = useCallback(() => {
        const now = new Date();
        let start, end;
        if (timeRange === 'Today') {
            start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        } else if (timeRange === 'Last 30 Days') {
            start = new Date(now.getTime() - 29 * 86400000);
            start.setHours(0, 0, 0, 0);
            end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        } else if (timeRange === 'This Month') {
            start = new Date(now.getFullYear(), now.getMonth(), 1);
            end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        } else if (timeRange === 'Last Month') {
            start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        } else if (timeRange === 'Custom Month') {
            const m = MONTHS_SHORT.indexOf(customMonth);
            start = new Date(Number(customYear), m, 1);
            end = new Date(Number(customYear), m + 1, 0, 23, 59, 59, 999);
        } else {
            return { startDate: null, endDate: null };
        }
        return { startDate: start.toISOString(), endDate: end.toISOString() };
    }, [timeRange, customMonth, customYear]);

    const loadOverviewData = useCallback(async () => {
        const { startDate, endDate } = getDateRange();
        const params = new URLSearchParams();
        if (startDate && endDate) {
            params.set('startDate', startDate);
            params.set('endDate', endDate);
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`${API_URL}/dashboard/home-overview${query}`, {
            headers: { Authorization: localStorage.getItem('token') },
        });
        if (!res.ok) throw new Error('Unable to load operations overview');
        return res.json();
    }, [getDateRange]);

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            const json = await loadOverviewData();
            setData(json);
            setError(null);
        } catch (err) {
            console.error('Home refresh error:', err);
            setError(err.message);
        } finally {
            setRefreshing(false);
        }
    }, [loadOverviewData]);

    useEffect(() => {
        let cancelled = false;
        loadOverviewData()
            .then((json) => {
                if (!cancelled) {
                    setData(json);
                    setError(null);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    console.error('Home fetch error:', err);
                    setError(err.message);
                    setLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [loadOverviewData]);

    const enq = data?.enquirySection;
    const sales = data?.salesSection;
    const spares = data?.sparesSection;
    const meta = data?.meta;

    const staffEnquiries = useMemo(() => {
        if (!selectedStaff || !enq) return [];
        const all = [
            ...(enq.recentEnquiries || []),
            ...(enq.followups?.overdueQueue || []),
            ...(enq.followups?.todayQueue || []),
            ...(enq.followups?.upcomingQueue || []),
        ];
        const map = new Map();
        all.forEach((item) => {
            if (item.staff_name === selectedStaff.name && !map.has(item.id)) {
                map.set(item.id, item);
            }
        });
        return Array.from(map.values());
    }, [selectedStaff, enq]);

    const activeFollowupItems = useMemo(() => {
        if (!enq) return [];
        if (followupTab === 'overdue') return enq.followups?.overdueQueue || [];
        if (followupTab === 'today') return enq.followups?.todayQueue || [];
        if (followupTab === 'upcoming') return enq.followups?.upcomingQueue || [];
        if (followupTab === 'recent') return enq.recentEnquiries || [];
        return enq.followups?.recentLogs || [];
    }, [enq, followupTab]);

    const salesBreakdownItems = useMemo(() => {
        if (!sales?.charts) return [];
        if (salesBreakdownTab === 'models') {
            if (salesModelFilter === 'rajhans') return sales.charts.byModelRajhans || [];
            if (salesModelFilter === 'bajaj') return sales.charts.byModelBajaj || [];
            return sales.charts.byModel || [];
        }
        if (salesBreakdownTab === 'dto') return sales.charts.byDto || [];
        if (salesBreakdownTab === 'financier') return sales.charts.byFinancier || [];
        return sales.charts.dseLeaderboard || [];
    }, [sales, salesBreakdownTab, salesModelFilter]);

    const monthlyDeliveryChartData = useMemo(() => {
        const rows = sales?.charts?.monthlyTrend || [];
        return rows.map((r) => ({
            ...r,
            monthShort: r.label ? r.label.split(' ')[0] : r.monthKey,
        }));
    }, [sales]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] gap-3">
                <div className={`h-11 w-11 rounded-2xl ${t.primary} flex items-center justify-center shadow-md`}>
                    <RefreshCw className="w-5 h-5 text-white animate-spin" />
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading Overview...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-2xl max-w-md mx-auto mt-12">
                <AlertCircle className="h-9 w-9 text-rose-500 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-900">Unable to load Home Overview</h3>
                <p className="text-xs text-slate-600 mt-1 mb-4">{error}</p>
                <button
                    onClick={handleRefresh}
                    className={`px-4 py-2 rounded-xl ${t.primary} text-white text-xs font-bold cursor-pointer`}
                >
                    Retry
                </button>
            </div>
        );
    }

    const navigateTo = (tab) => {
        if (typeof setActiveTab === 'function') setActiveTab(tab);
    };

    const showEnquiry = activeSection === 'all' || activeSection === 'enquiry';
    const showSales = activeSection === 'all' || activeSection === 'sales';
    const showSpares = activeSection === 'all' || activeSection === 'spares';
    const maxBreakdownCount = Math.max(...salesBreakdownItems.map((x) => x.count || 0), 1);

    return (
        <div className="space-y-6 pb-12 font-sans text-slate-800 max-w-6xl mx-auto animate-in fade-in duration-300">
            {/* ===================================================================== */}
            {/* HEADER & CONTROLS (MINIMAL)                                           */}
            {/* ===================================================================== */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                            <span className={`w-1.5 h-1.5 rounded-full ${t.primary} animate-pulse`} />
                            {enq?.connected ? 'Live Operations' : 'Desktop Sync'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-[11px] font-medium text-slate-400">{meta?.todayIST}</span>
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                        Hi, {user?.username ? user.username.charAt(0).toUpperCase() + user.username.slice(1) : 'Team'}
                    </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* 3-Section Filter */}
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'enquiry', label: 'Enquiry' },
                            { id: 'sales', label: 'Sales' },
                            { id: 'spares', label: 'Spares' },
                        ].map((sec) => {
                            const active = activeSection === sec.id;
                            return (
                                <button
                                    key={sec.id}
                                    onClick={() => setActiveSection(sec.id)}
                                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        active ? `${t.primary} text-white shadow-xs` : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {sec.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Period Filter */}
                    <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <select
                            value={timeRange}
                            onChange={(e) => setTimeRange(e.target.value)}
                            className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                        >
                            <option value="All Time">All Time</option>
                            <option value="Last 30 Days">Last 30 Days</option>
                            <option value="This Month">This Month</option>
                            <option value="Last Month">Last Month</option>
                            <option value="Today">Today</option>
                            <option value="Custom Month">Custom Month</option>
                        </select>

                        {timeRange === 'Custom Month' && (
                            <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                                <select
                                    value={customMonth}
                                    onChange={(e) => setCustomMonth(e.target.value)}
                                    className="bg-slate-50 px-1.5 py-0.5 rounded text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {MONTHS_SHORT.map((m) => <option key={m} value={m}>{m}</option>)}
                                </select>
                                <select
                                    value={customYear}
                                    onChange={(e) => setCustomYear(e.target.value)}
                                    className="bg-slate-50 px-1.5 py-0.5 rounded text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleRefresh}
                        title="Refresh"
                        className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-2xs cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* TOP KPI HERO ROW (STANDARD COMPACT DASHBOARD SIZE)                    */}
            {/* ===================================================================== */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Primary Theme Gradient Card */}
                <div
                    onClick={() => setActiveSection('enquiry')}
                    className={`p-4 rounded-2xl bg-gradient-to-br ${themeMeta.gradient} text-white shadow-sm cursor-pointer hover:-translate-y-0.5 transition-transform`}
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">Enquiries</span>
                        <Target className="w-4 h-4 text-white/80" />
                    </div>
                    <div className="text-2xl font-black tabular-nums">{enq?.summary?.total ?? 0}</div>
                    <p className="text-[11px] font-semibold text-white/85 mt-1">
                        {enq?.summary?.hot ?? 0} Hot · {enq?.followups?.overdueCount ?? 0} Overdue F/U
                    </p>
                </div>

                {/* Staff Attendance Card */}
                <div
                    onClick={() => setActiveSection('enquiry')}
                    className="p-4 rounded-2xl bg-slate-900 text-white shadow-sm cursor-pointer hover:-translate-y-0.5 transition-transform"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Staff Today</span>
                        <UserCheck className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black tabular-nums">{enq?.attendance?.checkedInToday ?? 0}</span>
                        <span className="text-sm font-bold text-slate-400">/ {enq?.attendance?.totalFieldStaff ?? 0}</span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">
                        {enq?.attendance?.attendanceRateToday ?? 0}% field · {enq?.attendance?.desktopStaff?.active ?? 0} showroom
                    </p>
                </div>

                {/* Vehicles Delivered Card */}
                <div
                    onClick={() => setActiveSection('sales')}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs cursor-pointer hover:-translate-y-0.5 transition-transform"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Delivered</span>
                        <Truck className={`w-4 h-4 ${t.text}`} />
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-slate-900 tabular-nums">{sales?.summary?.totalDeliveries ?? 0}</span>
                        <span className="text-[11px] font-bold text-slate-500">{sales?.stock?.totalAvailable ?? 0} in stock</span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 mt-1">
                        Rajhans {sales?.summary?.rajhansCount ?? 0} · Bajaj {sales?.summary?.bajajCount ?? 0}
                    </p>
                </div>

                {/* Spares Stock Card */}
                <div
                    onClick={() => setActiveSection('spares')}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs cursor-pointer hover:-translate-y-0.5 transition-transform"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Spares Stock</span>
                        <Wrench className={`w-4 h-4 ${t.text}`} />
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-slate-900 tabular-nums">{spares?.summary?.totalStockUnits ?? 0}</span>
                        <span className="text-[11px] font-bold text-slate-500">{spares?.summary?.totalSkus ?? 0} SKUs</span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 mt-1">
                        {spares?.summary?.outOfStockCount ?? 0} out · {spares?.summary?.lowStockCount ?? 0} low stock
                    </p>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* SECTION 01: ENQUIRY, FOLLOW-UPS & STAFF ATTENDANCE                    */}
            {/* ===================================================================== */}
            {showEnquiry && (
                <section className="space-y-6 pt-2">
                    <SectionTitle
                        number="01"
                        title="Enquiry, Follow-ups & Staff Attendance"
                        subtitle="Live field leads, follow-up schedule & GPS check-ins"
                        theme={t}
                    />

                    {/* Row 1: 2 Spacious Columns (Enquiry Summary + 10-Day Flow Graph) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Enquiry Summary & Brand Bars */}
                        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-6">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-base font-extrabold text-slate-900">Lead Summary</h3>
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${t.light} ${t.text}`}>
                                        {enq?.summary?.evSharePct ?? 0}% EV Interest
                                    </span>
                                </div>

                                {/* Hot / Warm / Cold Big Clean Tiles */}
                                <div className="grid grid-cols-3 gap-3 mb-6">
                                    <div className="p-4 rounded-2xl bg-slate-50 text-center">
                                        <div className="text-3xl font-black text-rose-600 tabular-nums">{enq?.summary?.hot ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-1">Hot</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-50 text-center">
                                        <div className="text-3xl font-black text-amber-600 tabular-nums">{enq?.summary?.warm ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-1">Warm</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-50 text-center">
                                        <div className="text-3xl font-black text-slate-700 tabular-nums">{enq?.summary?.cold ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-1">Cold</div>
                                    </div>
                                </div>

                                {/* Clean Brand Bars (No ugly rings) */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
                                        <span>By Manufacturer</span>
                                        <span>{enq?.summary?.brokersTotal ?? 0} Brokers</span>
                                    </div>
                                    {(enq?.charts?.byManufacturer || []).map((m, idx) => {
                                        const pct = enq?.summary?.total ? Math.round((m.count / enq.summary.total) * 100) : 0;
                                        return (
                                            <div key={m.name} className="space-y-1.5">
                                                <div className="flex items-center justify-between text-sm font-bold">
                                                    <span className="text-slate-800">{m.name}</span>
                                                    <span className="text-slate-900 tabular-nums">
                                                        {m.count} <span className="text-xs font-medium text-slate-400">({pct}%)</span>
                                                    </span>
                                                </div>
                                                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full transition-all duration-500"
                                                        style={{
                                                            width: `${pct}%`,
                                                            backgroundColor: idx === 0 ? THEME_COLOR : idx === 1 ? '#1e293b' : '#94a3b8',
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                                <span>Open: <strong className="text-slate-900">{enq?.summary?.open ?? 0}</strong></span>
                                <span>EV: <strong className="text-slate-900">{enq?.summary?.evCount ?? 0}</strong></span>
                                <span>Other: <strong className="text-slate-900">{enq?.summary?.otherModelCount ?? 0}</strong></span>
                                <span>Converted: <strong className="text-slate-900">{enq?.summary?.converted ?? 0}</strong></span>
                            </div>
                        </div>

                        {/* 10-Day Enquiry & Follow-up Graph */}
                        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Enquiry &amp; Follow-up Activity</h3>
                                    <p className="text-xs text-slate-400 font-medium">Daily new enquiries vs scheduled follow-ups (last 10 days)</p>
                                </div>
                                <div className="flex items-center gap-4 text-xs font-bold">
                                    <span className="flex items-center gap-1.5 text-slate-700">
                                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: THEME_COLOR }} /> Enquiries
                                    </span>
                                    <span className="flex items-center gap-1.5 text-slate-500">
                                        <span className="w-2.5 h-2.5 rounded-full bg-slate-800" /> F/U Due
                                    </span>
                                </div>
                            </div>

                            <div className="h-64 w-full">
                                {enq?.charts?.dailyTrend?.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={enq.charts.dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="enqThemeArea" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor={THEME_COLOR} stopOpacity={0.22} />
                                                    <stop offset="95%" stopColor={THEME_COLOR} stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} />
                                            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} />
                                            <Tooltip content={<CleanTooltip />} />
                                            <Area
                                                type="monotone"
                                                name="Enquiries"
                                                dataKey="enquiries"
                                                stroke={THEME_COLOR}
                                                strokeWidth={2.5}
                                                fill="url(#enqThemeArea)"
                                                dot={{ r: 3, fill: THEME_COLOR }}
                                                activeDot={{ r: 5 }}
                                            />
                                            <Area
                                                type="monotone"
                                                name="Follow-ups Due"
                                                dataKey="followups"
                                                stroke="#1e293b"
                                                strokeWidth={2}
                                                strokeDasharray="4 4"
                                                fill="none"
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="h-full flex items-center justify-center text-sm font-bold text-slate-400">
                                        No enquiry trend available
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                                {(enq?.charts?.bySegment || []).map((seg) => (
                                    <span key={seg.name} className="px-3 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                                        {seg.name}: {seg.count}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Row 2: Staff Attendance + Follow-ups Queue */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Staff Attendance */}
                        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-5">
                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">Staff Attendance</h3>
                                        <p className="text-xs text-slate-400 font-medium">
                                            GPS check-ins today &amp; 7-day trend · Click a staff card to inspect leads
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${t.light} ${t.text}`}>
                                            {enq?.attendance?.checkedInToday ?? 0} / {enq?.attendance?.totalFieldStaff ?? 0} Present
                                        </span>
                                        <button
                                            onClick={() => navigateTo('employees')}
                                            className="px-3 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                                        >
                                            All Staff ({enq?.attendance?.desktopStaff?.total ?? 0}) →
                                        </button>
                                    </div>
                                </div>

                                {/* 7-Day Attendance Strip */}
                                <div className="grid grid-cols-7 gap-2 mb-5">
                                    {(enq?.attendance?.weeklyTrend || []).map((day) => (
                                        <div
                                            key={day.date}
                                            className={`p-2.5 rounded-2xl text-center border ${
                                                day.isToday
                                                    ? `${t.primary} text-white border-transparent shadow-sm`
                                                    : 'bg-slate-50 text-slate-700 border-slate-100'
                                            }`}
                                        >
                                            <div className={`text-[11px] font-bold ${day.isToday ? 'text-white/80' : 'text-slate-400'}`}>
                                                {day.label}
                                            </div>
                                            <div className="text-lg font-black tabular-nums mt-0.5">{day.present}</div>
                                        </div>
                                    ))}
                                </div>

                                {/* Staff Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {(enq?.attendance?.staffList || []).map((emp) => (
                                        <button
                                            key={emp.id}
                                            onClick={() => setSelectedStaff(emp)}
                                            className="text-left p-4 rounded-2xl bg-slate-50/80 hover:bg-slate-100/80 border border-slate-200/60 transition-all cursor-pointer"
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-3">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                                        {getInitials(emp.name)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-extrabold text-slate-900 truncate">{emp.name}</p>
                                                        <p className="text-xs text-slate-500 truncate">
                                                            {emp.hubName ? `${emp.hubName} · ${formatISTTime(emp.checkInAt)}` : `${emp.monthPresentDays} days this month`}
                                                        </p>
                                                    </div>
                                                </div>
                                                <StatusBadge status={emp.todayStatus} />
                                            </div>
                                            <div className="flex items-center justify-between text-xs font-bold text-slate-600 pt-2.5 border-t border-slate-200/60">
                                                <span>Leads: <strong className="text-slate-900">{emp.enquiriesCount}</strong></span>
                                                <span>Open F/U: <strong className="text-slate-900">{emp.openFollowups}</strong></span>
                                                <span>Brokers: <strong className="text-slate-900">{emp.brokersCount}</strong></span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                                <span>
                                    Active Hubs: {(enq?.attendance?.activeHubs || []).map((h) => `${h.hub_name} (${h.todayCount})`).join(' · ')}
                                </span>
                                <span>
                                    Showroom: <strong className="text-slate-800">{enq?.attendance?.desktopStaff?.active ?? 0} Active</strong>
                                </span>
                            </div>
                        </div>

                        {/* Follow-ups Queue */}
                        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Follow-up Queue</h3>
                                    <p className="text-xs text-slate-400 font-medium">Callbacks &amp; latest leads</p>
                                </div>
                                <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold">
                                    {enq?.followups?.overdueCount ?? 0} Overdue
                                </span>
                            </div>

                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl mb-4 overflow-x-auto">
                                {[
                                    { id: 'overdue', label: `Overdue (${enq?.followups?.overdueCount ?? 0})` },
                                    { id: 'today', label: `Today (${enq?.followups?.todayCount ?? 0})` },
                                    { id: 'upcoming', label: `Upcoming (${enq?.followups?.upcomingCount ?? 0})` },
                                    { id: 'recent', label: `Latest (${enq?.recentEnquiries?.length ?? 0})` },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setFollowupTab(tab.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                                            followupTab === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex-1 space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                                {activeFollowupItems.length === 0 ? (
                                    <div className="h-48 flex flex-col items-center justify-center text-center bg-slate-50 rounded-2xl">
                                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-2" />
                                        <p className="text-sm font-bold text-slate-700">No items here</p>
                                    </div>
                                ) : (
                                    activeFollowupItems.map((item) => {
                                        const isOverdue = typeof item.daysUntil === 'number' && item.daysUntil < 0;
                                        const dueText =
                                            followupTab === 'recent'
                                                ? `Next: ${item.next_followup_date || '-'}`
                                                : isOverdue
                                                ? `${Math.abs(item.daysUntil)}d overdue`
                                                : item.daysUntil === 0
                                                ? 'Due Today'
                                                : `In ${item.daysUntil}d`;
                                        return (
                                            <div key={item.id} className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60 flex items-center justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-extrabold text-slate-900 truncate">{item.name}</span>
                                                        <PriorityTag type={item.enquiry_type} />
                                                    </div>
                                                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                                                        {item.manufacturer} · {item.location} · By {item.staff_name}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${isOverdue ? 'bg-rose-50 text-rose-600' : 'bg-white text-slate-600 border border-slate-200'}`}>
                                                        {dueText}
                                                    </span>
                                                    <a
                                                        href={`tel:${item.phone}`}
                                                        className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                                                        title={`Call ${item.phone}`}
                                                    >
                                                        <Phone className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* ===================================================================== */}
            {/* SECTION 02: VEHICLE SALES, PIPELINE & STOCK                           */}
            {/* ===================================================================== */}
            {showSales && (
                <section className="space-y-6 pt-4">
                    <SectionTitle
                        number="02"
                        title="Vehicle Sales & Live Stock"
                        subtitle="Monthly delivery volume, documentation pipeline & showroom stock"
                        theme={t}
                        actionLabel="Open Sales & Orders"
                        onAction={() => navigateTo('sales')}
                    />

                    {/* Row 1: Wide Monthly Delivery Volume Trend (7 cols) + Sales Breakdown (5 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Monthly Delivery Volume Trend */}
                        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Monthly Delivery Volume</h3>
                                    <p className="text-xs text-slate-400 font-medium">Vehicles delivered per month (Rajhans vs Bajaj)</p>
                                </div>
                                <div className="flex items-center gap-4 text-xs font-bold">
                                    <span className="flex items-center gap-1.5 text-slate-700">
                                        <span className="w-2.5 h-2.5 rounded-full bg-slate-900" /> Rajhans ({sales?.summary?.rajhansCount ?? 0})
                                    </span>
                                    <span className="flex items-center gap-1.5 text-slate-700">
                                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: THEME_COLOR }} /> Bajaj ({sales?.summary?.bajajCount ?? 0})
                                    </span>
                                </div>
                            </div>

                            <div className="h-64 w-full">
                                {monthlyDeliveryChartData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={monthlyDeliveryChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="monthShort"
                                                interval={0}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }}
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }}
                                            />
                                            <Tooltip content={<CleanTooltip />} cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }} />
                                            <Bar dataKey="rajhans" name="Rajhans" stackId="a" fill="#1e293b" barSize={26} radius={[0, 0, 4, 4]} />
                                            <Bar dataKey="bajaj" name="Bajaj" stackId="a" fill={THEME_COLOR} barSize={26} radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                        <Activity className="w-7 h-7 mb-2 opacity-40" />
                                        <span className="text-sm font-bold">No deliveries in selected period</span>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-500">
                                <span>Financed: <strong className="text-slate-900">{sales?.summary?.financedCount ?? 0}</strong> · Cash: <strong className="text-slate-900">{sales?.summary?.cashCount ?? 0}</strong></span>
                                <span>Lithium: <strong className="text-slate-900">{sales?.summary?.lithiumCount ?? 0}</strong> · Lead Acid: <strong className="text-slate-900">{sales?.summary?.leadAcidCount ?? 0}</strong> · CNG: <strong className="text-slate-900">{sales?.summary?.cngOtherCount ?? 0}</strong></span>
                            </div>
                        </div>

                        {/* Pipeline & Breakdown */}
                        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-5">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-base font-extrabold text-slate-900">Pipeline &amp; Breakdown</h3>
                                    <span className="text-xs font-bold text-slate-400">
                                        {sales?.summary?.pipelineCompleted ?? 0} / {sales?.summary?.allTimeCustomers ?? 0} Completed
                                    </span>
                                </div>

                                {/* Compact 3-Stage Pipeline Strip */}
                                <div className="grid grid-cols-3 gap-2.5 mb-5">
                                    {(sales?.charts?.funnel || []).map((f) => (
                                        <div key={f.stage} className="p-3 rounded-2xl bg-slate-50 text-center">
                                            <div className="text-2xl font-black text-slate-900 tabular-nums">{f.count}</div>
                                            <div className="text-[11px] font-bold text-slate-500">{f.stage}</div>
                                        </div>
                                    ))}
                                </div>

                                {/* Breakdown Tabs */}
                                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl mb-4">
                                    {[
                                        { id: 'models', label: 'Models' },
                                        { id: 'financier', label: 'Financier' },
                                        { id: 'dto', label: 'DTO' },
                                        { id: 'dse', label: 'DSE' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setSalesBreakdownTab(tab.id)}
                                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                salesBreakdownTab === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="space-y-2.5 max-h-[195px] overflow-y-auto pr-1">
                                    {salesBreakdownTab === 'models' && (
                                        <div className="flex items-center gap-1 pb-1">
                                            {[
                                                { id: 'all', label: 'All' },
                                                { id: 'rajhans', label: 'Rajhans (EV)' },
                                                { id: 'bajaj', label: 'Bajaj' },
                                            ].map((f) => (
                                                <button
                                                    key={f.id}
                                                    onClick={() => setSalesModelFilter(f.id)}
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                                                        salesModelFilter === f.id
                                                            ? f.id === 'bajaj' ? 'bg-indigo-600 text-white' : f.id === 'rajhans' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-white'
                                                            : 'bg-slate-100 text-slate-500 hover:text-slate-900'
                                                    }`}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {salesBreakdownItems.length === 0 ? (
                                        <div className="py-10 text-center text-xs font-bold text-slate-400">No records in period</div>
                                    ) : (
                                        salesBreakdownItems.map((item, idx) => {
                                            const pct = Math.round((item.count / maxBreakdownCount) * 100);
                                            const isBajajItem = item.make === 'Bajaj';
                                            return (
                                                <div key={`${item.make || ''}-${item.name}`} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs font-bold">
                                                        <span className="flex items-center gap-1.5 text-slate-800 truncate">
                                                            <span className="truncate">{item.name}</span>
                                                            {salesBreakdownTab === 'models' && item.make && (
                                                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase shrink-0 ${
                                                                    isBajajItem ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
                                                                }`}>
                                                                    {isBajajItem ? 'Bajaj' : 'EV'}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="text-slate-900 tabular-nums shrink-0">{item.count} units</span>
                                                    </div>
                                                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{
                                                                width: `${pct}%`,
                                                                backgroundColor: isBajajItem ? '#4f46e5' : idx === 0 ? THEME_COLOR : '#334155',
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Row 2: Showroom Vehicle Stock (5 cols) + Recent Deliveries (7 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Vehicle Stock — Rajhans Live Stock vs Bajaj Catalog */}
                        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Showroom Vehicle Stock</h3>
                                    <p className="text-xs text-slate-400 font-medium">
                                        {stockBrandTab === 'rajhans'
                                            ? `Rajhans EV: ${sales?.stock?.totalAvailable ?? 0} ready · ${sales?.stock?.totalSold ?? 0} sold`
                                            : `Bajaj Models (Catalog only · ${(sales?.stock?.bajajByModel || []).reduce((s, b) => s + (b.delivered || 0), 0)} delivered)`}
                                    </p>
                                </div>
                                <button
                                    onClick={() => navigateTo('stock')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${t.light} ${t.text} cursor-pointer`}
                                >
                                    Manage →
                                </button>
                            </div>

                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl mb-3">
                                <button
                                    onClick={() => setStockBrandTab('rajhans')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                        stockBrandTab === 'rajhans' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                    }`}
                                >
                                    Rajhans EV ({sales?.stock?.totalAvailable ?? 0} Left)
                                </button>
                                <button
                                    onClick={() => setStockBrandTab('bajaj')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                        stockBrandTab === 'bajaj' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                    }`}
                                >
                                    Bajaj Models ({(sales?.stock?.bajajByModel || []).length})
                                </button>
                            </div>

                            <div className="space-y-2 max-h-[225px] overflow-y-auto pr-1">
                                {stockBrandTab === 'rajhans' ? (
                                    (sales?.stock?.byModel || []).length === 0 ? (
                                        <div className="py-10 text-center text-xs font-bold text-slate-400">No Rajhans EV stock recorded</div>
                                    ) : (
                                        (sales?.stock?.byModel || []).map((m) => (
                                            <div key={m.name} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/80">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${m.available === 0 ? 'bg-rose-500' : m.available === 1 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                                                    <span className="text-sm font-bold text-slate-800 truncate">{m.name}</span>
                                                </div>
                                                <div className="flex items-center gap-3 text-xs font-bold tabular-nums shrink-0">
                                                    <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-900">
                                                        {m.available} avail
                                                    </span>
                                                    <span className="text-slate-400">{m.sold} sold</span>
                                                </div>
                                            </div>
                                        ))
                                    )
                                ) : (
                                    (sales?.stock?.bajajByModel || []).length === 0 ? (
                                        <div className="py-10 text-center text-xs font-bold text-slate-400">No Bajaj catalog models added</div>
                                    ) : (
                                        (sales?.stock?.bajajByModel || []).map((bm) => (
                                            <div key={bm.name} className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50/50 border border-indigo-100/70">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-indigo-500" />
                                                    <div className="min-w-0">
                                                        <span className="block text-sm font-bold text-slate-800 truncate">{bm.name}</span>
                                                        <span className="block text-[10px] font-bold text-indigo-600">Bajaj · Manual Entry</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-bold tabular-nums shrink-0">
                                                    <span className="px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-indigo-700">
                                                        {bm.delivered} delivered
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    )
                                )}
                            </div>
                        </div>

                        {/* Recent Deliveries */}
                        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Recent Vehicle Deliveries</h3>
                                    <p className="text-xs text-slate-400 font-medium">Latest dispatched challans</p>
                                </div>
                                <button
                                    onClick={() => navigateTo('sales')}
                                    className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                    View All →
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            <th className="pb-3 pr-3">Challan</th>
                                            <th className="pb-3 pr-3">Customer</th>
                                            <th className="pb-3 pr-3">Model</th>
                                            <th className="pb-3 pr-3">Date</th>
                                            <th className="pb-3 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(sales?.recentDeliveries || []).length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="py-10 text-center text-sm font-bold text-slate-400">
                                                    No deliveries in selected period
                                                </td>
                                            </tr>
                                        ) : (
                                            (sales?.recentDeliveries || []).slice(0, 6).map((del, i) => (
                                                <tr key={`${del.challanNo}-${i}`} className="hover:bg-slate-50/70">
                                                    <td className="py-3 pr-3 text-xs font-mono font-bold text-slate-600">#{del.challanNo}</td>
                                                    <td className="py-3 pr-3">
                                                        <div className="text-sm font-bold text-slate-900">{del.customerName}</div>
                                                        <div className="text-xs text-slate-400 truncate max-w-[160px]">{del.location || del.dto}</div>
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <div className="text-xs font-bold text-slate-800">{del.model}</div>
                                                        <div className="text-[11px] text-slate-400">{del.make} · {del.variant}</div>
                                                    </td>
                                                    <td className="py-3 pr-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                                                        {formatShortDate(del.challanDate)}
                                                    </td>
                                                    <td className="py-3 text-right whitespace-nowrap">
                                                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                                            del.hasAgreement ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                                        }`}>
                                                            {del.hasAgreement ? 'Completed' : 'Pending'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* ===================================================================== */}
            {/* SECTION 03: SPARES & WORKSHOP                                         */}
            {/* ===================================================================== */}
            {showSpares && (
                <section className="space-y-6 pt-4">
                    <SectionTitle
                        number="03"
                        title="Spares & Workshop"
                        subtitle="Spare stock levels, top moving parts & service issues (counts only)"
                        theme={t}
                        actionLabel="Open Spare Stock"
                        onAction={() => navigateTo('spare_stock')}
                    />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Spares Summary */}
                        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-5">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-base font-extrabold text-slate-900">Inventory Status</h3>
                                    <button
                                        onClick={() => navigateTo('spare_billing')}
                                        className={`px-3 py-1 rounded-full text-xs font-bold ${t.light} ${t.text} cursor-pointer`}
                                    >
                                        Billing →
                                    </button>
                                </div>

                                <div className="flex items-baseline gap-2 mb-5">
                                    <span className="text-4xl font-black text-slate-900 tabular-nums">{spares?.summary?.totalStockUnits ?? 0}</span>
                                    <span className="text-xs font-semibold text-slate-500">units across {spares?.summary?.totalSkus ?? 0} SKUs</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3.5 rounded-2xl bg-slate-50">
                                        <div className="text-2xl font-black text-emerald-600 tabular-nums">{spares?.summary?.healthyStockCount ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-0.5">Healthy SKUs</div>
                                    </div>
                                    <div className="p-3.5 rounded-2xl bg-slate-50">
                                        <div className="text-2xl font-black text-amber-600 tabular-nums">
                                            {(spares?.summary?.lowStockCount ?? 0) + (spares?.summary?.outOfStockCount ?? 0)}
                                        </div>
                                        <div className="text-xs font-bold text-slate-500 mt-0.5">Low / Out</div>
                                    </div>
                                    <div className="p-3.5 rounded-2xl bg-slate-50">
                                        <div className="text-2xl font-black text-slate-900 tabular-nums">{spares?.summary?.allTimeItemsIssued ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-0.5">Parts Issued</div>
                                    </div>
                                    <div className="p-3.5 rounded-2xl bg-slate-50">
                                        <div className="text-2xl font-black text-slate-900 tabular-nums">{spares?.summary?.allTimeBills ?? 0}</div>
                                        <div className="text-xs font-bold text-slate-500 mt-0.5">Service Bills</div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                                {(spares?.charts?.byCategory || []).map((cat) => (
                                    <span key={cat.name} className="px-3 py-1 rounded-full bg-slate-100">
                                        {cat.name}: {cat.units} units
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Top Moving Spares */}
                        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">Top Moving Spares</h3>
                                        <p className="text-xs text-slate-400 font-medium">
                                            {spares?.charts?.isShowingAllTimeTopMoving ? 'All-time units issued' : 'Units issued'}
                                        </p>
                                    </div>
                                </div>

                                <div className="h-56 w-full">
                                    {(spares?.charts?.topMovingItems || []).length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                data={spares.charts.topMovingItems}
                                                layout="vertical"
                                                margin={{ top: 5, right: 16, left: 0, bottom: 0 }}
                                            >
                                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                                <XAxis type="number" allowDecimals={false} hide />
                                                <YAxis
                                                    dataKey="name"
                                                    type="category"
                                                    axisLine={false}
                                                    tickLine={false}
                                                    width={115}
                                                    tick={{ fontSize: 10, fill: '#475569', fontWeight: 700 }}
                                                />
                                                <Tooltip content={<CleanTooltip />} cursor={{ fill: 'rgba(15, 23, 42, 0.03)' }} />
                                                <Bar dataKey="qty" name="Units Issued" barSize={16} radius={[0, 8, 8, 0]}>
                                                    {spares.charts.topMovingItems.map((_, idx) => (
                                                        <Cell key={idx} fill={idx === 0 ? THEME_COLOR : '#1e293b'} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-sm font-bold text-slate-400">
                                            No spare parts issued yet
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Stock Alerts & Recent Bills */}
                        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col">
                            <div className="flex items-center justify-between gap-2 mb-4">
                                <h3 className="text-base font-extrabold text-slate-900">Alerts &amp; Issues</h3>
                                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                                    <button
                                        onClick={() => setSparesListTab('alerts')}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                            sparesListTab === 'alerts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                        }`}
                                    >
                                        Alerts ({spares?.lowStockAlerts?.length ?? 0})
                                    </button>
                                    <button
                                        onClick={() => setSparesListTab('bills')}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                            sparesListTab === 'bills' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                        }`}
                                    >
                                        Issues ({spares?.recentBills?.length ?? 0})
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 space-y-2.5 max-h-[245px] overflow-y-auto pr-1">
                                {sparesListTab === 'alerts' ? (
                                    (spares?.lowStockAlerts || []).length === 0 ? (
                                        <div className="h-44 flex flex-col items-center justify-center bg-slate-50 rounded-2xl">
                                            <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
                                            <span className="text-xs font-bold text-slate-600">All parts in stock</span>
                                        </div>
                                    ) : (
                                        (spares?.lowStockAlerts || []).map((item) => (
                                            <div key={item.name} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50">
                                                <div className="min-w-0">
                                                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.name}</p>
                                                    <p className="text-[11px] text-slate-400 font-medium">{item.category}</p>
                                                </div>
                                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                                                    item.qty === 0 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                                                }`}>
                                                    {item.qty === 0 ? 'OUT (0)' : `${item.qty} left`}
                                                </span>
                                            </div>
                                        ))
                                    )
                                ) : (
                                    (spares?.recentBills || []).length === 0 ? (
                                        <div className="h-44 flex items-center justify-center text-xs font-bold text-slate-400">
                                            No spares bills recorded
                                        </div>
                                    ) : (
                                        (spares?.recentBills || []).map((bill) => (
                                            <div key={bill.id} className="p-3 rounded-2xl bg-slate-50">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-extrabold text-slate-900 truncate">{bill.customerName}</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-white text-[11px] font-bold text-slate-700 border border-slate-200 shrink-0">
                                                        {bill.totalQty} pcs
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-500 truncate mt-0.5">{bill.itemsSummary}</p>
                                                <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mt-1">
                                                    <span>{bill.isFreeService ? 'Free Service' : 'Parts Issue'}</span>
                                                    <span>{formatShortDate(bill.date)}</span>
                                                </div>
                                            </div>
                                        ))
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* ===================================================================== */}
            {/* STAFF INSPECTOR DRAWER (NON-MONETARY)                                 */}
            {/* ===================================================================== */}
            {selectedStaff && (
                <>
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-40"
                        onClick={() => setSelectedStaff(null)}
                    />
                    <div className="fixed inset-y-0 right-0 w-full sm:w-[440px] bg-white shadow-2xl z-50 flex flex-col border-l border-slate-200">
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                            <div className="flex items-center gap-3">
                                <div className={`w-11 h-11 rounded-2xl ${t.primary} text-white flex items-center justify-center text-sm font-black`}>
                                    {getInitials(selectedStaff.name)}
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">{selectedStaff.name}</h3>
                                    <p className="text-xs text-slate-500 font-medium">
                                        {selectedStaff.employee_code} · {selectedStaff.mobile}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedStaff(null)}
                                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 space-y-5">
                            <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Today&apos;s Attendance</span>
                                    <StatusBadge status={selectedStaff.todayStatus} />
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div>
                                        <span className="text-slate-400 block">Hub</span>
                                        <strong>{selectedStaff.hubName || 'Not Checked In'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block">Check-in (IST)</span>
                                        <strong>{formatISTTime(selectedStaff.checkInAt)}</strong>
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/10 text-center">
                                    <div>
                                        <div className="text-lg font-black">{selectedStaff.monthPresentDays}</div>
                                        <div className="text-[10px] text-slate-400">Days</div>
                                    </div>
                                    <div>
                                        <div className="text-lg font-black">{selectedStaff.enquiriesCount}</div>
                                        <div className="text-[10px] text-slate-400">Leads</div>
                                    </div>
                                    <div>
                                        <div className="text-lg font-black">{selectedStaff.openFollowups}</div>
                                        <div className="text-[10px] text-slate-400">Open F/U</div>
                                    </div>
                                    <div>
                                        <div className="text-lg font-black">{selectedStaff.brokersCount}</div>
                                        <div className="text-[10px] text-slate-400">Brokers</div>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                                    Assigned Enquiries ({staffEnquiries.length})
                                </h4>
                                {staffEnquiries.length === 0 ? (
                                    <div className="p-6 text-center bg-slate-50 rounded-2xl text-xs font-bold text-slate-400">
                                        No enquiries found for this staff member.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {staffEnquiries.map((lead) => (
                                            <div key={lead.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/60">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-extrabold text-slate-900">{lead.name}</span>
                                                    <PriorityTag type={lead.enquiry_type} />
                                                </div>
                                                <p className="text-xs text-slate-500 mt-1">
                                                    {lead.manufacturer} · {lead.model_type} · {lead.location}
                                                </p>
                                                <div className="flex items-center justify-between mt-2 text-xs font-bold text-slate-500">
                                                    <a href={`tel:${lead.phone}`} className="text-slate-700 hover:underline flex items-center gap-1">
                                                        <Phone className="w-3 h-3" /> {lead.phone}
                                                    </a>
                                                    <span>Next: {lead.next_followup_date || '-'}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default Home;
