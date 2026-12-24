import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    AlertCircle, Calendar, Clock, CreditCard, Download,
    Package, Receipt, RefreshCw, Truck,
    Users, Wallet, Zap
} from 'lucide-react';
import {
    Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer,
    Tooltip, XAxis, YAxis
} from 'recharts';
import * as XLSX from 'xlsx';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const THEME_CONFIG = {
    emerald: { hex: '#10b981', gradient: 'from-emerald-500 to-teal-600' },
    blue: { hex: '#3b82f6', gradient: 'from-blue-500 to-indigo-600' },
    violet: { hex: '#8b5cf6', gradient: 'from-violet-500 to-purple-600' },
    amber: { hex: '#f59e0b', gradient: 'from-amber-500 to-orange-500' },
    rose: { hex: '#f43f5e', gradient: 'from-rose-500 to-pink-600' },
    slate: { hex: '#334155', gradient: 'from-slate-700 to-slate-900' },
};

const getThemeMeta = (theme) => {
    const key = Object.keys(THEME_CONFIG).find((k) => theme?.primary?.includes(k));
    return key ? THEME_CONFIG[key] : THEME_CONFIG.emerald;
};

const formatINR = (val) => `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;

const formatCompactINR = (val) => {
    const n = Number(val) || 0;
    if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
    if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
    return formatINR(n);
};

const formatAxisINR = (val) => {
    const n = Number(val) || 0;
    if (n >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
    return n;
};

const Sparkline = ({ data, color = '#fff', height = 40 }) => {
    if (!data || data.length < 2) return null;
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    const points = data
        .map((d, i) => {
            const x = (i / (data.length - 1)) * 100;
            const y = 100 - ((d - min) / range) * 100;
            return `${x},${y}`;
        })
        .join(' ');
    const gradId = `sales-spark-${color.replace('#', '')}`;

    return (
        <svg viewBox="0 0 100 100" className="w-full overflow-visible" height={height} preserveAspectRatio="none">
            <defs>
                <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={`M0,100 ${points} L100,100 Z`} fill={`url(#${gradId})`} stroke="none" />
            <polyline
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                points={points}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
};

const FinancialTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="bg-slate-900 text-white px-3 py-2 rounded-xl shadow-lg text-xs">
            {label && <p className="text-[10px] font-bold text-slate-400 mb-1">{label}</p>}
            <div className="space-y-0.5">
                {payload.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-[11px] text-slate-200">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || '#10b981' }} />
                            {entry.name}
                        </span>
                        <span className="font-bold tabular-nums">
                            {entry.dataKey === 'units' ? `${entry.value} units` : formatINR(entry.value)}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const SectionTitle = ({ number, title, subtitle, theme }) => (
    <div className="flex items-center gap-2.5 pb-1.5 border-b border-slate-100">
        <span className={`h-6 w-6 rounded-lg ${theme.primary} text-white flex items-center justify-center text-[10px] font-black`}>
            {number}
        </span>
        <div>
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">{title}</h2>
            <p className="text-[11px] text-slate-400 font-medium">{subtitle}</p>
        </div>
    </div>
);

const SalesAnalytics = ({ theme: t }) => {
    const themeMeta = getThemeMeta(t);
    const THEME_COLOR = themeMeta.hex;

    const [timeRange, setTimeRange] = useState('All Time');
    const [customMonth, setCustomMonth] = useState(MONTHS_SHORT[new Date().getMonth()]);
    const [customYear, setCustomYear] = useState(new Date().getFullYear().toString());

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [analyticsData, setAnalyticsData] = useState(null);

    const [chartMode, setChartMode] = useState('profit_expense');
    const [bottomTab, setBottomTab] = useState('transactions');
    const [modelBrandTab, setModelBrandTab] = useState('ALL'); // 'ALL' | 'EV' | 'BAJAJ'
    const [stockBrandTab, setStockBrandTab] = useState('EV'); // 'EV' | 'BAJAJ'

    const fetchAnalyticsData = useCallback(async () => {
        const token = localStorage.getItem('token');
        const params = new URLSearchParams({
            range: timeRange,
            ...(timeRange === 'Custom Month' && { month: customMonth, year: customYear }),
        });
        const res = await fetch(`/api/analytics/sales?${params.toString()}`, {
            headers: { Authorization: token },
        });
        if (!res.ok) throw new Error('Failed to fetch sales analytics');
        return res.json();
    }, [timeRange, customMonth, customYear]);

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            const data = await fetchAnalyticsData();
            setAnalyticsData(data);
            setError(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setRefreshing(false);
        }
    }, [fetchAnalyticsData]);

    useEffect(() => {
        let cancelled = false;
        fetchAnalyticsData()
            .then((data) => {
                if (!cancelled) {
                    setAnalyticsData(data);
                    setError(null);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err.message);
                    setLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [fetchAnalyticsData]);

    const s = analyticsData?.summary || {};
    const monthlyData = useMemo(() => {
        return (analyticsData?.financialMixedData || []).map((m) => ({
            ...m,
            monthShort: m.name ? m.name.split(' ')[0] : m.monthKey,
        }));
    }, [analyticsData]);

    const expenseCategories = analyticsData?.expenseByCategory || [];
    const maxExpenseCat = Math.max(...expenseCategories.map((e) => e.amount || 0), 1);

    const financiers = analyticsData?.financierBreakdown || [];
    const models = useMemo(() => {
        if (modelBrandTab === 'EV') return analyticsData?.evModelDistribution || [];
        if (modelBrandTab === 'BAJAJ') return analyticsData?.bajajModelDistribution || [];
        return analyticsData?.modelDistribution || [];
    }, [analyticsData, modelBrandTab]);
    const maxModelUnits = Math.max(...models.map((m) => m.value || 0), 1);

    const handleExportReport = () => {
        if (!analyticsData) return;
        const wb = XLSX.utils.book_new();
        const summarySheet = XLSX.utils.json_to_sheet([
            { Metric: 'Period', Value: timeRange === 'Custom Month' ? `${customMonth} ${customYear}` : timeRange },
            { Metric: 'Total Sales Value (On-Road)', Value: s.totalRevenue || 0 },
            { Metric: 'Net Profit', Value: s.netProfit || 0 },
            { Metric: 'EV Net Profit', Value: s.evNetProfit || 0 },
            { Metric: 'Bajaj Net Profit', Value: s.bajajNetProfit || 0 },
            { Metric: 'Total Expenses', Value: s.totalExpenses || 0 },
            { Metric: 'Net Operating (Profit - Expenses)', Value: s.netAfterExpense || 0 },
            { Metric: 'Loan Disbursed', Value: s.totalLoan || 0 },
            { Metric: 'Down Payments Collected', Value: s.totalPaid || 0 },
            { Metric: 'Pending Dues', Value: s.pendingDues || 0 },
            { Metric: 'TDS', Value: s.tds || 0 },
        ]);
        XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');
        if (monthlyData.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthlyData), 'Monthly Financials');
        if (expenseCategories.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expenseCategories), 'Expense Categories');
        if ((analyticsData.recentSales || []).length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(analyticsData.recentSales), 'Recent Agreements');
        XLSX.writeFile(wb, `Sales_Analytics_${timeRange.replace(/\s+/g, '_')}.xlsx`);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] gap-2.5">
                <div className={`h-9 w-9 rounded-xl ${t.primary} flex items-center justify-center shadow-sm`}>
                    <RefreshCw className="w-4 h-4 text-white animate-spin" />
                </div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Loading Financial Analytics...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6 text-center bg-rose-50 border border-rose-200 rounded-2xl max-w-md mx-auto mt-10">
                <AlertCircle className="h-8 w-8 text-rose-500 mx-auto mb-2" />
                <h3 className="text-sm font-bold text-slate-900">Error loading Sales Analytics</h3>
                <p className="text-xs text-slate-600 mt-1 mb-3">{error}</p>
                <button
                    onClick={handleRefresh}
                    className={`px-3.5 py-1.5 rounded-lg ${t.primary} text-white text-xs font-bold cursor-pointer`}
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-12 font-sans text-slate-800 max-w-6xl mx-auto animate-in fade-in duration-300">
            {/* ===================================================================== */}
            {/* HEADER & CONTROLS (STANDARD COMPACT)                                  */}
            {/* ===================================================================== */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                            <span className={`w-1.5 h-1.5 rounded-full ${t.primary} animate-pulse`} />
                            Live Financial &amp; Sales Data
                        </span>
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">Sales &amp; Money Analytics</h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <select
                            value={timeRange}
                            onChange={(e) => setTimeRange(e.target.value)}
                            className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                        >
                            <option value="All Time">All Time</option>
                            <option value="This Month">This Month</option>
                            <option value="Last Month">Last Month</option>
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
                                    {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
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

                    <button
                        onClick={handleExportReport}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer ${t.primary}`}
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export</span>
                    </button>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* TOP 4-CARD KPI ROW (MATCHES ENQUIRY STATS & HOMEPAGE DESIGN)          */}
            {/* ===================================================================== */}
            {(() => {
                const profitSparkData = monthlyData.map((m) => Number(m.profit) || 0);
                const expensePctOfProfit = s.netProfit > 0 ? Math.min(100, Math.round(((s.totalExpenses || 0) / s.netProfit) * 100)) : 0;
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* 1. Net Profit (Theme Gradient + Watermark + Sparkline) */}
                        <div className={`relative p-5 rounded-2xl overflow-hidden shadow-lg text-white bg-gradient-to-br ${themeMeta.gradient}`}>
                            <div className="absolute top-0 right-0 p-3 opacity-10 pointer-events-none">
                                <Wallet className="w-20 h-20" />
                            </div>
                            <div className="relative z-10 flex flex-col h-full justify-between">
                                <div>
                                    <p className="text-white/90 font-bold text-[11px] uppercase tracking-wider">Net Profit</p>
                                    <h3 className="text-2xl lg:text-[26px] font-black mt-1.5 tracking-tight tabular-nums" title={formatINR(s.netProfit)}>
                                        {formatINR(s.netProfit)}
                                    </h3>
                                </div>
                                <div className="flex items-end justify-between gap-2 mt-3">
                                    <div className="h-10 w-28 opacity-90">
                                        <Sparkline data={profitSparkData} color="#fff" height={40} />
                                    </div>
                                    <span className="text-[10px] font-bold text-white/85 text-right whitespace-nowrap">
                                        EV {formatCompactINR(s.evNetProfit)} · Baj {formatCompactINR(s.bajajNetProfit)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 2. Expense (White Card + Icon Badge + Progress Bar) */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] hover:shadow-md transition-all group flex flex-col justify-between">
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <p className="text-slate-400 font-bold text-[11px] uppercase tracking-wider">Expense</p>
                                    <h3 className="text-2xl lg:text-[26px] font-black text-slate-800 mt-1 tabular-nums">
                                        {formatINR(s.totalExpenses)}
                                    </h3>
                                </div>
                                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 group-hover:scale-105 transition-transform">
                                    <Receipt className="w-5 h-5" />
                                </div>
                            </div>
                            <div>
                                <div className="w-full bg-slate-100 h-2 rounded-full mt-2 overflow-hidden">
                                    <div
                                        className="bg-rose-500 h-full rounded-full transition-all duration-700"
                                        style={{ width: `${expensePctOfProfit}%` }}
                                    />
                                </div>
                                <p className="text-[11px] text-slate-400 mt-2 font-bold text-right truncate">
                                    Net: <span className={s.netAfterExpense >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{formatINR(s.netAfterExpense)}</span>
                                </p>
                            </div>
                        </div>

                        {/* 3. Downpayment (White Card + Amber Icon Badge + Pill Badge) */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] hover:shadow-md transition-all group flex flex-col justify-between">
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <p className="text-slate-400 font-bold text-[11px] uppercase tracking-wider">Downpayment</p>
                                    <h3 className="text-2xl lg:text-[26px] font-black text-slate-800 mt-1 tabular-nums" title={formatINR(s.totalPaid)}>
                                        {formatINR(s.totalPaid)}
                                    </h3>
                                </div>
                                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 group-hover:scale-105 transition-transform">
                                    <CreditCard className="w-5 h-5" />
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg w-fit">
                                <Zap className="h-3 w-3 text-amber-500 shrink-0" />
                                <span>Sales {formatCompactINR(s.totalRevenue)} · Loan {formatCompactINR(s.totalLoan)}</span>
                            </div>
                        </div>

                        {/* 4. Dues (White Card + Indigo Icon Badge + Caption) */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] hover:shadow-md transition-all group flex flex-col justify-between">
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <p className="text-slate-400 font-bold text-[11px] uppercase tracking-wider">Dues</p>
                                    <h3 className="text-2xl lg:text-[26px] font-black text-slate-800 mt-1 tabular-nums">
                                        {formatINR(s.pendingDues)}
                                    </h3>
                                </div>
                                <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition-transform">
                                    <AlertCircle className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-xs text-slate-500 font-medium">
                                TDS: {formatINR(s.tds)} · {s.agreementsCount || 0} Agreements
                            </p>
                        </div>
                    </div>
                );
            })()}

            {/* ===================================================================== */}
            {/* SECTION 01: MONTHLY FINANCIALS & EXPENSE ANALYSIS                     */}
            {/* ===================================================================== */}
            <section className="space-y-4">
                <SectionTitle
                    number="01"
                    title="Monthly Financials & Expense Analysis"
                    subtitle="All-time monthly profit vs expenses trend & period spending"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Monthly Chart (7 cols) - Always All-Time across months */}
                    <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-extrabold text-slate-900">
                                        {chartMode === 'profit_expense' ? 'Monthly Profit vs Expenses' : 'Monthly Sales Value vs Units'}
                                    </h3>
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
                                        All-Time Trend
                                    </span>
                                </div>
                                <p className="text-xs text-slate-400 font-medium">Full multi-month trajectory</p>
                            </div>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
                                <button
                                    onClick={() => setChartMode('profit_expense')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                        chartMode === 'profit_expense' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                    }`}
                                >
                                    Profit vs Exp
                                </button>
                                <button
                                    onClick={() => setChartMode('revenue_units')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                        chartMode === 'revenue_units' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                    }`}
                                >
                                    Sales &amp; Units
                                </button>
                            </div>
                        </div>

                        <div className="h-64 w-full">
                            {monthlyData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                                        <CartesianGrid stroke="#f1f5f9" vertical={false} strokeDasharray="3 3" />
                                        <XAxis
                                            dataKey="monthShort"
                                            interval={0}
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700 }}
                                        />
                                        <YAxis
                                            yAxisId="left"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                                            tickFormatter={formatAxisINR}
                                        />
                                        {chartMode === 'revenue_units' && (
                                            <YAxis
                                                yAxisId="right"
                                                orientation="right"
                                                allowDecimals={false}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700 }}
                                            />
                                        )}
                                        <Tooltip content={<FinancialTooltip />} cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }} />
                                        {chartMode === 'profit_expense' ? (
                                            <>
                                                <Bar yAxisId="left" dataKey="profit" name="Net Profit" fill={THEME_COLOR} barSize={18} radius={[5, 5, 0, 0]} />
                                                <Line
                                                    yAxisId="left"
                                                    type="monotone"
                                                    dataKey="expenses"
                                                    name="Expenses"
                                                    stroke="#1e293b"
                                                    strokeWidth={2}
                                                    dot={{ r: 3, fill: '#1e293b' }}
                                                />
                                            </>
                                        ) : (
                                            <>
                                                <Bar yAxisId="left" dataKey="revenue" name="Sales Value" fill="#1e293b" barSize={18} radius={[5, 5, 0, 0]} />
                                                <Line
                                                    yAxisId="right"
                                                    type="monotone"
                                                    dataKey="units"
                                                    name="Units Sold"
                                                    stroke={THEME_COLOR}
                                                    strokeWidth={2}
                                                    dot={{ r: 3, fill: THEME_COLOR }}
                                                />
                                            </>
                                        )}
                                    </ComposedChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                                    No monthly records available
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Expense Breakdown by Category (5 cols) */}
                    <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Expense Breakdown</h3>
                                    <p className="text-xs text-slate-400 font-medium">{s.expenseCount || 0} entries in period</p>
                                </div>
                                <span className="text-base font-black text-slate-900 tabular-nums">{formatINR(s.totalExpenses)}</span>
                            </div>

                            <div className="space-y-2.5 max-h-[225px] overflow-y-auto pr-1">
                                {expenseCategories.length === 0 ? (
                                    <div className="py-12 text-center text-xs font-bold text-slate-400">No expenses in period</div>
                                ) : (
                                    expenseCategories.map((cat, idx) => {
                                        const pct = s.totalExpenses ? Math.round((cat.amount / s.totalExpenses) * 100) : 0;
                                        const widthPct = Math.round((cat.amount / maxExpenseCat) * 100);
                                        return (
                                            <div key={cat.name} className="space-y-1">
                                                <div className="flex items-center justify-between text-xs font-bold">
                                                    <span className="text-slate-700 truncate">{cat.name}</span>
                                                    <span className="text-slate-900 tabular-nums">
                                                        {formatINR(cat.amount)} <span className="text-slate-400 font-medium">({pct}%)</span>
                                                    </span>
                                                </div>
                                                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${widthPct}%`,
                                                            backgroundColor: idx === 0 ? THEME_COLOR : '#1e293b',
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
            </section>

            {/* ===================================================================== */}
            {/* SECTION 02: FINANCIER, BRAND & MODEL PROFITABILITY                    */}
            {/* ===================================================================== */}
            <section className="space-y-4">
                <SectionTitle
                    number="02"
                    title="Financier, Brand & Model Profitability"
                    subtitle="Breakdown of deals, loans & profit by financier and vehicle model"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Financier Analysis (6 cols) */}
                    <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-extrabold text-slate-900">Financier &amp; Cash Breakdown</h3>
                            <span className="text-xs font-bold text-slate-400">{s.agreementsCount || 0} Deals</span>
                        </div>

                        <div className="space-y-2 max-h-[245px] overflow-y-auto pr-1">
                            {financiers.length === 0 ? (
                                <div className="py-10 text-center text-xs font-bold text-slate-400">No agreements in period</div>
                            ) : (
                                financiers.map((fin, idx) => (
                                    <div key={fin.name} className="p-3 rounded-xl bg-slate-50/90 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 ${
                                                idx === 0 ? `${t.primary} text-white` : 'bg-white border border-slate-200 text-slate-700'
                                            }`}>
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-xs font-extrabold text-slate-900 truncate">{fin.name}</p>
                                                <p className="text-[11px] text-slate-500 font-medium">
                                                    {fin.units} units · Loan: {formatINR(fin.loan)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className={`text-xs font-black tabular-nums ${t.text}`}>{formatINR(fin.profit)}</div>
                                            <div className="text-[9px] font-bold text-slate-400 uppercase">Profit</div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Brand & Model Profitability (6 cols) */}
                    <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h3 className="text-base font-extrabold text-slate-900">Brand &amp; Model Performance</h3>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                                {[
                                    { id: 'ALL', label: 'All' },
                                    { id: 'EV', label: 'Rajhans (EV)' },
                                    { id: 'BAJAJ', label: 'Bajaj' },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setModelBrandTab(tab.id)}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                                            modelBrandTab === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 mb-4">
                            <div
                                onClick={() => setModelBrandTab('EV')}
                                className={`p-3 rounded-xl border cursor-pointer transition-colors ${modelBrandTab === 'EV' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}
                            >
                                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                                    <span>EV / Rajhans</span>
                                    <span>{s.evUnits || 0} units</span>
                                </div>
                                <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">{formatINR(s.evNetProfit)}</div>
                                <div className="text-[10px] text-slate-400 font-medium">Sales: {formatCompactINR(s.evRevenue)}</div>
                            </div>
                            <div
                                onClick={() => setModelBrandTab('BAJAJ')}
                                className={`p-3 rounded-xl border cursor-pointer transition-colors ${modelBrandTab === 'BAJAJ' ? 'bg-indigo-50/70 border-indigo-200' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}
                            >
                                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                                    <span>Bajaj</span>
                                    <span>{s.bajajUnits || 0} units</span>
                                </div>
                                <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">{formatINR(s.bajajNetProfit)}</div>
                                <div className="text-[10px] text-slate-400 font-medium">Sales: {formatCompactINR(s.bajajRevenue)}</div>
                            </div>
                        </div>

                        <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                            {models.length === 0 ? (
                                <div className="py-6 text-center text-xs font-bold text-slate-400">No models in selected period</div>
                            ) : models.map((m, idx) => {
                                const widthPct = Math.round((m.value / maxModelUnits) * 100);
                                const isBajajM = m.brand === 'BAJAJ';
                                return (
                                    <div key={`${m.brand || ''}-${m.name}`} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs font-bold gap-2">
                                            <span className="flex items-center gap-1.5 text-slate-700 truncate">
                                                <span className="truncate">{m.name} ({m.value})</span>
                                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase shrink-0 ${isBajajM ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                                    {isBajajM ? 'Bajaj' : 'EV'}
                                                </span>
                                            </span>
                                            <span className="text-slate-900 tabular-nums shrink-0">
                                                {formatINR(m.profit)} <span className="text-slate-400 font-medium">/ {formatCompactINR(m.revenue)}</span>
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${widthPct}%`,
                                                    backgroundColor: isBajajM ? '#4f46e5' : idx === 0 ? THEME_COLOR : '#334155',
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            {/* ===================================================================== */}
            {/* SECTION 03: CHALLAN, AGREEMENT PIPELINE, STOCK & TRANSACTIONS         */}
            {/* ===================================================================== */}
            <section className="space-y-4">
                <SectionTitle
                    number="03"
                    title="Challan, Agreement Pipeline & Stock"
                    subtitle="Document pipeline, live vehicle stock & recent agreements"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Left 5 cols */}
                    <div className="lg:col-span-5 space-y-4">
                        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                            <h3 className="text-base font-extrabold text-slate-900">Pipeline &amp; Challan Split</h3>
                            <div className="grid grid-cols-3 gap-2">
                                {(analyticsData?.funnelData || []).map((f) => (
                                    <div key={f.name} className="p-2.5 rounded-xl bg-slate-50 text-center">
                                        <div className="text-lg font-black text-slate-900 tabular-nums">{f.value}</div>
                                        <div className="text-[10px] font-bold text-slate-500">{f.name}</div>
                                    </div>
                                ))}
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                                {(analyticsData?.variantBreakdown || []).map((v) => (
                                    <span key={v.name} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                        {v.name}: {v.count}
                                    </span>
                                ))}
                                {(analyticsData?.dtoBreakdown || []).map((d) => (
                                    <span key={d.name} className={`px-2.5 py-0.5 rounded-full ${t.light} ${t.text}`}>
                                        {d.name}: {d.count}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Stock &amp; Model Split</h3>
                                    <p className="text-xs text-slate-400 font-medium">
                                        {stockBrandTab === 'EV'
                                            ? `Rajhans EV: ${analyticsData?.totalAvailable || 0} available · ${analyticsData?.totalSoldStock || 0} sold`
                                            : `Bajaj Catalog (${(analyticsData?.bajajCatalogSummary || []).length} models · no chassis stock)`}
                                    </p>
                                </div>
                                <Package className={`w-4 h-4 ${t.text}`} />
                            </div>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl mb-3">
                                <button
                                    onClick={() => setStockBrandTab('EV')}
                                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                        stockBrandTab === 'EV' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                    }`}
                                >
                                    Rajhans EV ({analyticsData?.totalAvailable || 0} Left)
                                </button>
                                <button
                                    onClick={() => setStockBrandTab('BAJAJ')}
                                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                        stockBrandTab === 'BAJAJ' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                    }`}
                                >
                                    Bajaj Models ({(analyticsData?.bajajCatalogSummary || []).length})
                                </button>
                            </div>
                            <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-1">
                                {stockBrandTab === 'EV' ? (
                                    (analyticsData?.availablePerModel || []).length === 0 ? (
                                        <div className="py-6 text-center text-xs font-bold text-slate-400">No EV stock recorded</div>
                                    ) : (
                                        (analyticsData?.availablePerModel || []).map((item) => (
                                            <div key={item.name} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                                                <span className="text-xs font-bold text-slate-800">{item.name}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-black text-slate-900 tabular-nums">
                                                        {item.count} avail
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-400 tabular-nums">{item.sold || 0} sold</span>
                                                </div>
                                            </div>
                                        ))
                                    )
                                ) : (
                                    (analyticsData?.bajajCatalogSummary || []).length === 0 ? (
                                        <div className="py-6 text-center text-xs font-bold text-slate-400">No Bajaj catalog models added</div>
                                    ) : (
                                        (analyticsData?.bajajCatalogSummary || []).map((item) => (
                                            <div key={item.name} className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50/50 border border-indigo-100/70">
                                                <div>
                                                    <span className="block text-xs font-bold text-slate-800">{item.name}</span>
                                                    <span className="block text-[9px] font-bold text-indigo-600 uppercase">Bajaj · Catalog Only</span>
                                                </div>
                                                <div className="text-right">
                                                    <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[11px] font-black text-indigo-700 tabular-nums">
                                                        {item.challanCount || 0} delivered
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    )
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right 7 cols */}
                    <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                            <h3 className="text-base font-extrabold text-slate-900">Agreements, Team &amp; Activity</h3>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
                                {[
                                    { id: 'transactions', label: 'Agreements' },
                                    { id: 'team', label: 'DSE & Brokers' },
                                    { id: 'activity', label: 'Activity' },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setBottomTab(tab.id)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                            bottomTab === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {bottomTab === 'transactions' && (
                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                            <th className="pb-2.5 pr-3">Customer</th>
                                            <th className="pb-2.5 pr-3">Model / Fin</th>
                                            <th className="pb-2.5 pr-3 text-right">Sales</th>
                                            <th className="pb-2.5 pr-3 text-right">Profit</th>
                                            <th className="pb-2.5 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(analyticsData?.recentSales || []).length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="py-10 text-center text-xs font-bold text-slate-400">
                                                    No agreements in selected period
                                                </td>
                                            </tr>
                                        ) : (
                                            (analyticsData?.recentSales || []).slice(0, 8).map((row, idx) => (
                                                <tr key={`${row.id}-${idx}`} className="hover:bg-slate-50/70">
                                                    <td className="py-2 pr-3">
                                                        <div className="text-xs font-bold text-slate-900">{row.customer}</div>
                                                        <div className="text-[10px] text-slate-400">#{row.id} · {row.date}</div>
                                                    </td>
                                                    <td className="py-2 pr-3">
                                                        <div className="text-xs font-bold text-slate-700">{row.model}</div>
                                                        <div className="text-[10px] text-slate-400">{row.financier}</div>
                                                    </td>
                                                    <td className="py-2 pr-3 text-right text-xs font-bold text-slate-700 tabular-nums whitespace-nowrap">
                                                        {formatINR(row.rawAmount)}
                                                    </td>
                                                    <td className={`py-2 pr-3 text-right text-xs font-black tabular-nums whitespace-nowrap ${t.text}`}>
                                                        {formatINR(row.rawProfit)}
                                                    </td>
                                                    <td className="py-2 text-right whitespace-nowrap">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                            row.status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                                        }`}>
                                                            {row.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {bottomTab === 'team' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                                <div>
                                    <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                                        <Users className="w-3 h-3" /> DSE Performance
                                    </h4>
                                    <div className="space-y-2">
                                        {(analyticsData?.dsePerformance || []).map((dse) => (
                                            <div key={dse.name} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between">
                                                <div>
                                                    <p className="text-xs font-extrabold text-slate-900">{dse.name}</p>
                                                    <p className="text-[10px] text-slate-500">{dse.closed} units · {formatCompactINR(dse.revenue)}</p>
                                                </div>
                                                <span className={`text-xs font-black tabular-nums ${t.text}`}>{formatINR(dse.profit)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                                        <Truck className="w-3 h-3" /> Top Brokers
                                    </h4>
                                    <div className="space-y-2">
                                        {(analyticsData?.brokerData || []).map((b) => (
                                            <div key={b.name} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between">
                                                <span className="text-xs font-extrabold text-slate-900">{b.name}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-black text-slate-800">
                                                    {b.count}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {bottomTab === 'activity' && (
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 flex-1">
                                {(analyticsData?.recentActivity || []).map((act, i) => (
                                    <div key={i} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                                                act.type === 'success' ? 'bg-emerald-500' :
                                                act.type === 'warning' ? 'bg-amber-500' :
                                                act.type === 'expense' ? 'bg-rose-500' : 'bg-blue-500'
                                            }`} />
                                            <span className="text-xs font-bold text-slate-800 truncate">{act.text}</span>
                                        </div>
                                        <span className="text-[10px] font-semibold text-slate-400 shrink-0 flex items-center gap-1">
                                            <Clock className="w-3 h-3" /> {act.time}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
};

export default SalesAnalytics;
