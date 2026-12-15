import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Activity, AlertCircle, Calendar, CheckCircle2, Clock,
    CreditCard, Download, Landmark, Package, Receipt, RefreshCw,
    TrendingUp, Truck, Users, Wallet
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

const formatAxisINR = (val) => {
    const n = Number(val) || 0;
    if (n >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
    return n;
};

const FinancialTooltip = ({ active, payload, label }) => {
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
                        <span className="font-extrabold tabular-nums">
                            {entry.dataKey === 'units' ? `${entry.value} units` : formatINR(entry.value)}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const SectionTitle = ({ number, title, subtitle, theme }) => (
    <div className="flex items-center gap-3 pb-1 border-b border-slate-100">
        <span className={`h-8 w-8 rounded-xl ${theme.primary} text-white flex items-center justify-center text-xs font-black shadow-xs`}>
            {number}
        </span>
        <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">{title}</h2>
            <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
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

    const [chartMode, setChartMode] = useState('profit_expense'); // 'profit_expense' | 'revenue_units'
    const [bottomTab, setBottomTab] = useState('transactions'); // 'transactions' | 'team' | 'activity'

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
    const models = analyticsData?.modelDistribution || [];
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
            { Metric: 'Agreements', Value: s.agreementsCount || 0 },
            { Metric: 'Challans', Value: s.challansCount || 0 },
        ]);
        XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

        if (monthlyData.length > 0) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthlyData), 'Monthly Financials');
        }
        if (expenseCategories.length > 0) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expenseCategories), 'Expense Categories');
        }
        if ((analyticsData.recentSales || []).length > 0) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(analyticsData.recentSales), 'Recent Agreements');
        }
        XLSX.writeFile(wb, `Sales_Analytics_${timeRange.replace(/\s+/g, '_')}.xlsx`);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] gap-3">
                <div className={`h-11 w-11 rounded-2xl ${t.primary} flex items-center justify-center shadow-md`}>
                    <RefreshCw className="w-5 h-5 text-white animate-spin" />
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading Financial Analytics...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-2xl max-w-md mx-auto mt-12">
                <AlertCircle className="h-9 w-9 text-rose-500 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-900">Error loading Sales Analytics</h3>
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

    return (
        <div className="space-y-10 pb-16 font-sans text-slate-800 max-w-[1320px] mx-auto animate-in fade-in duration-400">
            {/* ===================================================================== */}
            {/* HEADER & CONTROLS                                                     */}
            {/* ===================================================================== */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
                            <span className={`w-2 h-2 rounded-full ${t.primary} animate-pulse`} />
                            Live Financial &amp; Sales Telemetry
                        </span>
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Sales &amp; Money Analytics</h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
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
                                    className="bg-slate-50 px-1.5 py-0.5 rounded text-xs font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {MONTHS_SHORT.map((m) => <option key={m} value={m}>{m}</option>)}
                                </select>
                                <select
                                    value={customYear}
                                    onChange={(e) => setCustomYear(e.target.value)}
                                    className="bg-slate-50 px-1.5 py-0.5 rounded text-xs font-bold text-slate-700 outline-none cursor-pointer"
                                >
                                    {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleRefresh}
                        title="Refresh"
                        className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-2xs cursor-pointer"
                    >
                        <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    </button>

                    <button
                        onClick={handleExportReport}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer ${t.primary}`}
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Excel</span>
                    </button>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* HERO FINANCIAL KPI CARDS (6 CLEAN CARDS INCLUDING TOTAL EXPENSE)      */}
            {/* ===================================================================== */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. Net Profit (Theme Gradient Card) */}
                <div className={`p-6 rounded-3xl bg-gradient-to-br ${themeMeta.gradient} text-white shadow-lg`}>
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-white/80">Net Profit</span>
                        <Wallet className="w-5 h-5 text-white/80" />
                    </div>
                    <div className="text-3xl sm:text-4xl font-black tabular-nums">{formatINR(s.netProfit)}</div>
                    <p className="text-xs font-semibold text-white/85 mt-2">
                        EV {formatINR(s.evNetProfit)} · Bajaj {formatINR(s.bajajNetProfit)}
                    </p>
                </div>

                {/* 2. Total Expenses Card (Explicitly requested) */}
                <div className="p-6 rounded-3xl bg-slate-900 text-white shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Expenses</span>
                        <Receipt className="w-5 h-5 text-rose-400" />
                    </div>
                    <div className="text-3xl sm:text-4xl font-black tabular-nums">{formatINR(s.totalExpenses)}</div>
                    <p className="text-xs font-medium text-slate-400 mt-2">
                        {s.expenseCount || 0} entries · Net after exp:{' '}
                        <strong className={s.netAfterExpense >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {formatINR(s.netAfterExpense)}
                        </strong>
                    </p>
                </div>

                {/* 3. Total Sales Value */}
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Sales Value</span>
                        <TrendingUp className={`w-5 h-5 ${t.text}`} />
                    </div>
                    <div className="text-3xl sm:text-4xl font-black text-slate-900 tabular-nums">{formatINR(s.totalRevenue)}</div>
                    <p className="text-xs font-medium text-slate-500 mt-2">
                        {s.agreementsCount || 0} Agreements · {s.challansCount || 0} Challans
                    </p>
                </div>

                {/* 4. Loan Disbursed */}
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Loan Disbursed</span>
                        <Landmark className={`w-5 h-5 ${t.text}`} />
                    </div>
                    <div className="text-3xl font-black text-slate-900 tabular-nums">{formatINR(s.totalLoan)}</div>
                    <p className="text-xs font-medium text-slate-500 mt-2">Financed portfolio volume</p>
                </div>

                {/* 5. Down Payments Collected */}
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Down Payments Collected</span>
                        <CreditCard className={`w-5 h-5 ${t.text}`} />
                    </div>
                    <div className="text-3xl font-black text-slate-900 tabular-nums">{formatINR(s.totalPaid)}</div>
                    <p className="text-xs font-medium text-slate-500 mt-2">Customer upfront payments</p>
                </div>

                {/* 6. Pending Dues & TDS */}
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending Dues</span>
                        <AlertCircle className="w-5 h-5 text-amber-500" />
                    </div>
                    <div className="text-3xl font-black text-slate-900 tabular-nums">{formatINR(s.pendingDues)}</div>
                    <p className="text-xs font-medium text-slate-500 mt-2">
                        TDS Deducted: <strong className="text-slate-700">{formatINR(s.tds)}</strong>
                    </p>
                </div>
            </div>

            {/* ===================================================================== */}
            {/* SECTION 01: MONTHLY FINANCIALS & EXPENSE ANALYSIS                     */}
            {/* ===================================================================== */}
            <section className="space-y-6">
                <SectionTitle
                    number="01"
                    title="Monthly Financials & Expense Analysis"
                    subtitle="Profit vs expenses trend by month & category-wise spending"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Monthly Chart (7 cols) */}
                    <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    {chartMode === 'profit_expense' ? 'Monthly Profit vs Expenses' : 'Monthly Sales Value vs Units'}
                                </h3>
                                <p className="text-xs text-slate-400 font-medium">Chronological monthly breakdown</p>
                            </div>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
                                <button
                                    onClick={() => setChartMode('profit_expense')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                        chartMode === 'profit_expense' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                    }`}
                                >
                                    Profit vs Expense
                                </button>
                                <button
                                    onClick={() => setChartMode('revenue_units')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                        chartMode === 'revenue_units' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                                    }`}
                                >
                                    Sales &amp; Units
                                </button>
                            </div>
                        </div>

                        <div className="h-72 w-full">
                            {monthlyData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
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
                                                <Bar yAxisId="left" dataKey="profit" name="Net Profit" fill={THEME_COLOR} barSize={22} radius={[6, 6, 0, 0]} />
                                                <Line
                                                    yAxisId="left"
                                                    type="monotone"
                                                    dataKey="expenses"
                                                    name="Expenses"
                                                    stroke="#1e293b"
                                                    strokeWidth={2.5}
                                                    dot={{ r: 3.5, fill: '#1e293b' }}
                                                />
                                            </>
                                        ) : (
                                            <>
                                                <Bar yAxisId="left" dataKey="revenue" name="Sales Value" fill="#1e293b" barSize={22} radius={[6, 6, 0, 0]} />
                                                <Line
                                                    yAxisId="right"
                                                    type="monotone"
                                                    dataKey="units"
                                                    name="Units Sold"
                                                    stroke={THEME_COLOR}
                                                    strokeWidth={2.5}
                                                    dot={{ r: 3.5, fill: THEME_COLOR }}
                                                />
                                            </>
                                        )}
                                    </ComposedChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center text-sm font-bold text-slate-400">
                                    No financial records for this period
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
                                    <p className="text-xs text-slate-400 font-medium">{s.expenseCount || 0} entries recorded</p>
                                </div>
                                <span className="text-sm font-black text-slate-900 tabular-nums">{formatINR(s.totalExpenses)}</span>
                            </div>

                            <div className="space-y-3 max-h-[275px] overflow-y-auto pr-1">
                                {expenseCategories.length === 0 ? (
                                    <div className="py-12 text-center text-xs font-bold text-slate-400">No expenses in period</div>
                                ) : (
                                    expenseCategories.map((cat, idx) => {
                                        const pct = s.totalExpenses ? Math.round((cat.amount / s.totalExpenses) * 100) : 0;
                                        const widthPct = Math.round((cat.amount / maxExpenseCat) * 100);
                                        return (
                                            <div key={cat.name} className="space-y-1">
                                                <div className="flex items-center justify-between text-xs font-bold">
                                                    <span className="text-slate-800 truncate">{cat.name}</span>
                                                    <span className="text-slate-900 tabular-nums">
                                                        {formatINR(cat.amount)} <span className="text-slate-400 font-medium">({pct}%)</span>
                                                    </span>
                                                </div>
                                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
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
            <section className="space-y-6">
                <SectionTitle
                    number="02"
                    title="Financier, Brand & Model Profitability"
                    subtitle="Where units, loans & profits are coming from"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Financier Analysis (6 cols) */}
                    <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-extrabold text-slate-900">Financier &amp; Cash Breakdown</h3>
                            <span className="text-xs font-bold text-slate-400">{s.agreementsCount || 0} Deals</span>
                        </div>

                        <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
                            {financiers.length === 0 ? (
                                <div className="py-12 text-center text-xs font-bold text-slate-400">No agreements in period</div>
                            ) : (
                                financiers.map((fin, idx) => (
                                    <div key={fin.name} className="p-3.5 rounded-2xl bg-slate-50/90 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                                                idx === 0 ? `${t.primary} text-white` : 'bg-white border border-slate-200 text-slate-700'
                                            }`}>
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-extrabold text-slate-900 truncate">{fin.name}</p>
                                                <p className="text-xs text-slate-500 font-medium">
                                                    {fin.units} units · Loan: {formatINR(fin.loan)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className={`text-sm font-black tabular-nums ${t.text}`}>{formatINR(fin.profit)}</div>
                                            <div className="text-[10px] font-bold text-slate-400 uppercase">Profit</div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Brand & Model Profitability (6 cols) */}
                    <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-4">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-base font-extrabold text-slate-900">Brand &amp; Model Performance</h3>
                                <span className="text-xs font-bold text-slate-400">Units · Sales · Profit</span>
                            </div>

                            {/* EV vs Bajaj 2-Card Strip */}
                            <div className="grid grid-cols-2 gap-3 mb-5">
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
                                        <span>EV / Rajhans</span>
                                        <span>{s.evUnits || 0} units</span>
                                    </div>
                                    <div className="text-xl font-black text-slate-900 tabular-nums">{formatINR(s.evNetProfit)}</div>
                                    <div className="text-[11px] text-slate-400 font-medium mt-0.5">Sales: {formatINR(s.evRevenue)}</div>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
                                        <span>Bajaj</span>
                                        <span>{s.bajajUnits || 0} units</span>
                                    </div>
                                    <div className="text-xl font-black text-slate-900 tabular-nums">{formatINR(s.bajajNetProfit)}</div>
                                    <div className="text-[11px] text-slate-400 font-medium mt-0.5">Sales: {formatINR(s.bajajRevenue)}</div>
                                </div>
                            </div>

                            {/* Top Models */}
                            <div className="space-y-2.5 max-h-[175px] overflow-y-auto pr-1">
                                {models.map((m, idx) => {
                                    const widthPct = Math.round((m.value / maxModelUnits) * 100);
                                    return (
                                        <div key={m.name} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs font-bold">
                                                <span className="text-slate-800 truncate">{m.name} ({m.value})</span>
                                                <span className="text-slate-900 tabular-nums">
                                                    {formatINR(m.profit)} <span className="text-slate-400 font-medium">/ {formatINR(m.revenue)}</span>
                                                </span>
                                            </div>
                                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{
                                                        width: `${widthPct}%`,
                                                        backgroundColor: idx === 0 ? THEME_COLOR : '#334155',
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ===================================================================== */}
            {/* SECTION 03: CHALLAN, AGREEMENT PIPELINE, STOCK & TRANSACTIONS         */}
            {/* ===================================================================== */}
            <section className="space-y-6">
                <SectionTitle
                    number="03"
                    title="Challan, Agreement Pipeline & Stock"
                    subtitle="Document stages, DTO & variant split, live stock & recent agreements"
                    theme={t}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left 5 cols: Pipeline + DTO/Variant + Live Stock */}
                    <div className="lg:col-span-5 space-y-5">
                        {/* Pipeline & Challan Split */}
                        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                            <h3 className="text-base font-extrabold text-slate-900">Pipeline &amp; Challan Breakdown</h3>

                            <div className="grid grid-cols-3 gap-2.5">
                                {(analyticsData?.funnelData || []).map((f) => (
                                    <div key={f.name} className="p-3 rounded-2xl bg-slate-50 text-center">
                                        <div className="text-2xl font-black text-slate-900 tabular-nums">{f.value}</div>
                                        <div className="text-[11px] font-bold text-slate-500">{f.name}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                                {(analyticsData?.variantBreakdown || []).map((v) => (
                                    <span key={v.name} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                                        {v.name}: {v.count}
                                    </span>
                                ))}
                                {(analyticsData?.dtoBreakdown || []).map((d) => (
                                    <span key={d.name} className={`px-2.5 py-1 rounded-full ${t.light} ${t.text}`}>
                                        {d.name}: {d.count}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Live Stock */}
                        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Available Vehicle Stock</h3>
                                    <p className="text-xs text-slate-400 font-medium">
                                        {analyticsData?.totalAvailable || 0} available · {analyticsData?.totalSoldStock || 0} sold
                                    </p>
                                </div>
                                <Package className={`w-5 h-5 ${t.text}`} />
                            </div>

                            <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                                {(analyticsData?.availablePerModel || []).length === 0 ? (
                                    <div className="py-8 text-center text-xs font-bold text-slate-400">No stock available</div>
                                ) : (
                                    (analyticsData?.availablePerModel || []).map((item) => (
                                        <div key={item.name} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50">
                                            <span className="text-xs font-bold text-slate-800">{item.name}</span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-black text-slate-900 tabular-nums">
                                                {item.count} units
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right 7 cols: Tabbed Transactions / DSE & Brokers / Floor Activity */}
                    <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                            <h3 className="text-base font-extrabold text-slate-900">Agreements, Team &amp; Activity</h3>
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
                                {[
                                    { id: 'transactions', label: 'Agreements' },
                                    { id: 'team', label: 'DSE & Brokers' },
                                    { id: 'activity', label: 'Floor Activity' },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setBottomTab(tab.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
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
                                        <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            <th className="pb-3 pr-3">Customer</th>
                                            <th className="pb-3 pr-3">Model / Fin</th>
                                            <th className="pb-3 pr-3 text-right">Sales Value</th>
                                            <th className="pb-3 pr-3 text-right">Net Profit</th>
                                            <th className="pb-3 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(analyticsData?.recentSales || []).length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="py-12 text-center text-sm font-bold text-slate-400">
                                                    No agreements in selected period
                                                </td>
                                            </tr>
                                        ) : (
                                            (analyticsData?.recentSales || []).map((row, idx) => (
                                                <tr key={`${row.id}-${idx}`} className="hover:bg-slate-50/70">
                                                    <td className="py-3 pr-3">
                                                        <div className="text-sm font-bold text-slate-900">{row.customer}</div>
                                                        <div className="text-xs text-slate-400">#{row.id} · {row.date}</div>
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <div className="text-xs font-bold text-slate-800">{row.model}</div>
                                                        <div className="text-[11px] text-slate-400">{row.financier}</div>
                                                    </td>
                                                    <td className="py-3 pr-3 text-right text-xs font-bold text-slate-800 tabular-nums whitespace-nowrap">
                                                        {formatINR(row.rawAmount)}
                                                    </td>
                                                    <td className={`py-3 pr-3 text-right text-xs font-black tabular-nums whitespace-nowrap ${t.text}`}>
                                                        {formatINR(row.rawProfit)}
                                                    </td>
                                                    <td className="py-3 text-right whitespace-nowrap">
                                                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                                        <Users className="w-3.5 h-3.5" /> DSE Performance
                                    </h4>
                                    <div className="space-y-2.5">
                                        {(analyticsData?.dsePerformance || []).map((dse) => (
                                            <div key={dse.name} className="p-3 rounded-2xl bg-slate-50 flex items-center justify-between">
                                                <div>
                                                    <p className="text-xs font-extrabold text-slate-900">{dse.name}</p>
                                                    <p className="text-[11px] text-slate-500">{dse.closed} units · Sales {formatINR(dse.revenue)}</p>
                                                </div>
                                                <span className={`text-xs font-black tabular-nums ${t.text}`}>{formatINR(dse.profit)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                                        <Truck className="w-3.5 h-3.5" /> Top Brokers
                                    </h4>
                                    <div className="space-y-2.5">
                                        {(analyticsData?.brokerData || []).map((b) => (
                                            <div key={b.name} className="p-3 rounded-2xl bg-slate-50 flex items-center justify-between">
                                                <span className="text-xs font-extrabold text-slate-900">{b.name}</span>
                                                <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-black text-slate-800">
                                                    {b.count} deals
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {bottomTab === 'activity' && (
                            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1 flex-1">
                                {(analyticsData?.recentActivity || []).map((act, i) => (
                                    <div key={i} className="p-3 rounded-2xl bg-slate-50 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                                                act.type === 'success' ? 'bg-emerald-500' :
                                                act.type === 'warning' ? 'bg-amber-500' :
                                                act.type === 'expense' ? 'bg-rose-500' : 'bg-blue-500'
                                            }`} />
                                            <span className="text-xs font-bold text-slate-800 truncate">{act.text}</span>
                                        </div>
                                        <span className="text-[11px] font-semibold text-slate-400 shrink-0 flex items-center gap-1">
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
