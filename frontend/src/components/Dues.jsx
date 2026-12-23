import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Search, Download, User, AlertCircle, CheckCircle2, Clock,
    X, Wallet, Receipt, Smartphone, Trash2, RefreshCw, TrendingUp
} from 'lucide-react';
import * as XLSX from 'xlsx';

const API_URL = (import.meta.env.VITE_API_URL || '') + '/api';

const formatINR = (val) => `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;

const getThemeGradient = (t) => {
    if (t?.primary?.includes('emerald')) return 'from-emerald-500 to-teal-600';
    if (t?.primary?.includes('blue')) return 'from-blue-500 to-indigo-600';
    if (t?.primary?.includes('violet')) return 'from-violet-500 to-purple-600';
    if (t?.primary?.includes('rose')) return 'from-rose-500 to-pink-600';
    if (t?.primary?.includes('amber')) return 'from-amber-500 to-orange-500';
    return 'from-slate-700 to-slate-900';
};

const Dues = ({ theme: t }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [brandFilter, setBrandFilter] = useState('ALL'); // 'ALL' | 'EV' | 'BAJAJ'
    const [viewMode, setViewMode] = useState('list'); // 'list' | 'payment'
    const [selectedDue, setSelectedDue] = useState(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [duesData, setDuesData] = useState([]);
    const [paymentHistory, setPaymentHistory] = useState([]);
    const [showAllHistory, setShowAllHistory] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState('');
    const [pageError, setPageError] = useState('');
    const [successBanner, setSuccessBanner] = useState('');

    const THEME_GRADIENT = getThemeGradient(t);

    const loadDuesData = useCallback(async (allHistory = showAllHistory) => {
        try {
            setPageError('');
            const token = localStorage.getItem('token');
            const historyUrl = `${API_URL}/dues/history${allHistory ? '?limit=all' : ''}`;
            const [duesRes, historyRes] = await Promise.all([
                fetch(`${API_URL}/dues`, { headers: { Authorization: token } }),
                fetch(historyUrl, { headers: { Authorization: token } })
            ]);

            if (!duesRes.ok) {
                const err = await duesRes.json().catch(() => ({}));
                throw new Error(err.message || err.error || 'Failed to load pending dues');
            }
            if (!historyRes.ok) {
                const err = await historyRes.json().catch(() => ({}));
                throw new Error(err.message || err.error || 'Failed to load collection history');
            }

            const [duesJson, historyJson] = await Promise.all([duesRes.json(), historyRes.json()]);
            setDuesData(Array.isArray(duesJson) ? duesJson : []);
            setPaymentHistory(Array.isArray(historyJson) ? historyJson : []);
        } catch (err) {
            console.error('Failed to fetch dues:', err);
            setPageError(err.message || 'Unable to load dues data');
        }
    }, [showAllHistory]);

    useEffect(() => {
        let cancelled = false;
        const init = async () => {
            await loadDuesData(false);
            if (!cancelled) setLoading(false);
        };
        init();
        return () => {
            cancelled = true;
        };
    }, [loadDuesData]);

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadDuesData(showAllHistory);
        setRefreshing(false);
    };

    const handleToggleAllHistory = async () => {
        const nextVal = !showAllHistory;
        setShowAllHistory(nextVal);
        setRefreshing(true);
        await loadDuesData(nextVal);
        setRefreshing(false);
    };

    const handleOpenPayment = (due) => {
        setSelectedDue(due);
        setPaymentAmount('');
        setPaymentMethod('Cash');
        setPaymentDate(new Date().toISOString().split('T')[0]);
        setPaymentError('');
        setViewMode('payment');
    };

    const handleDeletePayment = async (id) => {
        if (!window.confirm('Are you sure you want to delete this payment? The balance will be reverted and linked ledger entry removed.')) return;
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/dues/history/${id}`, {
                method: 'DELETE',
                headers: { Authorization: token }
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                alert(data.message || data.error || 'Failed to delete collection');
                return;
            }
            setSuccessBanner('Payment deleted and customer due balance reverted.');
            setTimeout(() => setSuccessBanner(''), 3500);
            await loadDuesData(showAllHistory);
        } catch (err) {
            console.error('Delete failed:', err);
            alert('Network error deleting payment');
        }
    };

    const handleProcessPayment = async () => {
        setPaymentError('');
        const amt = Number(paymentAmount);
        if (!paymentAmount || isNaN(amt) || amt <= 0) {
            setPaymentError('Please enter a valid payment amount greater than ₹0.');
            return;
        }
        if (selectedDue && amt > selectedDue.balance + 0.01) {
            setPaymentError(`Amount cannot exceed current pending balance (${formatINR(selectedDue.balance)}).`);
            return;
        }

        setIsProcessing(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/dues/collect`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: token
                },
                body: JSON.stringify({
                    agreementId: selectedDue.mongodbId,
                    amount: amt,
                    method: paymentMethod,
                    date: paymentDate
                })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setPaymentError(data.message || data.error || 'Could not save payment. Please try again.');
                return;
            }

            await loadDuesData(showAllHistory);
            setViewMode('list');
            setSelectedDue(null);
            setSuccessBanner(`Recorded ${formatINR(amt)} payment (${paymentMethod}) successfully.`);
            setTimeout(() => setSuccessBanner(''), 3500);
        } catch (err) {
            console.error('Payment failed:', err);
            setPaymentError(err.message || 'Network error while saving payment');
        } finally {
            setIsProcessing(false);
        }
    };

    const filteredDues = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return duesData.filter((d) => {
            const matchesBrand =
                brandFilter === 'ALL' ||
                (brandFilter === 'EV' && d.agreementType === 'TYPE2') ||
                (brandFilter === 'BAJAJ' && d.agreementType !== 'TYPE2');
            if (!matchesBrand) return false;
            if (!q) return true;
            return (
                (d.customer && d.customer.toLowerCase().includes(q)) ||
                (d.phone && d.phone.toLowerCase().includes(q)) ||
                (d.model && d.model.toLowerCase().includes(q)) ||
                (String(d.id || '').toLowerCase().includes(q))
            );
        });
    }, [duesData, searchTerm, brandFilter]);

    const handleExportExcel = () => {
        const wb = XLSX.utils.book_new();
        const duesRows = filteredDues.map((d) => ({
            'Agreement ID': d.id,
            Customer: d.customer,
            Phone: d.phone,
            Model: d.model,
            Type: d.agreementType === 'TYPE2' ? 'EV (Rajhans)' : 'Bajaj',
            'Down Payment': d.downPayment || d.totalAmount,
            'Paid Till Date': d.paidAmount,
            'Balance Due': d.balance
        }));
        const histRows = paymentHistory.map((h) => ({
            Customer: h.customer,
            'Agreement ID': h.agreementNo || '-',
            Model: h.model || '-',
            Date: h.date,
            Method: h.method,
            Amount: h.amount
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(duesRows.length ? duesRows : [{ Status: 'No Pending Dues' }]), 'Pending Dues');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(histRows.length ? histRows : [{ Status: 'No Collections' }]), 'Collection History');
        XLSX.writeFile(wb, `Dues_Collections_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const totalReceivables = duesData.reduce((acc, curr) => acc + (curr.balance || 0), 0);
    const totalCollectedAll = paymentHistory.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const overdueCount = duesData.filter((d) => d.balance > 0).length;
    const totalBilledDown = duesData.reduce((acc, curr) => acc + (curr.downPayment || curr.paidAmount + curr.balance || 0), 0);
    const recoveryPct = totalBilledDown > 0 ? Math.min(100, Math.round(((totalBilledDown - totalReceivables) / totalBilledDown) * 100)) : 100;

    return (
        <div className="space-y-6 animate-in fade-in duration-300 pb-16 font-sans text-slate-800 max-w-6xl mx-auto">
            {/* --- HEADER --- */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                            <span className={`w-1.5 h-1.5 rounded-full ${t.primary} animate-pulse`} />
                            Live Receivables &amp; Ledger Sync
                        </span>
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        Dues &amp; Collections
                    </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input
                            type="text"
                            placeholder="Search name, phone, ID..."
                            className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-100 shadow-2xs w-56"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                        {[
                            { id: 'ALL', label: 'All' },
                            { id: 'EV', label: 'EV' },
                            { id: 'BAJAJ', label: 'Bajaj' }
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setBrandFilter(tab.id)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                    brandFilter === tab.id ? `${t.primary} text-white shadow-2xs` : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={handleRefresh}
                        title="Refresh"
                        className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-2xs cursor-pointer"
                    >
                        <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={handleExportExcel}
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer ${t.primary}`}
                    >
                        <Download size={14} /> Export
                    </button>
                </div>
            </div>

            {successBanner && (
                <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2"><CheckCircle2 size={16} /> {successBanner}</span>
                    <button onClick={() => setSuccessBanner('')} className="text-emerald-600 hover:text-emerald-900"><X size={14} /></button>
                </div>
            )}

            {pageError && (
                <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2"><AlertCircle size={16} /> {pageError}</span>
                    <button onClick={handleRefresh} className="underline">Retry</button>
                </div>
            )}

            {/* --- KPI CARDS (STANDARD 4-COL) --- */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className={`p-4 rounded-2xl bg-gradient-to-br ${THEME_GRADIENT} text-white shadow-sm`}>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">Total Receivables</span>
                        <Wallet className="w-4 h-4 text-white/80" />
                    </div>
                    <div className="text-2xl font-black tabular-nums">{formatINR(totalReceivables)}</div>
                    <p className="text-[11px] font-semibold text-white/85 mt-1">{overdueCount} pending accounts</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 text-white shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Collected Logged</span>
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="text-2xl font-black tabular-nums">{formatINR(totalCollectedAll)}</div>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">{paymentHistory.length} receipts recorded</p>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Down Payment Recovery</span>
                        <CheckCircle2 className={`w-4 h-4 ${t.text}`} />
                    </div>
                    <div className="text-2xl font-black text-slate-900 tabular-nums">{recoveryPct}%</div>
                    <p className="text-[11px] font-medium text-slate-500 mt-1">Across active debtors</p>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Debtors</span>
                        <User className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-black text-slate-900 tabular-nums">{overdueCount}</div>
                    <p className="text-[11px] font-medium text-slate-500 mt-1">Showing {filteredDues.length} matching</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* --- LEFT: PENDING DUES --- */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col min-h-[520px]">
                        <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Pending Dues</h3>
                                <p className="text-xs text-slate-400 font-medium">Customers with outstanding balance</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-600 tabular-nums">
                                {filteredDues.length} Due{filteredDues.length === 1 ? '' : 's'}
                            </span>
                        </div>

                        <div className="p-4 space-y-2.5 flex-1 overflow-y-auto">
                            {loading ? (
                                <div className="h-72 flex flex-col items-center justify-center gap-2.5">
                                    <div className={`h-9 w-9 rounded-xl ${t.primary} flex items-center justify-center shadow-sm`}>
                                        <RefreshCw className="w-4 h-4 text-white animate-spin" />
                                    </div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading Pending Dues...</p>
                                </div>
                            ) : filteredDues.length === 0 ? (
                                <div className="h-72 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-100 rounded-2xl">
                                    <CheckCircle2 size={32} className="mb-2 text-emerald-400 opacity-70" />
                                    <p className="text-sm font-bold text-slate-600">No Pending Dues Found</p>
                                    <p className="text-xs text-slate-400 mt-1">All matching accounts are settled.</p>
                                </div>
                            ) : (
                                filteredDues.map((due, idx) => {
                                    const targetTotal = due.downPayment || due.paidAmount + due.balance || 1;
                                    const progress = Math.min(100, Math.max(0, Math.round((due.paidAmount / targetTotal) * 100)));
                                    const isEV = due.agreementType === 'TYPE2';

                                    return (
                                        <div
                                            key={due.mongodbId || due.id}
                                            className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 p-4 rounded-2xl bg-white border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all"
                                        >
                                            <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                                                <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-xs font-black text-white shadow-2xs ${['bg-indigo-500', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500'][idx % 4]}`}>
                                                    {(due.customer || 'NA').substring(0, 2).toUpperCase()}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <p className="text-xs font-extrabold text-slate-900 truncate">{due.customer}</p>
                                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${isEV ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>
                                                            {isEV ? 'EV' : 'Bajaj'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 font-medium">
                                                        <span className="flex items-center gap-1"><Smartphone size={10} /> {due.phone || 'N/A'}</span>
                                                        <span>·</span>
                                                        <span className="truncate">{due.model} (#{due.id})</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="sm:col-span-3 flex flex-col justify-center">
                                                <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1 tabular-nums">
                                                    <span>Paid {formatINR(due.paidAmount)}</span>
                                                    <span className="text-slate-400">/ {formatINR(targetTotal)}</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className={`h-full rounded-full ${t.primary}`} style={{ width: `${progress}%` }} />
                                                </div>
                                            </div>

                                            <div className="sm:col-span-2 sm:text-right">
                                                <p className="text-sm font-black text-slate-900 tabular-nums">{formatINR(due.balance)}</p>
                                                <p className="text-[10px] font-bold text-rose-500">Balance Due</p>
                                            </div>

                                            <div className="sm:col-span-2 flex sm:justify-end">
                                                <button
                                                    onClick={() => handleOpenPayment(due)}
                                                    className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer ${t.primary}`}
                                                >
                                                    Collect
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* --- RIGHT: COLLECTION HISTORY --- */}
                <div>
                    <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col h-full min-h-[520px]">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Recent Collections</h3>
                                <p className="text-xs text-slate-400 font-medium">Synced with Ledger Book</p>
                            </div>
                            <div className={`p-2 rounded-xl ${t.light} ${t.text}`}>
                                <Receipt size={16} />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 max-h-[430px]">
                            {loading ? (
                                <div className="py-16 text-center text-xs font-bold text-slate-400">Loading history...</div>
                            ) : paymentHistory.length === 0 ? (
                                <div className="py-16 text-center text-xs font-bold text-slate-400">No payments recorded yet</div>
                            ) : (
                                paymentHistory.map((txn) => (
                                    <div key={txn.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between group hover:bg-white hover:shadow-2xs transition-all">
                                        <div className="min-w-0 pr-2">
                                            <p className="text-xs font-extrabold text-slate-800 truncate">{txn.customer}</p>
                                            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                                                {txn.date} · <span className="uppercase font-bold text-slate-500">{txn.method}</span>
                                                {txn.agreementNo && txn.agreementNo !== '-' ? ` · #${txn.agreementNo}` : ''}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-xs font-black text-emerald-600 font-mono">+{formatINR(txn.amount)}</span>
                                            <button
                                                onClick={() => handleDeletePayment(txn.id)}
                                                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                title="Delete Payment & Revert Balance"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <button
                            onClick={handleToggleAllHistory}
                            className="w-full mt-4 py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer"
                        >
                            {showAllHistory ? 'Show Latest 25' : 'View All Transactions'}
                        </button>
                    </div>
                </div>
            </div>

            {/* --- PAYMENT MODAL --- */}
            {viewMode === 'payment' && selectedDue && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="px-6 pt-6 pb-4 flex justify-between items-start border-b border-slate-100">
                            <div>
                                <h3 className="text-lg font-black text-slate-900">Record Due Payment</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Collecting from <span className="font-bold text-slate-800">{selectedDue.customer}</span>
                                </p>
                            </div>
                            <button onClick={() => setViewMode('list')} className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-900 cursor-pointer">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Current Balance</p>
                                    <p className="text-xl font-black text-rose-600 tabular-nums">{formatINR(selectedDue.balance)}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Agreement</p>
                                    <p className="text-xs font-bold text-slate-700">#{selectedDue.id} · {selectedDue.model}</p>
                                </div>
                            </div>

                            {paymentError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                                    <AlertCircle size={15} className="shrink-0" />
                                    <span>{paymentError}</span>
                                </div>
                            )}

                            <div className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Amount Received</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">₹</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max={selectedDue.balance}
                                            value={paymentAmount}
                                            onChange={(e) => {
                                                setPaymentError('');
                                                setPaymentAmount(e.target.value);
                                            }}
                                            className="w-full pl-9 pr-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-lg font-black text-slate-900 focus:outline-none focus:border-slate-400 transition-all"
                                            placeholder="0"
                                            autoFocus
                                        />
                                    </div>
                                    <div className="flex gap-2 mt-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPaymentError('');
                                                setPaymentAmount(String(selectedDue.balance));
                                            }}
                                            className="px-3 py-1 bg-slate-100 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                                        >
                                            Full Due ({formatINR(selectedDue.balance)})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPaymentError('');
                                                setPaymentAmount(String(Math.round(selectedDue.balance / 2)));
                                            }}
                                            className="px-3 py-1 bg-slate-100 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                                        >
                                            50%
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Payment Date</label>
                                    <input
                                        type="date"
                                        value={paymentDate}
                                        onChange={(e) => setPaymentDate(e.target.value)}
                                        className="w-full px-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-slate-400"
                                    />
                                </div>

                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Payment Mode</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {['Cash', 'UPI', 'Cheque', 'Bank Transfer'].map((method) => (
                                            <button
                                                type="button"
                                                key={method}
                                                onClick={() => setPaymentMethod(method)}
                                                className={`py-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                                                    paymentMethod === method
                                                        ? 'border-slate-900 bg-slate-900 text-white'
                                                        : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                                }`}
                                            >
                                                {method}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleProcessPayment}
                                disabled={isProcessing}
                                className={`w-full py-3.5 rounded-xl text-xs font-bold text-white shadow-md hover:opacity-95 transition-all uppercase tracking-widest cursor-pointer ${t.primary} disabled:opacity-60 disabled:cursor-not-allowed`}
                            >
                                {isProcessing ? 'Saving Payment...' : 'Confirm Payment'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dues;
