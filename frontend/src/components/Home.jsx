import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Activity, AlertCircle, ArrowUpRight, Bell, Calendar, CheckCircle2,
    ChevronRight, Clock, Flame, MapPin, Package, Phone, RefreshCw,
    Target, Truck, UserCheck, Wrench, X, Zap
} from 'lucide-react';
import {
    Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
    RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { useAuth } from '../context/AuthContext';

const API_URL = (import.meta.env.VITE_API_URL || '') + '/api';

const THEME_HEX = {
    emerald: '#10b981',
    blue: '#3b82f6',
    violet: '#8b5cf6',
    amber: '#f59e0b',
    rose: '#f43f5e',
    slate: '#334155',
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const getThemeHex = (theme) => {
    const key = Object.keys(THEME_HEX).find((k) => theme?.primary?.includes(k));
    return key ? THEME_HEX[key] : '#10b981';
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

const PriorityBadge = ({ type }) => {
    const t = String(type || 'Warm').toLowerCase();
    const styles =
        t === 'hot'
            ? 'bg-rose-50 text-rose-700 border-rose-200/80'
            : t === 'warm'
            ? 'bg-amber-50 text-amber-700 border-amber-200/80'
            : 'bg-slate-100 text-slate-600 border-slate-200/80';
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide ${styles}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${t === 'hot' ? 'bg-rose-500' : t === 'warm' ? 'bg-amber-500' : 'bg-slate-400'}`} />
            {type || 'Warm'}
        </span>
    );
};

const AttendanceBadge = ({ status }) => {
    if (status === 'checked_out') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Full Day
            </span>
        );
    }
    if (status === 'present') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" /> In Field
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Not Checked In
        </span>
    );
};

const SectionHeader = ({ num, title, subtitle, badge, actionLabel, onAction }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-2xl bg-[#141619] text-white flex items-center justify-center text-xs font-black tracking-tight shadow-sm">
                {num}
            </div>
            <div>
                <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">{title}</h2>
                    {badge && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/70">
                            {badge}
                        </span>
                    )}
                </div>
                <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
            </div>
        </div>
        {actionLabel && onAction && (
            <button
                onClick={onAction}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-xs transition-all cursor-pointer"
            >
                <span>{actionLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
        )}
    </div>
);

const ChartTooltipBox = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="bg-[#141619] text-white px-3.5 py-2.5 rounded-2xl shadow-xl border border-white/10 text-xs">
            {label && <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">{label}</p>}
            <div className="space-y-1">
                {payload.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || '#10b981' }} />
                            {entry.name}
                        </span>
                        <span className="font-extrabold tabular-nums text-white">{entry.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const Home = ({ theme: t, setActiveTab }) => {
    const { user } = useAuth();
    const THEME_COLOR = getThemeHex(t);

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const [activeSection, setActiveSection] = useState('all'); // 'all' | 'enquiry' | 'sales' | 'spares'
    const [timeRange, setTimeRange] = useState('All Time');
    const [customMonth, setCustomMonth] = useState(MONTHS_SHORT[new Date().getMonth()]);
    const [customYear, setCustomYear] = useState(new Date().getFullYear().toString());

    const [followupTab, setFollowupTab] = useState('overdue'); // 'overdue' | 'today' | 'upcoming' | 'recent' | 'logs'
    const [salesBreakdownTab, setSalesBreakdownTab] = useState('models'); // 'models' | 'dto' | 'financier' | 'dse'
    const [sparesListTab, setSparesListTab] = useState('alerts'); // 'alerts' | 'bills'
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
            console.error('Home overview refresh error:', err);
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
                    console.error('Home overview fetch error:', err);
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

    // Concentric radial bar data for Section 1 ("Month/Pipeline Progress" style)
    const radialMixData = useMemo(() => {
        if (!enq?.summary) return [];
        const total = Math.max(enq.summary.total, 1);
        const warmHotPct = Math.round(((enq.summary.hot + enq.summary.warm) / total) * 100);
        const evPct = enq.summary.evSharePct || 0;
        const attPct = enq.attendance?.attendanceRateToday || 0;
        return [
            { name: 'Attendance', value: Math.max(attPct, 4), realValue: attPct, fill: '#94a3b8' },
            { name: 'Active Warm/Hot', value: Math.max(warmHotPct, 4), realValue: warmHotPct, fill: '#334155' },
            { name: 'EV Interest', value: Math.max(evPct, 4), realValue: evPct, fill: THEME_COLOR },
        ];
    }, [enq, THEME_COLOR]);

    // Staff Inspector Drawer leads filter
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
        if (salesBreakdownTab === 'models') return sales.charts.byModel || [];
        if (salesBreakdownTab === 'dto') return sales.charts.byDto || [];
        if (salesBreakdownTab === 'financier') return sales.charts.byFinancier || [];
        return sales.charts.dseLeaderboard || [];
    }, [sales, salesBreakdownTab]);

    const salesChartData = useMemo(() => {
        if (!sales?.charts) return [];
        const monthly = sales.charts.monthlyTrend || [];
        const daily = sales.charts.dailyTrend || [];
        if (meta?.isPeriodFiltered && monthly.length <= 1 && daily.length > 0) {
            return daily;
        }
        return monthly;
    }, [sales, meta]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[#141619] flex items-center justify-center shadow-lg">
                    <RefreshCw className="w-5 h-5 text-white animate-spin" />
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Syncing Business Telemetry...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8 text-center bg-rose-50/60 border border-rose-200 rounded-3xl max-w-lg mx-auto mt-12">
                <AlertCircle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
                <h3 className="text-base font-extrabold text-slate-900">Unable to load Home Overview</h3>
                <p className="text-xs text-slate-600 mt-1 mb-4">{error}</p>
                <button
                    onClick={handleRefresh}
                    className="px-4 py-2 rounded-xl bg-[#141619] text-white text-xs font-bold cursor-pointer"
                >
                    Retry Sync
                </button>
            </div>
        );
    }

    const navigateTo = (tab) => {
        if (typeof setActiveTab === 'function') {
            setActiveTab(tab);
        }
    };

    const showEnquiry = activeSection === 'all' || activeSection === 'enquiry';
    const showSales = activeSection === 'all' || activeSection === 'sales';
    const showSpares = activeSection === 'all' || activeSection === 'spares';

    const maxBreakdownCount = Math.max(...salesBreakdownItems.map((x) => x.count || 0), 1);

    return (
        <div className="space-y-8 pb-16 font-sans text-slate-800 max-w-[1380px] mx-auto animate-in fade-in duration-500">
            {/* ===================================================================== */}
            {/* HEADER + 3-SECTION SWITCHER + PERIOD DOCK                             */}
            {/* ===================================================================== */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F7F7F5] p-4 sm:p-5 rounded-[24px] border border-slate-200/70">
                <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200/80 text-[10px] font-bold text-slate-600 shadow-2xs">
                            <span
                                className="w-1.5 h-1.5 rounded-full animate-pulse"
                                style={{ backgroundColor: enq?.connected ? '#10b981' : '#f59e0b' }}
                            />
                            {enq?.connected ? 'Live · shivanshauto-api + Desktop' : 'Desktop Sync Only'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 border border-slate-200/60 text-[10px] font-semibold text-slate-500">
                            <Clock className="w-3 h-3 text-slate-400" />
                            Today: {meta?.todayIST}
                        </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                        Hi, {user?.username ? user.username.charAt(0).toUpperCase() + user.username.slice(1) : 'Team'}!
                    </h1>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                        Operations snapshot across Enquiries, Vehicle Sales &amp; Spares — volume &amp; activity only.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* 3-Section Quick Filter Pills */}
                    <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-200/80 shadow-2xs">
                        {[
                            { id: 'all', label: 'All (3)' },
                            { id: 'enquiry', label: '01 Enquiry' },
                            { id: 'sales', label: '02 Sales' },
                            { id: 'spares', label: '03 Spares' },
                        ].map((sec) => {
                            const active = activeSection === sec.id;
                            return (
                                <button
                                    key={sec.id}
                                    onClick={() => setActiveSection(sec.id)}
                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                                        active
                                            ? 'bg-[#141619] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                    }`}
                                >
                                    {sec.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Time Range Filter */}
                    <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-2xs">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
                        <select
                            value={timeRange}
                            onChange={(e) => setTimeRange(e.target.value)}
                            className="bg-transparent text-[11px] font-extrabold text-slate-700 outline-none cursor-pointer pr-1"
                        >
                            <option value="All Time">All Time (Overall)</option>
                            <option value="Last 30 Days">Last 30 Days</option>
                            <option value="This Month">This Month</option>
                            <option value="Last Month">Last Month</option>
                            <option value="Today">Today</option>
                            <option value="Custom Month">Custom Month</option>
                        </select>

                        {timeRange === 'Custom Month' && (
                            <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
                                <select
                                    value={customMonth}
                                    onChange={(e) => setCustomMonth(e.target.value)}
                                    className="bg-slate-50 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {MONTHS_SHORT.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                                <select
                                    value={customYear}
                                    onChange={(e) => setCustomYear(e.target.value)}
                                    className="bg-slate-50 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {[2025, 2026, 2027].map((y) => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleRefresh}
                        title="Refresh Data"
                        className="p-2.5 rounded-2xl bg-white border border-slate-200/80 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs transition-all cursor-pointer active:scale-95"
                    >
                        <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* OVERALL BUSINESS PULSE STRIP (4 HIGH-LEVEL NON-MONETARY NUMBERS)      */}
            {/* ===================================================================== */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                    onClick={() => setActiveSection('enquiry')}
                    className="text-left p-4 rounded-[22px] bg-[#141619] text-white shadow-lg shadow-slate-900/10 hover:-translate-y-0.5 transition-all cursor-pointer relative overflow-hidden"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Active Enquiries</span>
                        <span className="p-1.5 rounded-xl bg-white/10">
                            <Target className="w-3.5 h-3.5 text-white" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black tabular-nums">{enq?.summary?.total ?? 0}</span>
                        <span className="text-[11px] font-semibold text-rose-300">{enq?.summary?.hot ?? 0} Hot</span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium mt-1.5">
                        {enq?.followups?.overdueCount ?? 0} overdue · {enq?.followups?.upcomingCount ?? 0} upcoming F/U
                    </p>
                </button>

                <button
                    onClick={() => setActiveSection('enquiry')}
                    className="text-left p-4 rounded-[22px] bg-white border border-slate-200/80 shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Staff On Duty Today</span>
                        <span className={`p-1.5 rounded-xl ${t.light}`}>
                            <UserCheck className={`w-3.5 h-3.5 ${t.text}`} />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900 tabular-nums">
                            {enq?.attendance?.checkedInToday ?? 0}
                            <span className="text-base font-bold text-slate-400">/{enq?.attendance?.totalFieldStaff ?? 0}</span>
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600">
                            {enq?.attendance?.attendanceRateToday ?? 0}%
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-1.5">
                        {enq?.attendance?.activeHubs?.length ?? 0} GPS hubs · +{enq?.attendance?.desktopStaff?.active ?? 0} showroom
                    </p>
                </button>

                <button
                    onClick={() => setActiveSection('sales')}
                    className="text-left p-4 rounded-[22px] bg-white border border-slate-200/80 shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Vehicles Delivered</span>
                        <span className="p-1.5 rounded-xl bg-slate-100">
                            <Truck className="w-3.5 h-3.5 text-slate-700" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900 tabular-nums">{sales?.summary?.totalDeliveries ?? 0}</span>
                        <span className="text-[11px] font-bold text-slate-500">
                            {sales?.stock?.totalAvailable ?? 0} in stock
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-1.5">
                        Rajhans {sales?.summary?.rajhansCount ?? 0} · Bajaj {sales?.summary?.bajajCount ?? 0}
                    </p>
                </button>

                <button
                    onClick={() => setActiveSection('spares')}
                    className="text-left p-4 rounded-[22px] bg-white border border-slate-200/80 shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Spares Stock Units</span>
                        <span className="p-1.5 rounded-xl bg-slate-100">
                            <Wrench className="w-3.5 h-3.5 text-slate-700" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900 tabular-nums">{spares?.summary?.totalStockUnits ?? 0}</span>
                        <span className={`text-[11px] font-bold ${(spares?.summary?.outOfStockCount ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {spares?.summary?.outOfStockCount ?? 0} out · {spares?.summary?.lowStockCount ?? 0} low
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-1.5">
                        {spares?.summary?.totalSkus ?? 0} SKUs · {spares?.summary?.allTimeItemsIssued ?? 0} parts issued
                    </p>
                </button>
            </div>

            {/* ===================================================================== */}
            {/* SECTION 01: ENQUIRY, FOLLOW-UPS & STAFF ATTENDANCE                    */}
            {/* ===================================================================== */}
            {showEnquiry && (
                <section className="space-y-5">
                    <SectionHeader
                        num="01"
                        title="Enquiry, Follow-ups & Staff Attendance"
                        subtitle="Live field leads, follow-up schedule & GPS check-ins synced from ShivanshApp"
                        badge={`${enq?.summary?.allTimeTotal ?? 0} Total Leads · ${enq?.summary?.brokersTotal ?? 0} Brokers`}
                    />

                    {/* Row 1: iDraft-inspired 3-Card Bento Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Card 1: Dark Matte Hero Card (Overall Enquiry Information) */}
                        <div className="lg:col-span-4 bg-[#141619] text-white rounded-[26px] p-5 sm:p-6 shadow-xl shadow-slate-900/10 flex flex-col justify-between relative overflow-hidden">
                            <div className="absolute -right-12 -top-12 w-36 h-36 rounded-full opacity-15 blur-2xl pointer-events-none" style={{ backgroundColor: THEME_COLOR }} />

                            <div>
                                <div className="flex items-center justify-between mb-5">
                                    <span className="text-xs font-bold text-slate-200 tracking-tight">Overall Enquiry Info</span>
                                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[10px] font-bold text-slate-200 border border-white/10">
                                        {enq?.summary?.evSharePct ?? 0}% EV
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-4 pb-5 border-b border-white/10">
                                    <div>
                                        <div className="text-4xl font-black tracking-tight tabular-nums">{enq?.summary?.total ?? 0}</div>
                                        <p className="text-[11px] text-slate-400 font-medium mt-1 leading-snug">
                                            Enquiries in<br />selected period
                                        </p>
                                    </div>
                                    <div>
                                        <div className="text-4xl font-black tracking-tight tabular-nums">{enq?.summary?.brokersTotal ?? 0}</div>
                                        <p className="text-[11px] text-slate-400 font-medium mt-1 leading-snug">
                                            Brokers in<br />field network
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* 3 Nested Dark Tiles inside Black Hero Card */}
                            <div className="grid grid-cols-3 gap-2.5 mt-5">
                                <div className="bg-white/[0.07] border border-white/[0.08] rounded-2xl p-3 text-center">
                                    <div className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-2">
                                        <Flame className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="text-xl font-black tabular-nums">{enq?.summary?.hot ?? 0}</div>
                                    <div className="text-[10px] font-semibold text-slate-400 mt-0.5">Hot</div>
                                </div>
                                <div className="bg-white/[0.07] border border-white/[0.08] rounded-2xl p-3 text-center">
                                    <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center mx-auto mb-2">
                                        <Zap className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="text-xl font-black tabular-nums">{enq?.summary?.warm ?? 0}</div>
                                    <div className="text-[10px] font-semibold text-slate-400 mt-0.5">Warm</div>
                                </div>
                                <div className="bg-white/[0.07] border border-white/[0.08] rounded-2xl p-3 text-center">
                                    <div className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center mx-auto mb-2">
                                        <Clock className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="text-xl font-black tabular-nums">{enq?.summary?.cold ?? 0}</div>
                                    <div className="text-[10px] font-semibold text-slate-400 mt-0.5">Cold</div>
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                <span>Open: <strong className="text-white">{enq?.summary?.open ?? 0}</strong></span>
                                <span>Converted: <strong className="text-emerald-400">{enq?.summary?.converted ?? 0}</strong></span>
                                <span>Closed: <strong className="text-slate-200">{enq?.summary?.closed ?? 0}</strong></span>
                            </div>
                        </div>

                        {/* Card 2: Smooth Dual-Curve Activity Graph */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div className="flex items-start justify-between gap-2 mb-3">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">10-Day Enquiry Pulse</h3>
                                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">New leads vs scheduled follow-ups</p>
                                </div>
                                <div className="flex items-center gap-3 text-[10px] font-bold">
                                    <span className="flex items-center gap-1 text-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-[#141619]" /> Leads
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: THEME_COLOR }} /> F/U Due
                                    </span>
                                </div>
                            </div>

                            <div className="h-48 w-full">
                                {enq?.charts?.dailyTrend?.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={enq.charts.dailyTrend} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="enqGradDark" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#141619" stopOpacity={0.14} />
                                                    <stop offset="95%" stopColor="#141619" stopOpacity={0} />
                                                </linearGradient>
                                                <linearGradient id="fuGradAccent" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor={THEME_COLOR} stopOpacity={0.18} />
                                                    <stop offset="95%" stopColor={THEME_COLOR} stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="label"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 700 }}
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 700 }}
                                            />
                                            <Tooltip content={<ChartTooltipBox />} />
                                            <Area
                                                type="monotone"
                                                name="New Leads"
                                                dataKey="enquiries"
                                                stroke="#141619"
                                                strokeWidth={2.2}
                                                fill="url(#enqGradDark)"
                                                dot={{ r: 2.5, fill: '#141619' }}
                                                activeDot={{ r: 5 }}
                                            />
                                            <Area
                                                type="monotone"
                                                name="Follow-ups Due"
                                                dataKey="followups"
                                                stroke={THEME_COLOR}
                                                strokeWidth={2}
                                                strokeDasharray="4 4"
                                                fill="url(#fuGradAccent)"
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                                        No trend data available
                                    </div>
                                )}
                            </div>

                            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>EV Leads: <strong className="text-slate-900">{enq?.summary?.evCount ?? 0}</strong></span>
                                <span>CNG / Other: <strong className="text-slate-900">{enq?.summary?.otherModelCount ?? 0}</strong></span>
                                <span>F/U Logs: <strong className="text-slate-900">{enq?.followups?.logsInPeriod ?? 0}</strong></span>
                            </div>
                        </div>

                        {/* Card 3: Concentric Radial Mix + Manufacturer & Segment Share */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div className="flex items-start justify-between mb-2">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Lead Brand &amp; Mix</h3>
                                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">Manufacturer &amp; buyer segment split</p>
                                </div>
                                <span className="text-xs font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-full">
                                    {enq?.summary?.evSharePct ?? 0}% EV
                                </span>
                            </div>

                            <div className="flex items-center gap-3 my-1">
                                <div className="w-32 h-32 relative shrink-0">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RadialBarChart
                                            cx="50%"
                                            cy="50%"
                                            innerRadius="32%"
                                            outerRadius="95%"
                                            barSize={8}
                                            data={radialMixData}
                                            startAngle={90}
                                            endAngle={-270}
                                        >
                                            <RadialBar background={{ fill: '#f1f5f9' }} cornerRadius={8} dataKey="value" />
                                        </RadialBarChart>
                                    </ResponsiveContainer>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                        <span className="text-lg font-black text-slate-900 tabular-nums">{enq?.summary?.evSharePct ?? 0}%</span>
                                        <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400">EV Mix</span>
                                    </div>
                                </div>

                                <div className="flex-1 space-y-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">By Brand</p>
                                    {(enq?.charts?.byManufacturer || []).map((m) => {
                                        const pct = enq?.summary?.total ? Math.round((m.count / enq.summary.total) * 100) : 0;
                                        return (
                                            <div key={m.name} className="space-y-1">
                                                <div className="flex items-center justify-between text-xs font-bold">
                                                    <span className="text-slate-700">{m.name}</span>
                                                    <span className="text-slate-900 tabular-nums">{m.count} <span className="text-[10px] text-slate-400 font-semibold">({pct}%)</span></span>
                                                </div>
                                                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className="h-full rounded-full bg-[#141619]" style={{ width: `${pct}%` }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                                {(enq?.charts?.bySegment || []).map((seg) => (
                                    <span
                                        key={seg.name}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F7F7F5] text-[11px] font-bold text-slate-700"
                                    >
                                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: THEME_COLOR }} />
                                        {seg.name}: {seg.count}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Row 2: Staff Attendance + Follow-ups Action Deck */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Staff Attendance Card */}
                        <div className="lg:col-span-7 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                                    <div>
                                        <h3 className="text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                                            <UserCheck className="w-4 h-4 text-slate-700" />
                                            Staff Attendance &amp; GPS Check-ins
                                        </h3>
                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                            Live field check-ins across {enq?.attendance?.activeHubs?.length ?? 0} hubs · Click a staff card to inspect leads
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-extrabold">
                                            {enq?.attendance?.checkedInToday ?? 0} / {enq?.attendance?.totalFieldStaff ?? 0} Today
                                        </span>
                                        <button
                                            onClick={() => navigateTo('employees')}
                                            className="px-2.5 py-1 rounded-full bg-[#F7F7F5] text-[10px] font-bold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                        >
                                            Staff ({enq?.attendance?.desktopStaff?.total ?? 0}) →
                                        </button>
                                    </div>
                                </div>

                                {/* 7-Day Attendance Bar Strip + Active GPS Hubs */}
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 p-3.5 rounded-2xl bg-[#F7F7F5] border border-slate-200/50">
                                    <div className="md:col-span-7">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Last 7 Days Check-ins</span>
                                            <span className="text-[10px] font-bold text-slate-600">
                                                In Field: {enq?.attendance?.inFieldToday ?? 0} · Full Day: {enq?.attendance?.fullDayToday ?? 0}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-7 gap-1.5">
                                            {(enq?.attendance?.weeklyTrend || []).map((day) => {
                                                const ratio = enq?.attendance?.totalFieldStaff
                                                    ? Math.min(100, Math.round((day.present / enq.attendance.totalFieldStaff) * 100))
                                                    : 0;
                                                return (
                                                    <div
                                                        key={day.date}
                                                        className={`flex flex-col items-center p-1.5 rounded-xl border ${
                                                            day.isToday
                                                                ? 'bg-[#141619] text-white border-[#141619]'
                                                                : 'bg-white text-slate-700 border-slate-200/60'
                                                        }`}
                                                    >
                                                        <span className={`text-[9px] font-bold ${day.isToday ? 'text-slate-300' : 'text-slate-400'}`}>
                                                            {day.label}
                                                        </span>
                                                        <span className="text-xs font-black tabular-nums my-0.5">{day.present}</span>
                                                        <div className={`w-full h-1 rounded-full overflow-hidden ${day.isToday ? 'bg-white/20' : 'bg-slate-100'}`}>
                                                            <div
                                                                className="h-full rounded-full"
                                                                style={{
                                                                    width: `${ratio}%`,
                                                                    backgroundColor: day.isToday ? '#34d399' : THEME_COLOR,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="md:col-span-5 flex flex-col justify-between border-t md:border-t-0 md:border-l border-slate-200/70 pt-3 md:pt-0 md:pl-3">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Active GPS Hubs Today</span>
                                        <div className="space-y-1.5">
                                            {(enq?.attendance?.activeHubs || []).map((hub) => (
                                                <div key={hub.id} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-xl border border-slate-200/60">
                                                    <span className="flex items-center gap-1.5 font-bold text-slate-700 truncate">
                                                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                                        {hub.hub_name}
                                                    </span>
                                                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${hub.todayCount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                                        {hub.todayCount} in
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Individual Staff Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {(enq?.attendance?.staffList || []).map((emp) => (
                                        <button
                                            key={emp.id}
                                            onClick={() => setSelectedStaff(emp)}
                                            className="text-left p-3.5 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all cursor-pointer group"
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-2.5">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-9 h-9 rounded-full bg-[#141619] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                                                        {getInitials(emp.name)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-extrabold text-slate-900 truncate group-hover:underline">{emp.name}</p>
                                                        <p className="text-[10px] font-medium text-slate-400 truncate">
                                                            {emp.hubName ? `${emp.hubName} · ${formatISTTime(emp.checkInAt)}` : `${emp.monthPresentDays} days this month`}
                                                        </p>
                                                    </div>
                                                </div>
                                                <AttendanceBadge status={emp.todayStatus} />
                                            </div>

                                            <div className="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-slate-100 text-center">
                                                <div>
                                                    <div className="text-xs font-black text-slate-900 tabular-nums">{emp.monthPresentDays}</div>
                                                    <div className="text-[9px] font-semibold text-slate-400">Days</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs font-black text-slate-900 tabular-nums">{emp.enquiriesCount}</div>
                                                    <div className="text-[9px] font-semibold text-slate-400">Leads</div>
                                                </div>
                                                <div>
                                                    <div className={`text-xs font-black tabular-nums ${emp.overdueFollowups > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                                                        {emp.openFollowups}
                                                    </div>
                                                    <div className="text-[9px] font-semibold text-slate-400">Open F/U</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs font-black text-slate-900 tabular-nums">{emp.brokersCount}</div>
                                                    <div className="text-[9px] font-semibold text-slate-400">Brokers</div>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                                <span>
                                    Showroom Roster: <strong className="text-slate-800">{enq?.attendance?.desktopStaff?.active ?? 0} Active</strong>
                                    {' '}({(enq?.attendance?.desktopStaff?.byRole || []).map((r) => `${r.count} ${r.role}`).join(' · ')})
                                </span>
                                <span className="text-[10px] text-slate-400">2–3d Reminder Window: {enq?.followups?.reminderWindowCount ?? 0}</span>
                            </div>
                        </div>

                        {/* Follow-ups & Recent Leads Card */}
                        <div className="lg:col-span-5 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col">
                            <div className="flex items-start justify-between gap-2 mb-3">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                                        <Bell className="w-4 h-4 text-slate-700" />
                                        Follow-ups &amp; Lead Queue
                                    </h3>
                                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                        Scheduled callbacks &amp; latest captured enquiries
                                    </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70 text-[10px] font-extrabold">
                                    {enq?.followups?.overdueCount ?? 0} Overdue
                                </span>
                            </div>

                            {/* Inner Filter Tabs */}
                            <div className="flex items-center gap-1 bg-[#F7F7F5] p-1 rounded-2xl mb-3 overflow-x-auto">
                                {[
                                    { id: 'overdue', label: `Overdue (${enq?.followups?.overdueCount ?? 0})` },
                                    { id: 'today', label: `Today (${enq?.followups?.todayCount ?? 0})` },
                                    { id: 'upcoming', label: `Upcoming (${enq?.followups?.upcomingCount ?? 0})` },
                                    { id: 'recent', label: `Latest (${enq?.recentEnquiries?.length ?? 0})` },
                                    { id: 'logs', label: `Logs (${enq?.followups?.recentLogs?.length ?? 0})` },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setFollowupTab(tab.id)}
                                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                                            followupTab === tab.id
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Queue List */}
                            <div className="flex-1 space-y-2.5 max-h-[385px] overflow-y-auto pr-1">
                                {activeFollowupItems.length === 0 ? (
                                    <div className="h-48 flex flex-col items-center justify-center text-center bg-[#F7F7F5] rounded-2xl p-6">
                                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-2" />
                                        <p className="text-xs font-extrabold text-slate-700">All clear in this queue</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">No items in {followupTab} right now.</p>
                                    </div>
                                ) : followupTab === 'logs' ? (
                                    activeFollowupItems.map((log) => (
                                        <div key={log.id} className="p-3 rounded-2xl bg-[#F7F7F5] border border-slate-200/60">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="text-xs font-extrabold text-slate-900">{log.customer_name}</span>
                                                <PriorityBadge type={log.outcome_type} />
                                            </div>
                                            <p className="text-[11px] text-slate-600 line-clamp-2">{log.remark}</p>
                                            <div className="flex items-center justify-between mt-2 text-[10px] font-semibold text-slate-400">
                                                <span>By {log.staff_name}</span>
                                                <span>{log.next_followup_date ? `Next: ${log.next_followup_date}` : formatShortDate(log.created_at)}</span>
                                            </div>
                                        </div>
                                    ))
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
                                            <div
                                                key={item.id}
                                                className="p-3.5 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 hover:shadow-xs transition-all"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-xs font-extrabold text-slate-900 truncate">{item.name}</p>
                                                            <PriorityBadge type={item.enquiry_type} />
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                                                            {item.manufacturer} · {item.model_type} · {item.location}
                                                        </p>
                                                    </div>
                                                    <a
                                                        href={`tel:${item.phone}`}
                                                        className="p-2 rounded-xl bg-[#F7F7F5] text-slate-600 hover:bg-[#141619] hover:text-white transition-colors shrink-0"
                                                        title={`Call ${item.phone}`}
                                                    >
                                                        <Phone className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-100 text-[10px] font-bold">
                                                    <span className="text-slate-500">Staff: <strong className="text-slate-800">{item.staff_name}</strong></span>
                                                    <span className={`px-2 py-0.5 rounded-full ${isOverdue ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'}`}>
                                                        {dueText}
                                                    </span>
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
                <section className="space-y-5">
                    <SectionHeader
                        num="02"
                        title="Vehicle Sales, Pipeline & Live Stock"
                        subtitle="Vehicle deliveries, brand split, financing vs cash count & inventory availability"
                        badge={`${sales?.summary?.allTimeDeliveries ?? 0} Total Delivered · ${sales?.stock?.totalAvailable ?? 0} Ready Stock`}
                        actionLabel="Open Sales & Orders"
                        onAction={() => navigateTo('sales')}
                    />

                    {/* Row 1: Pipeline Card + Paired Bar Chart + Breakdown Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Card 1: Pipeline & Non-Monetary Mix */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Sales Pipeline &amp; Mix</h3>
                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">Unit volume &amp; documentation stages</p>
                                    </div>
                                    <span className="text-2xl font-black text-slate-900 tabular-nums">{sales?.summary?.totalDeliveries ?? 0}</span>
                                </div>

                                {/* 3-Stage Pipeline Funnel */}
                                <div className="space-y-2.5 bg-[#F7F7F5] p-3.5 rounded-2xl mb-4">
                                    {(sales?.charts?.funnel || []).map((stage, idx) => {
                                        const maxStage = Math.max(...(sales?.charts?.funnel || []).map((s) => s.count), 1);
                                        const wPct = Math.round((stage.count / maxStage) * 100);
                                        return (
                                            <div key={stage.stage} className="space-y-1">
                                                <div className="flex justify-between text-[11px] font-bold">
                                                    <span className="text-slate-600">{stage.stage}</span>
                                                    <span className="text-slate-900 tabular-nums">{stage.count}</span>
                                                </div>
                                                <div className="h-2 bg-white rounded-full overflow-hidden border border-slate-200/50">
                                                    <div
                                                        className="h-full rounded-full transition-all duration-500"
                                                        style={{
                                                            width: `${wPct}%`,
                                                            backgroundColor: idx === 2 ? THEME_COLOR : idx === 1 ? '#334155' : '#94a3b8',
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1">
                                        <span>Pending Challan: <strong className="text-slate-800">{sales?.summary?.pendingChallan ?? 0}</strong></span>
                                        <span>Pending Agmt: <strong className="text-slate-800">{sales?.summary?.pendingAgreement ?? 0}</strong></span>
                                    </div>
                                </div>

                                {/* Brand Split + Financing vs Cash Count + Variant Split */}
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div className="p-3 rounded-2xl bg-[#F7F7F5]">
                                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Make Split</span>
                                        <div className="flex items-baseline justify-between text-xs font-extrabold text-slate-800">
                                            <span>Rajhans: {sales?.summary?.rajhansCount ?? 0}</span>
                                        </div>
                                        <div className="flex items-baseline justify-between text-xs font-extrabold text-slate-600 mt-0.5">
                                            <span>Bajaj: {sales?.summary?.bajajCount ?? 0}</span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-[#F7F7F5]">
                                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Mode (Units)</span>
                                        <div className="flex items-baseline justify-between text-xs font-extrabold text-slate-800">
                                            <span>Financed: {sales?.summary?.financedCount ?? 0}</span>
                                        </div>
                                        <div className="flex items-baseline justify-between text-xs font-extrabold text-slate-600 mt-0.5">
                                            <span>Cash: {sales?.summary?.cashCount ?? 0}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5 text-[10px] font-bold">
                                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">Lithium: {sales?.summary?.lithiumCount ?? 0}</span>
                                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">Lead Acid: {sales?.summary?.leadAcidCount ?? 0}</span>
                                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">CNG / Other: {sales?.summary?.cngOtherCount ?? 0}</span>
                            </div>
                        </div>

                        {/* Card 2: Dmm-style Paired Vertical Bar Chart (Rajhans vs Bajaj) */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div className="flex items-start justify-between gap-2 mb-3">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Delivery Volume Trend</h3>
                                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">Rajhans vs Bajaj units delivered</p>
                                </div>
                                <div className="flex items-center gap-3 text-[10px] font-bold">
                                    <span className="flex items-center gap-1 text-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-[#141619]" /> Rajhans
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: THEME_COLOR }} /> Bajaj
                                    </span>
                                </div>
                            </div>

                            <div className="h-56 w-full">
                                {salesChartData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={salesChartData} margin={{ top: 10, right: 6, left: -26, bottom: 0 }} barGap={3}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="label"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 700 }}
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 700 }}
                                            />
                                            <Tooltip content={<ChartTooltipBox />} cursor={{ fill: 'rgba(15, 23, 42, 0.03)' }} />
                                            <Bar dataKey="rajhans" name="Rajhans" fill="#141619" barSize={10} radius={[6, 6, 0, 0]} />
                                            <Bar dataKey="bajaj" name="Bajaj" fill={THEME_COLOR} barSize={10} radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                        <Activity className="w-6 h-6 mb-1.5 opacity-40" />
                                        <span className="text-xs font-bold">No deliveries in selected period</span>
                                    </div>
                                )}
                            </div>

                            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>All-time Profiles: <strong className="text-slate-900">{sales?.summary?.allTimeCustomers ?? 0}</strong></span>
                                <span>Agreements Done: <strong className="text-slate-900">{sales?.summary?.agreementsCompleted ?? 0}</strong></span>
                            </div>
                        </div>

                        {/* Card 3: Dmm-style Category Breakdown (Models / DTO / Financiers / DSE Units) */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-3">
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Sales Breakdown</h3>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Units Only</span>
                                </div>

                                <div className="flex items-center gap-1 bg-[#F7F7F5] p-1 rounded-2xl mb-4 overflow-x-auto">
                                    {[
                                        { id: 'models', label: 'Models' },
                                        { id: 'financier', label: 'Financier' },
                                        { id: 'dto', label: 'DTO' },
                                        { id: 'dse', label: 'DSE' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setSalesBreakdownTab(tab.id)}
                                            className={`flex-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition-all cursor-pointer ${
                                                salesBreakdownTab === tab.id
                                                    ? 'bg-white text-slate-900 shadow-xs'
                                                    : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                                    {salesBreakdownItems.length === 0 ? (
                                        <div className="py-12 text-center text-xs font-bold text-slate-400">
                                            No data in period
                                        </div>
                                    ) : (
                                        salesBreakdownItems.map((item, idx) => {
                                            const widthPct = Math.round((item.count / maxBreakdownCount) * 100);
                                            const isHighlight = idx === 0;
                                            return (
                                                <div
                                                    key={item.name}
                                                    className={`p-2.5 rounded-2xl border transition-all ${
                                                        isHighlight
                                                            ? 'bg-white border-slate-200 shadow-md shadow-slate-200/50'
                                                            : 'bg-[#F7F7F5]/70 border-transparent'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className={`w-6 h-6 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0 ${
                                                                isHighlight ? 'bg-[#141619] text-white' : 'bg-white text-slate-600 border border-slate-200/70'
                                                            }`}>
                                                                {idx + 1}
                                                            </span>
                                                            <span className="text-xs font-extrabold text-slate-800 truncate">{item.name}</span>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-black text-slate-800 tabular-nums shrink-0">
                                                            {item.count} units
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{
                                                                width: `${widthPct}%`,
                                                                backgroundColor: isHighlight ? THEME_COLOR : '#475569',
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

                    {/* Row 2: Live Vehicle Stock + Recent Deliveries */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Live Vehicle Stock Card */}
                        <div className="lg:col-span-5 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h3 className="text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                                            <Package className="w-4 h-4 text-slate-700" />
                                            Showroom Vehicle Stock
                                        </h3>
                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">Available vs sold units by model</p>
                                    </div>
                                    <button
                                        onClick={() => navigateTo('stock')}
                                        className="px-2.5 py-1 rounded-full bg-[#F7F7F5] text-[10px] font-bold text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                                    >
                                        Manage Stock →
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 mb-4">
                                    <div className="p-3.5 rounded-2xl bg-[#141619] text-white">
                                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Ready Available</span>
                                        <div className="text-2xl font-black tabular-nums mt-0.5">{sales?.stock?.totalAvailable ?? 0}</div>
                                        <span className="text-[10px] text-slate-400 font-medium">
                                            {(sales?.stock?.byVariant || []).map((v) => `${v.count} ${v.name}`).join(' · ') || 'No stock'}
                                        </span>
                                    </div>
                                    <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-slate-200/60">
                                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Stock Sold</span>
                                        <div className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">{sales?.stock?.totalSold ?? 0}</div>
                                        <span className="text-[10px] text-amber-600 font-bold">
                                            {sales?.stock?.lowStockModels?.length ?? 0} models low/empty
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                                    {(sales?.stock?.byModel || []).map((m) => (
                                        <div key={m.name} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F7F5]/70">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={`w-2 h-2 rounded-full shrink-0 ${m.available === 0 ? 'bg-rose-500' : m.available === 1 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                                                <span className="text-xs font-bold text-slate-800 truncate">{m.name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0 text-[11px] font-extrabold tabular-nums">
                                                <span className={`px-2 py-0.5 rounded-full ${m.available === 0 ? 'bg-rose-50 text-rose-600' : 'bg-white text-slate-900 border border-slate-200/60'}`}>
                                                    {m.available} avail
                                                </span>
                                                <span className="text-slate-400 font-semibold">{m.sold} sold</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Recent Deliveries Card */}
                        <div className="lg:col-span-7 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Recent Vehicle Deliveries</h3>
                                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">Latest challans dispatched with pipeline status</p>
                                </div>
                                <button
                                    onClick={() => navigateTo('sales')}
                                    className="text-[11px] font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                                >
                                    All Records <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                            <th className="pb-2.5 pr-3">Challan</th>
                                            <th className="pb-2.5 pr-3">Customer</th>
                                            <th className="pb-2.5 pr-3">Vehicle &amp; Variant</th>
                                            <th className="pb-2.5 pr-3">Date</th>
                                            <th className="pb-2.5 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(sales?.recentDeliveries || []).length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="py-10 text-center text-xs font-bold text-slate-400">
                                                    No deliveries in selected period
                                                </td>
                                            </tr>
                                        ) : (
                                            (sales?.recentDeliveries || []).map((del, i) => (
                                                <tr key={`${del.challanNo}-${i}`} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3 pr-3 text-xs font-mono font-bold text-slate-600">#{del.challanNo}</td>
                                                    <td className="py-3 pr-3">
                                                        <div className="text-xs font-extrabold text-slate-900">{del.customerName}</div>
                                                        <div className="text-[10px] text-slate-400 font-medium truncate max-w-[160px]">{del.location || del.dto}</div>
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <div className="text-xs font-bold text-slate-800">{del.model}</div>
                                                        <div className="text-[10px] text-slate-400 font-medium">{del.make} · {del.variant}</div>
                                                    </td>
                                                    <td className="py-3 pr-3 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                                                        {formatShortDate(del.challanDate)}
                                                    </td>
                                                    <td className="py-3 text-right whitespace-nowrap">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                            del.hasAgreement
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                                                : 'bg-amber-50 text-amber-700 border border-amber-200/70'
                                                        }`}>
                                                            {del.hasAgreement ? 'Completed' : 'Agmt Pending'}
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
                <section className="space-y-5">
                    <SectionHeader
                        num="03"
                        title="Spares & Workshop Activity"
                        subtitle="Spare parts stock health, top moving parts & service dispatches (counts only)"
                        badge={`${spares?.summary?.totalStockUnits ?? 0} Units · ${spares?.summary?.totalSkus ?? 0} SKUs`}
                        actionLabel="Open Spare Stock"
                        onAction={() => navigateTo('spare_stock')}
                    />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Card 1: Dark Spares Bento Snapshot */}
                        <div className="lg:col-span-4 bg-[#141619] text-white rounded-[26px] p-5 sm:p-6 shadow-xl shadow-slate-900/10 flex flex-col justify-between relative overflow-hidden">
                            <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full opacity-15 blur-2xl pointer-events-none" style={{ backgroundColor: THEME_COLOR }} />

                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <span className="text-xs font-bold text-slate-200">Spares Inventory Pulse</span>
                                    <button
                                        onClick={() => navigateTo('spare_billing')}
                                        className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white transition-colors cursor-pointer"
                                    >
                                        Billing →
                                    </button>
                                </div>

                                <div className="flex items-baseline gap-3 pb-4 border-b border-white/10">
                                    <span className="text-4xl font-black tabular-nums">{spares?.summary?.totalStockUnits ?? 0}</span>
                                    <span className="text-xs font-semibold text-slate-400">total units across {spares?.summary?.totalSkus ?? 0} SKUs</span>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 mt-4">
                                    <div className="p-3 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
                                        <div className="text-lg font-black tabular-nums text-emerald-400">{spares?.summary?.healthyStockCount ?? 0}</div>
                                        <div className="text-[10px] font-semibold text-slate-400">Healthy SKUs</div>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
                                        <div className="text-lg font-black tabular-nums text-amber-300">
                                            {(spares?.summary?.lowStockCount ?? 0) + (spares?.summary?.outOfStockCount ?? 0)}
                                        </div>
                                        <div className="text-[10px] font-semibold text-slate-400">
                                            {spares?.summary?.outOfStockCount ?? 0} out · {spares?.summary?.lowStockCount ?? 0} low
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
                                        <div className="text-lg font-black tabular-nums">{spares?.summary?.allTimeItemsIssued ?? 0}</div>
                                        <div className="text-[10px] font-semibold text-slate-400">Total Parts Issued</div>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
                                        <div className="text-lg font-black tabular-nums">{spares?.summary?.allTimeBills ?? 0}</div>
                                        <div className="text-[10px] font-semibold text-slate-400">Service Bills</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                                {(spares?.charts?.byCategory || []).map((cat) => (
                                    <span key={cat.name} className="px-2.5 py-1 rounded-xl bg-white/10 text-[10px] font-bold text-slate-200">
                                        {cat.name}: {cat.units} units ({cat.skus} SKUs)
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Card 2: Top Moving Parts + Stock Health Donut */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-start justify-between gap-2 mb-3">
                                    <div>
                                        <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Top Moving Spares</h3>
                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                            {spares?.charts?.isShowingAllTimeTopMoving ? 'All-time units issued (0 in period)' : 'Units issued by part name'}
                                        </p>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-[#F7F7F5] text-[10px] font-bold text-slate-600">
                                        Qty Sold
                                    </span>
                                </div>

                                <div className="h-48 w-full">
                                    {(spares?.charts?.topMovingItems || []).length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                data={spares.charts.topMovingItems}
                                                layout="vertical"
                                                margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                                            >
                                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                                <XAxis type="number" allowDecimals={false} hide />
                                                <YAxis
                                                    dataKey="name"
                                                    type="category"
                                                    axisLine={false}
                                                    tickLine={false}
                                                    width={110}
                                                    tick={{ fontSize: 10, fill: '#475569', fontWeight: 700 }}
                                                />
                                                <Tooltip content={<ChartTooltipBox />} cursor={{ fill: 'rgba(15, 23, 42, 0.03)' }} />
                                                <Bar dataKey="qty" name="Units Issued" barSize={14} radius={[0, 8, 8, 0]}>
                                                    {spares.charts.topMovingItems.map((_, idx) => (
                                                        <Cell key={idx} fill={idx === 0 ? THEME_COLOR : '#141619'} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                                            No spare parts issued yet
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Stock Health Strip */}
                            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] font-bold">
                                {(spares?.charts?.stockHealth || []).map((h) => (
                                    <span key={h.name} className="flex items-center gap-1.5 text-slate-600">
                                        <span className={`w-2 h-2 rounded-full ${
                                            h.name === 'Healthy' ? 'bg-emerald-500' : h.name === 'Low Stock' ? 'bg-amber-500' : 'bg-rose-500'
                                        }`} />
                                        {h.name}: {h.value}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Card 3: Low Stock Alerts & Recent Spares Bills */}
                        <div className="lg:col-span-4 bg-white rounded-[26px] p-5 sm:p-6 border border-slate-200/75 shadow-xs flex flex-col">
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Stock Alerts &amp; Issues</h3>
                                <div className="flex items-center gap-1 bg-[#F7F7F5] p-1 rounded-xl">
                                    <button
                                        onClick={() => setSparesListTab('alerts')}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                            sparesListTab === 'alerts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                        }`}
                                    >
                                        Alerts ({spares?.lowStockAlerts?.length ?? 0})
                                    </button>
                                    <button
                                        onClick={() => setSparesListTab('bills')}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                            sparesListTab === 'bills' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                        }`}
                                    >
                                        Issues ({spares?.recentBills?.length ?? 0})
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 space-y-2 max-h-[240px] overflow-y-auto pr-1">
                                {sparesListTab === 'alerts' ? (
                                    (spares?.lowStockAlerts || []).length === 0 ? (
                                        <div className="h-44 flex flex-col items-center justify-center text-center bg-[#F7F7F5] rounded-2xl">
                                            <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
                                            <span className="text-xs font-bold text-slate-700">All spare parts well stocked</span>
                                        </div>
                                    ) : (
                                        (spares?.lowStockAlerts || []).map((item) => (
                                            <div key={item.name} className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F7F7F5]">
                                                <div className="min-w-0">
                                                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.name}</p>
                                                    <p className="text-[10px] text-slate-400 font-semibold">{item.category}</p>
                                                </div>
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tabular-nums shrink-0 ${
                                                    item.qty === 0
                                                        ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                                                        : 'bg-amber-50 text-amber-700 border border-amber-200/80'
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
                                            <div key={bill.id} className="p-2.5 rounded-2xl bg-[#F7F7F5]">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-extrabold text-slate-900 truncate">{bill.customerName}</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-black text-slate-700 border border-slate-200/60 shrink-0">
                                                        {bill.totalQty} pcs
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{bill.itemsSummary}</p>
                                                <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold mt-1">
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
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[3px] z-40"
                        onClick={() => setSelectedStaff(null)}
                    />
                    <div className="fixed inset-y-0 right-0 w-full sm:w-[440px] bg-white shadow-2xl z-50 flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-[#F7F7F5]">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-[#141619] text-white flex items-center justify-center text-sm font-black">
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
                            {/* Attendance Status */}
                            <div className="p-4 rounded-2xl bg-[#141619] text-white space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Today&apos;s Attendance</span>
                                    <AttendanceBadge status={selectedStaff.todayStatus} />
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div>
                                        <span className="text-slate-400 block text-[10px]">Check-in Hub</span>
                                        <strong className="text-white">{selectedStaff.hubName || 'Not Checked In'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block text-[10px]">Check-in Time (IST)</span>
                                        <strong className="text-white">{formatISTTime(selectedStaff.checkInAt)}</strong>
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/10 text-center">
                                    <div>
                                        <div className="text-base font-black">{selectedStaff.monthPresentDays}</div>
                                        <div className="text-[9px] text-slate-400">Month Days</div>
                                    </div>
                                    <div>
                                        <div className="text-base font-black">{selectedStaff.enquiriesCount}</div>
                                        <div className="text-[9px] text-slate-400">Enquiries</div>
                                    </div>
                                    <div>
                                        <div className="text-base font-black">{selectedStaff.openFollowups}</div>
                                        <div className="text-[9px] text-slate-400">Open F/U</div>
                                    </div>
                                    <div>
                                        <div className="text-base font-black">{selectedStaff.brokersCount}</div>
                                        <div className="text-[9px] text-slate-400">Brokers</div>
                                    </div>
                                </div>
                            </div>

                            {/* Assigned Leads */}
                            <div>
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                                    Assigned Enquiries ({staffEnquiries.length})
                                </h4>
                                {staffEnquiries.length === 0 ? (
                                    <div className="p-6 text-center bg-[#F7F7F5] rounded-2xl text-xs font-bold text-slate-400">
                                        No enquiries found for this staff member in current view.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {staffEnquiries.map((lead) => (
                                            <div key={lead.id} className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-slate-200/60">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-extrabold text-slate-900">{lead.name}</span>
                                                    <PriorityBadge type={lead.enquiry_type} />
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-1">
                                                    {lead.manufacturer} · {lead.model_type} · {lead.location}
                                                </p>
                                                <div className="flex items-center justify-between mt-2 text-[10px] font-bold text-slate-500">
                                                    <a href={`tel:${lead.phone}`} className="text-slate-700 hover:underline flex items-center gap-1">
                                                        <Phone className="w-3 h-3" /> {lead.phone}
                                                    </a>
                                                    <span>Next F/U: {lead.next_followup_date || '-'}</span>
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
