import React, { useState, useMemo } from 'react';
import {
    CheckCircle2, XCircle, Search, RefreshCw, Download, Phone,
    MapPin, Calendar, Clock, RotateCcw, ChevronRight, X,
    User, Briefcase, Car, Map, Hash, IndianRupee, Loader2, Archive
} from 'lucide-react';
import { utils, writeFile } from 'xlsx';
import { useEnquiries } from '../hooks/useEnquiries';

const getInitials = (name) => name ? name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : '?';

const formatShortDate = (dStr) => {
    if (!dStr) return 'N/A';
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const DetailRow = ({ icon: Icon, label, value }) => (
    <div className="flex flex-col gap-1 p-3">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            {Icon && <Icon className="h-3 w-3" />} {label}
        </span>
        <span className="text-sm font-medium text-slate-700 break-words">
            {value || <span className="text-slate-300 italic">N/A</span>}
        </span>
    </div>
);

const ClosedEnquiry = ({ theme }) => {
    const { data, loading, lastUpdated, refresh, updateEnquiryStatus } = useEnquiries('Closed');
    const [searchTerm, setSearchTerm] = useState('');
    const [outcomeFilter, setOutcomeFilter] = useState('All');
    const [salesmanFilter, setSalesmanFilter] = useState('All');
    const [selectedLead, setSelectedLead] = useState(null);
    const [isReopening, setIsReopening] = useState(false);

    const uniqueSalesmen = useMemo(
        () => ['All', ...new Set(data.map((d) => d.salesman || d.Salesman).filter(Boolean))],
        [data]
    );

    const counts = useMemo(() => {
        const converted = data.filter((d) => d.status === 'Converted').length;
        const closed = data.filter((d) => d.status === 'Closed').length;
        return { total: data.length, converted, closed };
    }, [data]);

    const filteredData = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        return data.filter((row) => {
            if (outcomeFilter !== 'All' && row.status !== outcomeFilter) return false;
            if (salesmanFilter !== 'All' && (row.salesman || row.Salesman) !== salesmanFilter) return false;
            if (!q) return true;
            return (
                (row.name || row.Name || '').toLowerCase().includes(q) ||
                String(row.phone || row.Phone || '').includes(q) ||
                (row.address || row.Village || '').toLowerCase().includes(q) ||
                (row.location || row.Location || '').toLowerCase().includes(q) ||
                (row.manufacturer || row.Model || '').toLowerCase().includes(q)
            );
        });
    }, [data, searchTerm, outcomeFilter, salesmanFilter]);

    const handleReopen = async (lead) => {
        if (!window.confirm(`Reopen enquiry for ${lead.name || lead.Name} back into Active Enquiries?`)) return;
        setIsReopening(true);
        const res = await updateEnquiryStatus(lead.id, 'Open', 'Reopened from Closed Archive');
        setIsReopening(false);
        if (res.success) {
            setSelectedLead(null);
        } else {
            alert(res.message);
        }
    };

    const handleExport = () => {
        const exportRows = filteredData.map((r) => ({
            ID: r.id,
            Name: r.name,
            Phone: r.phone,
            Status: r.status,
            OutcomeType: r.enquiryType,
            Manufacturer: r.manufacturer,
            ModelType: r.modelType,
            Salesman: r.salesman,
            Address: r.address,
            Location: r.location,
            Pincode: r.pincode,
            IncomeSource: r.incomeSource,
            FollowUpsCount: r.followupCount,
            LatestRemark: r.latestRemark,
            CreatedAt: formatShortDate(r.createdAt),
            UpdatedAt: formatShortDate(r.updatedAt),
        }));
        const worksheet = utils.json_to_sheet(exportRows);
        const workbook = utils.book_new();
        utils.book_append_sheet(workbook, worksheet, 'Closed Enquiries');
        writeFile(workbook, `Closed_Enquiries_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <div className="flex flex-col h-[calc(100vh-140px)] relative">
            {/* Header */}
            <div className="flex flex-col space-y-4 mb-5 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
                            Closed Enquiries
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">
                                Archive
                            </span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 font-medium flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full font-bold ${theme.light} ${theme.text}`}>
                                {counts.total} Archived
                            </span>
                            <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {counts.converted} Converted
                            </span>
                            <span className="px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                {counts.closed} Closed
                            </span>
                            {lastUpdated && (
                                <span className="text-slate-400">
                                    • Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            )}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={refresh}
                            className="p-2 text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-lg shadow-sm transition-all"
                            title="Refresh"
                        >
                            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                            onClick={handleExport}
                            disabled={filteredData.length === 0}
                            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white rounded-lg shadow-sm transition-all disabled:opacity-50 ${theme.primary}`}
                        >
                            <Download className="h-3.5 w-3.5" />
                            Export
                        </button>
                    </div>
                </div>

                {/* Filters Row */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
                        {[
                            { id: 'All', label: `All (${counts.total})` },
                            { id: 'Converted', label: `Converted (${counts.converted})` },
                            { id: 'Closed', label: `Closed (${counts.closed})` },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setOutcomeFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    outcomeFilter === tab.id
                                        ? `${theme.primary} text-white shadow-sm`
                                        : 'text-slate-500 hover:bg-slate-50'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search archived leads by name, phone, village..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:border-slate-400 transition-all shadow-sm"
                        />
                    </div>

                    <select
                        value={salesmanFilter}
                        onChange={(e) => setSalesmanFilter(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 outline-none focus:border-slate-400 cursor-pointer shadow-sm"
                    >
                        {uniqueSalesmen.map((s) => (
                            <option key={s} value={s}>
                                {s === 'All' ? 'All Salesmen' : s}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-hidden bg-white rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] border border-slate-200 relative">
                {loading && (
                    <div className="absolute inset-0 bg-white/80 z-20 flex items-center justify-center backdrop-blur-sm">
                        <Loader2 className={`h-8 w-8 ${theme.text} animate-spin`} />
                    </div>
                )}

                <div className="h-full overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Customer</th>
                                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Salesman</th>
                                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Interest</th>
                                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Final Remark</th>
                                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Outcome</th>
                                <th className="px-6 py-4 text-right"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredData.map((row) => {
                                const isSelected = selectedLead?.id === row.id;
                                const isConverted = row.status === 'Converted';
                                return (
                                    <tr
                                        key={row.id || row._id}
                                        onClick={() => setSelectedLead(row)}
                                        className={`group cursor-pointer transition-all duration-200 ${
                                            isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/80'
                                        }`}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3.5">
                                                <div
                                                    className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${
                                                        isSelected
                                                            ? `${theme.primary} text-white`
                                                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                                                    }`}
                                                >
                                                    {getInitials(row.name)}
                                                </div>
                                                <div>
                                                    <div className="text-sm font-bold text-slate-800">{row.name}</div>
                                                    <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1">
                                                        <Phone className="h-3 w-3" /> {row.phone}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4">
                                            <span className="text-sm font-bold text-slate-700">{row.salesman || 'Unassigned'}</span>
                                        </td>

                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-sm font-semibold text-slate-700">{row.manufacturer || 'Vehicle'}</span>
                                                <span className="text-xs text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded w-fit">
                                                    {row.modelType || 'Standard'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4 max-w-[240px]">
                                            <p className="text-xs text-slate-600 truncate">
                                                {row.latestRemark || <span className="italic text-slate-400">No remark recorded</span>}
                                            </p>
                                            <span className="text-[10px] text-slate-400 font-mono">
                                                Closed: {formatShortDate(row.updatedAt || row.lastFollowupAt || row.createdAt)}
                                            </span>
                                        </td>

                                        <td className="px-6 py-4">
                                            <span
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wide ${
                                                    isConverted
                                                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                                        : 'text-slate-600 bg-slate-100 border-slate-200'
                                                }`}
                                            >
                                                {isConverted ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                                {row.status}
                                            </span>
                                        </td>

                                        <td className="px-6 py-4 text-right">
                                            <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-600 inline-block transition-transform group-hover:translate-x-1" />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {filteredData.length === 0 && !loading && (
                        <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                            <div className="p-4 bg-slate-50 rounded-full mb-3">
                                <Archive className="h-8 w-8 opacity-40" />
                            </div>
                            <p className="text-sm font-medium text-slate-600">No closed or converted enquiries yet</p>
                            <p className="text-xs text-slate-400 mt-1">
                                Leads marked Converted or Closed from the field app or active Enquiries list appear here.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Detail Drawer */}
            {selectedLead && (
                <>
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[4px] z-40"
                        onClick={() => setSelectedLead(null)}
                    />
                    <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-white shadow-2xl z-50 flex flex-col border-l border-slate-200">
                        <div className="px-6 py-5 shrink-0 bg-gradient-to-r from-slate-50 to-white border-b border-slate-200 flex items-start justify-between">
                            <div className="flex items-center gap-4">
                                <div className={`h-12 w-12 rounded-full ${theme.primary} flex items-center justify-center text-lg font-bold text-white shadow`}>
                                    {getInitials(selectedLead.name)}
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">{selectedLead.name}</h2>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                            {selectedLead.phone}
                                        </span>
                                        <span
                                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                                selectedLead.status === 'Converted'
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                            }`}
                                        >
                                            {selectedLead.status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedLead(null)}
                                className="p-2 bg-white border border-slate-200 rounded-full text-slate-400 hover:text-slate-700"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
                            <section>
                                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <User className="h-4 w-4 text-slate-400" /> Customer Context
                                </h3>
                                <div className="grid grid-cols-2 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                    <div className="bg-white"><DetailRow icon={MapPin} label="Address" value={selectedLead.address} /></div>
                                    <div className="bg-white"><DetailRow icon={Map} label="Location" value={selectedLead.location} /></div>
                                    <div className="bg-white"><DetailRow icon={Hash} label="Pincode" value={selectedLead.pincode} /></div>
                                    <div className="bg-white"><DetailRow icon={IndianRupee} label="Income Source" value={selectedLead.incomeSource} /></div>
                                </div>
                            </section>

                            <section>
                                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <Car className="h-4 w-4 text-slate-400" /> Interest & Owner
                                </h3>
                                <div className="grid grid-cols-2 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                    <div className="bg-white"><DetailRow label="Manufacturer" value={selectedLead.manufacturer} /></div>
                                    <div className="bg-white"><DetailRow label="Model Type" value={selectedLead.modelType} /></div>
                                    <div className="bg-white"><DetailRow icon={Briefcase} label="Salesman" value={selectedLead.salesman} /></div>
                                    <div className="bg-white"><DetailRow icon={Calendar} label="Recorded On" value={formatShortDate(selectedLead.createdAt)} /></div>
                                </div>
                            </section>

                            <section>
                                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-slate-400" /> Follow-up Timeline
                                </h3>
                                <div className="relative border-l-2 border-slate-200 ml-2 space-y-5 pb-2">
                                    {Array.isArray(selectedLead.followups) && selectedLead.followups.length > 0 ? (
                                        selectedLead.followups.map((fu, idx) => (
                                            <div key={fu.id || idx} className="pl-5 relative">
                                                <div className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ${theme.primary}`} />
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="text-xs font-bold text-slate-700">
                                                        {fu.outcomeType} • {fu.staffName}
                                                    </span>
                                                    <span className="text-[10px] font-mono text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                                        {formatShortDate(fu.createdAt)}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-slate-600">{fu.remark}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="pl-5 text-sm text-slate-400 italic">No follow-up history recorded.</div>
                                    )}
                                </div>
                            </section>
                        </div>

                        <div className="p-5 bg-white border-t border-slate-200 flex gap-3">
                            <button
                                onClick={() => handleReopen(selectedLead)}
                                disabled={isReopening}
                                className="flex-1 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all flex items-center justify-center gap-2"
                            >
                                {isReopening ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                                Reopen Lead
                            </button>
                            <a
                                href={`tel:${selectedLead.phone}`}
                                className={`flex-1 py-3 text-sm font-semibold text-white rounded-xl shadow flex items-center justify-center gap-2 ${theme.primary}`}
                            >
                                <Phone className="h-4 w-4" /> Call Customer
                            </a>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default ClosedEnquiry;
