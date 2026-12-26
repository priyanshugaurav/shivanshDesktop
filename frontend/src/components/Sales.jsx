import { useState, useEffect, useMemo } from 'react';
import { 
  // Stats & Layout
  ArrowUpRight, ArrowDownRight, DollarSign, ShoppingBag, CreditCard, 
  Activity, MoreHorizontal, Search, Calendar, 
  Plus, ChevronDown, Check, FileText, Download,
  ArrowLeft, Save, User, Home, Hash, Truck, ChevronLeft, ChevronRight, CheckCircle2,
  
  // Modal & Form Icons
  X, Trash2, Eye, Clock, MapPin, AlertCircle, Lock, ArrowDown, ShieldCheck, Mail, Edit2, Zap, Tag, Layers, ClipboardCheck, Fingerprint,
  
  // New Icons
  Printer, Car, ScrollText, Landmark, UserCheck, Calculator, Share2, Package, RefreshCw, RotateCcw
} from 'lucide-react';
import * as XLSX from 'xlsx';

// --- CONFIGURATION —— uses env var in production, relative /api in dev (Vite proxy) ---
const API_URL = (import.meta.env.VITE_API_URL || '') + '/api';


// ==========================================
// 1. COMPONENT: ACTION MODAL
// ==========================================
const ActionModal = ({ customer, onClose, onNavigate, onRollbackSuccess, theme }) => {
  const [deleting, setDeleting] = useState(false);
  if (!customer) return null;

  const isChallanDone = customer.pipeline.challan;
  const isAgreementDone = customer.pipeline.agreement;
  const isAgreementLocked = !isChallanDone;
  const detectedBajaj = customer.vehicleType === 'BAJAJ' || (customer.challanMake || '').toUpperCase() === 'BAJAJ';

  const handleDeleteCustomer = async () => {
    if (!window.confirm(`Delete "${customer.name}" permanently?\n\nThis will also delete any Challan, restore Chassis Stock back to Available, delete any Agreement, and remove linked Dues collections & Ledger entries.`)) {
      return;
    }
    setDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/customers/${customer.originalId}`, {
        method: 'DELETE',
        headers: { Authorization: token }
      });
      if (res.ok) {
        onRollbackSuccess();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || err.error || 'Failed to delete customer');
      }
    } catch (err) {
      console.error('Delete customer error', err);
      alert('Network error deleting customer');
    } finally {
      setDeleting(false);
    }
  };

  const steps = [
      { id: 'created', label: 'Profile Created', date: new Date(customer.createdAt).toLocaleDateString() },
      { id: 'challan', label: 'Vehicle Challan', date: isChallanDone ? 'Completed' : '-' },
      { id: 'agreement', label: 'Rental Agreement', date: isAgreementDone ? 'Completed' : '-' },
  ];

  const exportCustomerData = async () => {
    try {
      const token = localStorage.getItem('token');
      let challan = null;
      let agreement = null;
      
      const cRes = await fetch(`${API_URL}/challan/${customer.originalId}`, { headers: { 'Authorization': token } });
      if (cRes.ok) challan = await cRes.json();
      
      const aRes = await fetch(`${API_URL}/agreement/${customer.originalId}`, { headers: { 'Authorization': token } });
      if (aRes.ok) agreement = await aRes.json();

      const ws = XLSX.utils.json_to_sheet([{
        "Customer ID": customer.id,
        "Name": customer.name,
        "Email": customer.email || 'N/A',
        "Phone": customer.phone || 'N/A',
        "Address": customer.address,
        "Pincode": customer.pincode || 'N/A',
        "Created At": new Date(customer.createdAt).toLocaleDateString(),
        "Challan Status": isChallanDone ? 'Completed' : 'Pending',
        "Agreement Status": isAgreementDone ? 'Completed' : 'Pending',
        " ": "", // spacer
        "Challan No": challan?.details?.challanNo || 'N/A',
        "Challan Date": challan?.details?.challanDate ? new Date(challan.details.challanDate).toLocaleDateString() : 'N/A',
        "Model": challan?.details?.model || 'N/A',
        "Make": challan?.details?.make || 'N/A',
        "Color": challan?.details?.color || 'N/A',
        "Variant": challan?.details?.variant || 'N/A',
        "Voltage": challan?.details?.voltage || 'N/A',
        "Chassis No": challan?.engine?.frameNo || 'N/A',
        "Engine No": challan?.engine?.engineNo || 'N/A',
        "Motor No": challan?.engine?.motorNo || 'N/A',
        "Battery No": challan?.registration?.batteryNo || 'N/A',
        "Battery Company": challan?.registration?.batteryCompany || 'N/A',
        "Charger No": challan?.registration?.chargerNo || 'N/A',
        "Charger Company": challan?.registration?.chargerCompany || 'N/A',
        "Key No": challan?.registration?.keyNo || 'N/A',
        "Aadhar": challan?.ids?.aadhar || 'N/A',
        "PAN": challan?.ids?.pan || 'N/A',
        "  ": "", // spacer
        "Agreement ID": agreement?.agreementId || 'N/A',
        "Ex-Showroom": agreement?.model?.exShowroom || 'N/A',
        "Insurance": agreement?.model?.insurance || 'N/A',
        "RTO": agreement?.model?.rto || 'N/A',
        "Total On Road": agreement?.model?.onRoadPrice || 'N/A',
        "Bank Name": agreement?.loan?.bankName || 'N/A',
        "Loan Amount": agreement?.loan?.amount || 'N/A',
        "Broker Name": agreement?.broker?.name || 'N/A',
        "Down Payment": agreement?.payment?.downPayment || 'N/A',
        "Paid Amount": agreement?.payment?.paidAmount || 'N/A',
        "Payment Type": agreement?.payment?.type || 'N/A',
        "Dues": agreement?.payment?.dues || 'N/A',
        "Net Dues": agreement?.payment?.netDues || 'N/A',
        "Final Net Profit": agreement?.dse?.finalNetProfit || 'N/A',
      }]);
      
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "CustomerData");
      XLSX.writeFile(wb, `${customer.name}_Data.xlsx`);
    } catch (err) {
      console.error("Export error", err);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in" onClick={onClose} />
      
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row animate-in zoom-in-95 duration-200 ring-1 ring-slate-900/5">
        {/* LEFT SIDEBAR */}
        <div className="w-full md:w-[320px] bg-slate-50 border-r border-slate-100 p-8 flex flex-col relative shrink-0">
            <div className="absolute inset-0 opacity-[0.02] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
            <div className="relative z-10 flex justify-between items-start mb-6">
                <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-500 shadow-sm">{customer.id}</span>
                <div className={`h-2 w-2 rounded-full ${isAgreementDone ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
            </div>
            <div className="relative z-10 flex flex-col items-center text-center mb-8">
                <div className="relative mb-4 group">
                    <div className="absolute inset-0 bg-gradient-to-tr from-slate-200 to-white rounded-2xl rotate-6 group-hover:rotate-12 transition-transform duration-500"></div>
                    <div className={`relative h-24 w-24 rounded-2xl bg-white flex items-center justify-center text-slate-400 shadow-lg border border-slate-100`}>
                        <User className="h-10 w-10 opacity-50" />
                    </div>
                </div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight">{customer.name}</h2>
                <div className="flex items-center gap-1.5 mt-1 text-slate-500">
                    <Mail className="h-3 w-3" />
                    <span className="text-xs font-medium">{customer.email || 'No Email'}</span>
                </div>
            </div>
            <div className="relative z-10 space-y-4 mt-auto bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600"><MapPin className="h-4 w-4" /></div>
                    <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Location</p>
                        <p className="text-xs font-semibold text-slate-700 leading-snug">{customer.address}</p>
                    </div>
                </div>
            </div>
        </div>

        {/* RIGHT CONTENT */}
        <div className="flex-1 flex flex-col bg-white min-h-[500px]">
            <div className="flex items-center justify-between px-8 py-6 border-b border-slate-50 bg-white sticky top-0 z-20">
                <div>
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">Workflow Pipeline</h3>
                    <p className="text-xs text-slate-500 mt-1">Complete the documentation steps in order.</p>
                </div>
                <button onClick={onClose} className="group p-2 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                    <X className="h-5 w-5 text-slate-400 group-hover:text-slate-600" />
                </button>
            </div>

            <div className="px-8 py-6 bg-slate-50/50 border-b border-slate-100">
                <div className="flex items-center justify-between relative max-w-lg mx-auto">
                    <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-slate-200 -z-10 rounded-full"></div>
                    <div className={`absolute left-0 top-1/2 h-0.5 ${theme.bg} -z-10 rounded-full transition-all duration-700 ease-in-out`} style={{ width: isAgreementDone ? '100%' : isChallanDone ? '50%' : '0%' }}></div>
                    {steps.map((step, i) => {
                        const isDone = customer.pipeline[step.id];
                        return (
                            <div key={step.id} className="flex flex-col items-center gap-2 group cursor-default">
                                <div className={`relative w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 z-10 ${isDone ? `${theme.primary} border-transparent text-white ` : 'bg-white border-slate-200 text-slate-300'}`}>
                                    {isDone ? <Check className="h-4 w-4" /> : <span className="text-[10px] font-bold">{i+1}</span>}
                                </div>
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${isDone ? 'text-slate-800' : 'text-slate-400'}`}>{step.label}</span>
                            </div>
                        )
                    })}
                </div>
            </div>

            <div className="flex-1 p-8 overflow-y-auto relative space-y-6">
                
                {/* BUTTON / SPLIT: CHALLAN */}
                {!isChallanDone ? (
                    <div className="w-full relative overflow-hidden rounded-2xl border-2 bg-white border-slate-100 shadow-xl shadow-slate-200/40 flex flex-col sm:flex-row transition-all duration-300">
                        <button
                            onClick={() => onNavigate('challan-bajaj')}
                            className="flex-1 p-5 border-b sm:border-b-0 sm:border-r border-slate-100 hover:bg-indigo-50/70 group flex flex-col items-start gap-3 transition-colors text-left cursor-pointer"
                        >
                            <div className="flex items-center justify-between w-full">
                                <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center transition-colors">
                                    <Truck className="h-5 w-5" />
                                </div>
                                <span className="text-[10px] font-extrabold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full uppercase">Bajaj</span>
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">Bajaj Challan</h4>
                                <p className="text-[11px] font-medium text-slate-500 leading-relaxed mt-0.5">Create Bajaj delivery challan using Bajaj catalog models.</p>
                            </div>
                        </button>

                        <button
                            onClick={() => onNavigate('challan-ev')}
                            className="flex-1 p-5 hover:bg-emerald-50/70 group flex flex-col items-start gap-3 transition-colors text-left cursor-pointer"
                        >
                            <div className="flex items-center justify-between w-full">
                                <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center transition-colors">
                                    <Zap className="h-5 w-5" />
                                </div>
                                <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">EV · Stock</span>
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">EV Challan (Rajhans)</h4>
                                <p className="text-[11px] font-medium text-slate-500 leading-relaxed mt-0.5">Auto-fill model, chassis, battery &amp; motor from EV stock.</p>
                            </div>
                        </button>
                    </div>
                ) : (
                    <button onClick={() => onNavigate('view-challan')} className="w-full group text-left relative overflow-hidden rounded-2xl border-2 transition-all duration-300 ease-out flex items-start gap-5 p-5 bg-white border-emerald-100 hover:border-emerald-300 shadow-sm cursor-pointer">
                        <div className="h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-colors shadow-sm bg-emerald-100 text-emerald-600">
                            <Eye className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between items-center mb-1 gap-2">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-slate-800">View Challan</h4>
                                    {customer.vehicleType && (
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${detectedBajaj ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                            {detectedBajaj ? 'Bajaj' : 'EV (Rajhans)'}
                                        </span>
                                    )}
                                </div>
                                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-100"><CheckCircle2 className="h-3 w-3" /> COMPLETED</span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-[90%]">Review challan, edit vehicle details, or roll back to pending challan.</p>
                        </div>
                    </button>
                )}

                {/* BUTTON: AGREEMENT (AUTO-SELECTED FROM CHALLAN TYPE) */}
                {!isAgreementLocked && !isAgreementDone ? (
                    <button
                        onClick={() => onNavigate(detectedBajaj ? 'agreement-bajaj' : 'agreement-ev')}
                        className="w-full group text-left relative overflow-hidden rounded-2xl border-2 bg-white border-slate-100 shadow-xl shadow-slate-200/40 hover:border-violet-400 hover:shadow-violet-100 hover:-translate-y-0.5 transition-all duration-300 flex items-start gap-5 p-5 cursor-pointer"
                    >
                        <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-colors shadow-sm ${detectedBajaj ? 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white' : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white'}`}>
                            {detectedBajaj ? <ScrollText className="h-6 w-6" /> : <Zap className="h-6 w-6" />}
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between items-center mb-1 gap-2">
                                <h4 className="text-sm font-bold text-slate-800">
                                    {detectedBajaj ? 'Create Bajaj Agreement' : 'Create EV Agreement (Rajhans)'}
                                </h4>
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${detectedBajaj ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                    Auto-matched · Start Now
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-[90%]">
                                {detectedBajaj
                                    ? 'Opens Bajaj Agreement automatically based on the Bajaj Challan.'
                                    : 'Opens EV Agreement with Chassis No., locked Model & Stock Ex-Showroom auto-filled.'}
                            </p>
                        </div>
                    </button>
                ) : (
                    <button 
                        onClick={() => !isAgreementLocked && onNavigate(isAgreementDone ? 'view-agreement' : 'agreement')} 
                        disabled={isAgreementLocked} 
                        className={`w-full group text-left relative overflow-hidden rounded-2xl border-2 transition-all duration-300 ease-out flex items-start gap-5 p-5 ${isAgreementLocked ? 'bg-slate-50/50 border-slate-100 opacity-60 cursor-not-allowed grayscale-[0.8]' : 'bg-white border-slate-100 shadow-xl shadow-slate-200/40 hover:border-violet-400 hover:shadow-violet-100 hover:-translate-y-1 cursor-pointer'}`}
                    >
                        <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-colors shadow-sm ${isAgreementLocked ? 'bg-slate-100 text-slate-300' : isAgreementDone ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-50 text-slate-400 group-hover:bg-violet-50 group-hover:text-violet-600'}`}>
                            {isAgreementLocked ? <Lock className="h-5 w-5" /> : isAgreementDone ? <Check className="h-6 w-6" /> : <ScrollText className="h-6 w-6" />}
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between items-center mb-1">
                                <h4 className={`text-sm font-bold ${isAgreementLocked ? 'text-slate-400' : 'text-slate-800'}`}>{isAgreementDone ? 'View Agreement' : 'Rental Agreement'}</h4>
                                {isAgreementLocked && <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded"><Lock className="h-3 w-3" /> LOCKED</span>}
                                {!isAgreementLocked && isAgreementDone && <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-100"><CheckCircle2 className="h-3 w-3" /> COMPLETED</span>}
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-[90%]">{isAgreementLocked ? 'Complete either Bajaj Challan or EV Challan first to unlock Agreement.' : 'Review financial contract, edit fields, or roll back agreement.'}</p>
                        </div>
                    </button>
                )}
            </div>
            
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                <button
                    onClick={handleDeleteCustomer}
                    disabled={deleting}
                    className="text-xs font-bold text-slate-500 hover:text-rose-600 flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                    <Trash2 className="h-3.5 w-3.5" /> {deleting ? 'Deleting...' : 'Delete Record'}
                </button>
                <div className="flex gap-3">
                    <button onClick={exportCustomerData} className={`px-4 py-2 text-white border border-transparent shadow-sm hover:shadow-md hover:-translate-y-0.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${theme.primary}`}><Download className="h-3.5 w-3.5" /> Export Excel</button>
                    <button onClick={onClose} className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors">Close</button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. COMPONENT: VIEW CHALLAN (COMPACT + ROLLBACK)
// ==========================================
const ViewChallan = ({ theme, customer, onBack, onEdit, onRollback }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rollingBack, setRollingBack] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/challan/${customer.originalId}`, { headers: { 'Authorization': token } });
            if (res.ok) {
                const json = await res.json();
                setData(json);
            }
        } catch (e) { console.error(e); } 
        finally { setLoading(false); }
    };
    fetchData();
  }, [customer]);

  const handleRollbackChallan = async () => {
    if (!data?._id) return;
    if (!window.confirm(`Rollback & delete Challan #${data.details?.challanNo || ''}?\n\nThis will:\n• Restore Chassis "${data.engine?.frameNo || 'N/A'}" back to Available Stock\n• Delete any linked Agreement & Dues collections/ledger entries\n• Reset customer back to Pending Challan`)) {
      return;
    }
    setRollingBack(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/challan/${data._id}`, {
        method: 'DELETE',
        headers: { Authorization: token }
      });
      if (res.ok) {
        onRollback();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || err.error || 'Failed to rollback challan');
      }
    } catch (err) {
      console.error('Challan rollback error:', err);
      alert('Network error rolling back challan');
    } finally {
      setRollingBack(false);
    }
  };

  if (loading) return <div className="h-full flex items-center justify-center text-slate-400 font-bold animate-pulse text-sm">Loading Challan...</div>;
  if (!data) return <div className="h-full flex items-center justify-center text-rose-500 font-bold text-sm">Error loading challan data.</div>;

  const isBajajChallan = (data.details?.make || '').toUpperCase() === 'BAJAJ';

  const GridItem = ({ label, value, icon: Icon }) => (
    <div className="flex flex-col border-r border-slate-100 last:border-0 px-4 py-3">
        <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            {Icon && <Icon className="h-3 w-3" />} {label}
        </span>
        <span className="text-sm font-bold text-slate-700 font-mono truncate select-all">
            {value || <span className="text-rose-400 text-[10px] italic">MISSING</span>}
        </span>
    </div>
  );

  return (
    <div className="animate-in fade-in duration-300 flex flex-col h-full bg-[#f8fafc]">
        {/* --- ACTION BAR --- */}
        <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-sm">
             <div className="flex items-center gap-3">
                 <button onClick={onBack} className="h-8 w-8 rounded-lg bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center transition-colors">
                     <ArrowLeft className="h-4 w-4" />
                 </button>
                 <div className="h-6 w-px bg-slate-200 mx-1"></div>
                 <h1 className="text-sm font-bold text-slate-700">Delivery Challan</h1>
                 <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${isBajajChallan ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                    {isBajajChallan ? 'Bajaj' : 'EV (Rajhans)'}
                 </span>
             </div>
             <div className="flex items-center gap-2">
                <button
                    onClick={handleRollbackChallan}
                    disabled={rollingBack}
                    className="px-3 py-2 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                   <RotateCcw className="h-3.5 w-3.5" /> {rollingBack ? 'Rolling back...' : 'Rollback Challan'}
                </button>
                <button onClick={() => window.print()} className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 hover:bg-slate-50 flex items-center gap-2">
                   <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button onClick={() => onEdit(data)} className={`px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-2 ${theme.primary}`}>
                   <Edit2 className="h-3.5 w-3.5" /> Edit Data
                </button>
             </div>
        </div>

        {/* --- SCROLLABLE CONTENT --- */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-stretch border-b border-slate-200">
                    <div className="p-6 flex-1 bg-gradient-to-br from-slate-50 to-white">
                        <div className="flex items-center gap-3 mb-2">
                             <div className={`p-2 rounded-lg ${theme.light || 'bg-blue-50'} ${theme.text || 'text-blue-600'}`}>
                                <Car className="h-5 w-5" />
                             </div>
                             <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">{data.details.model}</h2>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                             <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-bold">{data.details.make}</span>
                             <span>•</span>
                             <span>{data.details.color}</span>
                        </div>
                    </div>
                    <div className="flex md:w-[320px] divide-x divide-slate-100 border-t md:border-t-0 md:border-l border-slate-200">
                        <div className="flex-1 p-4 flex flex-col justify-center bg-slate-50/50">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Hash className="h-3 w-3" /> Challan No</span>
                            <span className="text-lg font-mono font-bold text-slate-800">{data.details.challanNo}</span>
                        </div>
                        <div className="flex-1 p-4 flex flex-col justify-center bg-slate-50/50">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1"><Calendar className="h-3 w-3" /> Date</span>
                            <span className="text-sm font-bold text-slate-800">{new Date(data.details.challanDate).toLocaleDateString()}</span>
                        </div>
                    </div>
                </div>

                <div className="bg-slate-50/50 px-6 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">Vehicle Specifications</h3>
                    <span className="text-[10px] font-bold text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded-full shadow-sm">{data.details.dto}</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                    <GridItem label="Engine No" value={data.engine.engineNo} />
                    <GridItem label="Frame / Chassis" value={data.engine.frameNo} />
                    <GridItem label="Variant" value={data.details.variant} />
                    <GridItem label="Voltage" value={data.details.voltage} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200 divide-y md:divide-y-0 md:divide-x divide-slate-100 bg-slate-50/30">
                    <GridItem label="Battery No" value={data.registration.batteryNo} />
                    <GridItem label="Battery Company" value={data.registration.batteryCompany} />
                    <GridItem label="Charger No" value={data.registration.chargerNo} />
                    <GridItem label="Charger Company" value={data.registration.chargerCompany} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                    <GridItem label="Key No" value={data.registration.keyNo} />
                    <GridItem label="Motor No" value={data.engine.motorNo} />
                    <GridItem label="Product No" value={data.registration.productNo} />
                    <GridItem label="Book No" value={data.registration.bookNo} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                    <div className="md:col-span-5 p-6 space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                             <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs border border-indigo-100">
                                {customer.name.charAt(0)}
                             </div>
                             <div>
                                <p className="text-xs font-bold text-slate-900">{customer.name}</p>
                                <p className="text-[10px] text-slate-500">{customer.id}</p>
                             </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                             <div className="p-2.5 rounded border border-slate-100 bg-slate-50">
                                 <span className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">Aadhar Number</span>
                                 <span className="block text-xs font-mono font-bold text-slate-700">{data.ids.aadhar || '-'}</span>
                             </div>
                             <div className="p-2.5 rounded border border-slate-100 bg-slate-50">
                                 <span className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">PAN Number</span>
                                 <span className="block text-xs font-mono font-bold text-slate-700">{data.ids.pan || '-'}</span>
                             </div>
                        </div>
                    </div>

                    <div className="md:col-span-7 p-6">
                          <div className="flex items-center justify-between mb-4">
                             <h4 className="text-xs font-extrabold text-slate-700 uppercase flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Inspection Checklist
                             </h4>
                             <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${data.checklist?.length >= 4 ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                                {data.checklist?.length || 0} items verified
                             </span>
                          </div>
                          
                          <div className="flex flex-wrap gap-2">
                            {data.checklist && data.checklist.length > 0 ? (
                                data.checklist.map(item => (
                                    <span key={item} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-100">
                                        <CheckCircle2 className="h-3 w-3" /> {item}
                                    </span>
                                ))
                            ) : (
                                <div className="w-full py-2 border-2 border-dashed border-slate-100 rounded-lg flex items-center justify-center gap-2 text-slate-400">
                                    <AlertCircle className="h-4 w-4" /> <span className="text-xs font-bold">No checklist items recorded</span>
                                </div>
                            )}
                          </div>
                    </div>
                </div>

                <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-[10px] font-medium text-slate-400">System generated challan. Valid for 30 days.</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-500">{data.details.dto} Region</span>
                      </div>
                </div>
            </div>
        </div>
    </div>
  );
};

// ==========================================
// 3. COMPONENT: VIEW AGREEMENT (READ-ONLY + ROLLBACK)
// ==========================================
const ViewAgreement = ({ theme, customer, onBack, onEdit, onRollback }) => {
    const [data, setData] = useState(null);
    const [challanInfo, setChallanInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [rollingBack, setRollingBack] = useState(false);
   
    useEffect(() => {
      const fetchData = async () => {
          try {
              const token = localStorage.getItem('token');
              const [agRes, chRes] = await Promise.all([
                  fetch(`${API_URL}/agreement/${customer.originalId}`, { headers: { 'Authorization': token } }),
                  fetch(`${API_URL}/challan/${customer.originalId}`, { headers: { 'Authorization': token } })
              ]);
              if (agRes.ok) {
                  setData(await agRes.json());
              }
              if (chRes.ok) {
                  setChallanInfo(await chRes.json());
              }
          } catch (e) { console.error(e); } 
          finally { setLoading(false); }
      };
      fetchData();
    }, [customer]);

    const handleRollbackAgreement = async () => {
      if (!data?._id) return;
      if (!window.confirm(`Rollback & delete Agreement #${data.agreementId || ''}?\n\nThis will delete this Agreement plus any linked Dues collections & Ledger entries, returning ${customer.name} to Pending Agreement.`)) {
        return;
      }
      setRollingBack(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/agreement/${data._id}`, {
          method: 'DELETE',
          headers: { Authorization: token }
        });
        if (res.ok) {
          onRollback();
        } else {
          const err = await res.json().catch(() => ({}));
          alert(err.message || err.error || 'Failed to rollback agreement');
        }
      } catch (err) {
        console.error('Agreement rollback error:', err);
        alert('Network error rolling back agreement');
      } finally {
        setRollingBack(false);
      }
    };
   
    if (loading) return <div className="h-full flex items-center justify-center text-slate-400 font-bold animate-pulse text-sm">Loading Agreement...</div>;
    if (!data) return <div className="h-full flex items-center justify-center text-rose-500 font-bold text-sm">Agreement not found.</div>;
   
    const isEV = data.agreementType === 'TYPE2';
    const dtoComputed = (parseFloat(data.dto?.registration || 0) + parseFloat(data.dto?.permit || 0) + parseFloat(data.dto?.onlinePayment || 0));
    const targetRegOrRto = parseFloat(isEV ? data.model?.registration : data.model?.rto) || 0;
    const isDtoMatch = Math.abs(dtoComputed - targetRegOrRto) < 0.01;

    // Reusable Read-only Field Component
    const Field = ({ label, value }) => (
        <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{label}</span>
            <span className="block text-sm font-bold text-slate-700 font-mono truncate">{value || '-'}</span>
        </div>
    );

    const Section = ({ title, icon: Icon, rightBadge, children }) => (
        <div className="mb-8">
            <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                    {Icon && <Icon className={`h-4 w-4 ${theme.text}`} />}
                    {title}
                </h3>
                {rightBadge}
            </div>
            {children}
        </div>
    );
   
    return (
      <div className="animate-in fade-in duration-300 flex flex-col h-full bg-[#f8fafc]">
          {/* HEADER */}
          <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-sm">
               <div className="flex items-center gap-3">
                   <button onClick={onBack} className="h-8 w-8 rounded-lg bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center transition-colors">
                       <ArrowLeft className="h-4 w-4" />
                   </button>
                   <div className="h-6 w-px bg-slate-200 mx-1"></div>
                   <h1 className="text-sm font-bold text-slate-700">View Agreement</h1>
                   <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${isEV ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                      {isEV ? 'EV (Rajhans)' : 'Bajaj'}
                   </span>
               </div>
               <div className="flex items-center gap-2">
                  <button
                      onClick={handleRollbackAgreement}
                      disabled={rollingBack}
                      className="px-3 py-2 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                      <RotateCcw className="h-3.5 w-3.5" /> {rollingBack ? 'Rolling back...' : 'Rollback Agreement'}
                  </button>
                  <button onClick={() => window.print()} className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 hover:bg-slate-50 flex items-center gap-2"><Printer className="h-3.5 w-3.5" /> Print</button>
                  <button onClick={() => onEdit(data)} className={`px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-2 ${theme.primary}`}>
                     <Edit2 className="h-3.5 w-3.5" /> Edit Agreement
                  </button>
               </div>
          </div>
   
          {/* CONTENT */}
          <div className="flex-1 overflow-y-auto p-4 md:p-10">
              <div className="max-w-5xl mx-auto bg-white p-8 rounded-2xl shadow-lg border border-slate-100">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                          <p className="text-xs font-bold text-slate-400 uppercase">Customer</p>
                          <p className="text-lg font-black text-slate-900">{customer.name}</p>
                      </div>
                      {challanInfo?.engine?.frameNo && (
                          <div className="px-4 py-2 rounded-xl bg-slate-900 text-white">
                              <span className="block text-[9px] font-bold text-slate-400 uppercase">Chassis No.</span>
                              <span className="font-mono text-sm font-black tracking-wide">{challanInfo.engine.frameNo}</span>
                          </div>
                      )}
                  </div>
   
                  <Section title="Agreement ID">
                     <div className="bg-slate-100 rounded-lg p-3 border border-slate-200 max-w-sm">
                        <span className="text-sm font-mono font-bold text-slate-600">{data.agreementId || 'N/A'}</span>
                     </div>
                  </Section>
   
                  <Section title="Model Details" icon={Car}>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <Field label="Model" value={data.model?.name} />
                          <Field label="Ex-Showroom" value={data.model?.exShowroom} />
                          <Field label="Insurance" value={data.model?.insurance} />
                          {isEV ? (
                              <>
                                  <Field label="Registration" value={data.model?.registration} />
                                  <div className="bg-slate-100 rounded-lg p-3 border border-slate-200">
                                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Cost Price</span>
                                      <span className="block text-sm font-bold text-slate-700 font-mono">{(parseFloat(data.model?.insurance||0) + parseFloat(data.model?.registration||0) + parseFloat(data.model?.exShowroom||0)).toFixed(2)}</span>
                                  </div>
                                  <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-100">
                                      <span className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">Selling Price</span>
                                      <span className="block text-sm font-bold text-indigo-700 font-mono">{data.model?.sellingPrice || data.model?.onRoadPrice}</span>
                                  </div>
                              </>
                          ) : (
                              <>
                                  <Field label="RTO" value={data.model?.rto} />
                                  <Field label="Permit / Charging Unit" value={data.model?.permit} />
                                  <Field label="Discount" value={data.model?.discount} />
                                  <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-100">
                                      <span className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">On Road Price</span>
                                      <span className="block text-sm font-bold text-indigo-700 font-mono">{data.model?.onRoadPrice}</span>
                                  </div>
                              </>
                          )}
                      </div>
                  </Section>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {!isEV && (
                        <Section title="Magadh Margin" icon={MapPin}>
                            <div className="grid grid-cols-1 gap-4">
                                <Field label="Magadh Margin" value={data.magadhMargin} />
                            </div>
                        </Section>
                    )}
                    <Section title="Loan Details" icon={Landmark}>
                        <div className="grid grid-cols-1 gap-4">
                            <Field label="Bank Name" value={data.loan?.bankName} />
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Loan Amount" value={data.loan?.amount} />
                                <Field label="Processing Fee" value={data.loan?.processingFee} />
                            </div>
                        </div>
                    </Section>

                    <Section
                        title="DTO Details (Records Only)"
                        icon={MapPin}
                        rightBadge={
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isDtoMatch ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                {isDtoMatch ? `Matches ${isEV ? 'Reg' : 'RTO'} ✓` : `${isEV ? 'Reg' : 'RTO'}: ${targetRegOrRto.toFixed(0)} vs DTO: ${dtoComputed.toFixed(0)}`}
                            </span>
                        }
                    >
                        <div className="grid grid-cols-1 gap-4">
                             <div className="grid grid-cols-2 gap-4">
                                <Field label="DTO Place" value={data.dto?.place} />
                                <Field label="DTO Registration" value={data.dto?.registration} />
                             </div>
                             <div className="grid grid-cols-2 gap-4">
                                <Field label="DTO Permit" value={data.dto?.permit} />
                                <Field label="DTO Online Payment" value={data.dto?.onlinePayment} />
                             </div>
                             <div className="grid grid-cols-2 gap-4">
                                <Field label="DTO Total" value={dtoComputed.toFixed(2)} />
                             </div>
                        </div>
                    </Section>
                  </div>

                  <Section title="Broker & DSE Details" icon={UserCheck}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                         <div className="space-y-4">
                            <Field label="Broker Name" value={data.broker?.name} />
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Broker Phone" value={data.broker?.phone} />
                                <Field label="Broker Amount" value={data.broker?.amount} />
                            </div>
                         </div>
                         <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                            <Field label="DSE Name" value={data.dse?.name} />
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Commission" value={data.dse?.commission} />
                                <Field label="Net Profit" value={data.dse?.netProfit} />
                            </div>
                         </div>
                      </div>
                  </Section>

                  <Section title="Payment Details" icon={Calculator}>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Field label="Discount" value={data.payment?.discount || '0'} />
                            <Field label="Customer Down Payment" value={data.payment?.downPayment} />
                            <Field label="Customer Paid Amount" value={data.payment?.paidAmount} />
                            <Field label="Payment Type" value={data.payment?.type} />
                            <Field label="Payment Date" value={data.payment?.date ? new Date(data.payment.date).toLocaleDateString() : '-'} />
                            <Field label="Dues" value={data.payment?.dues} />
                            <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-100">
                                <span className="block text-[10px] font-bold text-emerald-500 uppercase tracking-wider mb-1">Net Dues Remaining</span>
                                <span className="block text-sm font-bold text-emerald-800 font-mono">{data.payment?.netDues}</span>
                            </div>
                       </div>
                  </Section>

                  {/* Profit Section (Read Only from image context) */}
                  <Section title="Financial Summary" icon={DollarSign}>
                        <div className="bg-slate-900 text-white p-5 rounded-xl flex items-center justify-between">
                           <div>
                               <p className="text-xs font-medium text-slate-400">Final Net Profit</p>
                               <p className="text-2xl font-bold">{data.dse?.finalNetProfit || '0.00'}</p>
                           </div>
                           <div className="text-right">
                                <p className="text-xs font-medium text-slate-400">Other Remarks</p>
                                <p className="text-sm font-medium">{data.other?.remark || 'No remarks'}</p>
                           </div>
                        </div>
                  </Section>

              </div>
          </div>
      </div>
    );
};

// --- REUSABLE COMPONENTS (Defined outside to prevent re-mount focus issues) ---
const Input = ({ label, value, onChange, type="text", prefix, theme, readOnly=false }) => (
    <div>
        <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">{label}</label>
        <div className="relative">
            {prefix && <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">{prefix}</span>}
            <input 
                type={type} 
                value={value ?? ''} 
                onChange={e => !readOnly && onChange(e.target.value)} 
                readOnly={readOnly}
                className={`w-full ${prefix ? 'pl-7' : 'px-3'} py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:bg-white focus:border-transparent focus:ring-1 ${theme?.ring} outline-none transition-all ${readOnly ? 'cursor-not-allowed opacity-70' : ''}`} 
            />
        </div>
    </div>
);

// ==========================================
// 4. COMPONENT: RENTAL AGREEMENT FORM
// ==========================================
const AgreementForm = ({ theme, onBack, customer, onSuccess, onRollback, initialData }) => {
    const isEditing = Boolean(initialData && initialData._id);
    const [loading, setLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(true);
    const [rollingBack, setRollingBack] = useState(false);
    const [vehicleMeta, setVehicleMeta] = useState({
        chassisNo: customer?.chassisNo || '',
        motorNo: '',
        color: '',
        batteryNo: '',
        stockPurchaseRate: null
    });
    
    const [formData, setFormData] = useState(isEditing ? initialData : {
      agreementType: initialData?.agreementType || (customer?.vehicleType === 'BAJAJ' ? 'NORMAL' : 'TYPE2'),
      agreementId: '',
      model: { name: '', exShowroom: '0', insurance: '0', rto: '0', permit: '0', registration: '0', discount: '0', onRoadPrice: '0.00', landingPrice: '0.00', sellingPrice: '0.00' },
      loan: { bankName: '', amount: '', processingFee: '' },
      magadhMargin: '0.00',
      dto: { place: 'PATNA', registration: '', onlinePayment: '', permit: '', total: '0.00' },
      broker: { name: '', phone: '', village: '', amount: '' },
      payment: { downPayment: '', discount: '0', paidAmount: '', type: 'CASH', date: '', dues: '0.00', netDues: '0.00' },
      other: { amount: '', remark: '' },
      dse: { name: '', commission: '', dseCommission: '', netProfit: '0.00', tds: '0.00', finalNetProfit: '0.00' }
    });

    const [stocks, setStocks] = useState([]);
    const [dseList, setDseList] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            setDataLoading(true);
            const token = localStorage.getItem('token');
            if (!token) { setDataLoading(false); return; }

            try {
                const [invRes, empRes, challanRes] = await Promise.all([
                    fetch(`${API_URL}/inventory`, { headers: { 'Authorization': token } }),
                    fetch(`${API_URL}/employees`, { headers: { 'Authorization': token } }),
                    customer?.originalId
                        ? fetch(`${API_URL}/challan/${customer.originalId}`, { headers: { 'Authorization': token } })
                        : Promise.resolve(null)
                ]);

                if (invRes.ok) {
                    setStocks(await invRes.json());
                }

                if (empRes.ok) {
                    const empData = await empRes.json();
                    const dses = empData
                        .filter(e => e.professional?.role === 'DSE' && e.professional?.status === 'Active')
                        .map(e => `${e.personal.firstName} ${e.personal.lastName}`);
                    setDseList(dses);
                }

                if (challanRes && challanRes.ok) {
                    const challanData = await challanRes.json();
                    const challanMake = (challanData.details?.make || '').toUpperCase();
                    const challanModel = challanData.details?.model || '';
                    const frameNo = challanData.engine?.frameNo || '';
                    const detectedType = challanMake === 'BAJAJ' ? 'NORMAL' : 'TYPE2';

                    let unitData = null;
                    if (frameNo) {
                        const unitRes = await fetch(`${API_URL}/stocks/chassis/${encodeURIComponent(frameNo)}`, { headers: { 'Authorization': token } });
                        if (unitRes.ok) {
                            unitData = await unitRes.json();
                        }
                    }

                    const stockPrice = unitData ? (Number(unitData.purchaseRate) || Number(unitData.exShowroom) || 0) : null;
                    const resolvedModelName = unitData?.modelId?.name || challanModel || '';

                    setVehicleMeta({
                        chassisNo: frameNo,
                        motorNo: unitData?.motorNo || challanData.engine?.motorNo || '',
                        color: unitData?.color || challanData.details?.color || '',
                        batteryNo: unitData?.batteryNo || challanData.registration?.batteryNo || '',
                        stockPurchaseRate: stockPrice
                    });

                    // Auto-fill when creating a new Agreement
                    if (!isEditing) {
                        const dtoPlace = ['PATNA', 'MUZAFFARPUR', 'SARAN'].includes((challanData.details?.dto || '').toUpperCase())
                            ? challanData.details.dto.toUpperCase()
                            : 'PATNA';
                        const resolvedType = initialData?.agreementType || detectedType;
                        setFormData(prev => ({
                            ...prev,
                            agreementType: resolvedType,
                            dto: { ...prev.dto, place: dtoPlace },
                            model: {
                                ...prev.model,
                                name: resolvedModelName || prev.model.name,
                                exShowroom: resolvedType === 'TYPE2' && stockPrice !== null ? String(stockPrice) : prev.model.exShowroom
                            }
                        }));
                    } else if (initialData?.agreementType === 'TYPE2' && stockPrice !== null && (!initialData?.model?.exShowroom || Number(initialData.model.exShowroom) === 0)) {
                        setFormData(prev => ({
                            ...prev,
                            model: { ...prev.model, exShowroom: String(stockPrice), name: prev.model.name || resolvedModelName }
                        }));
                    }
                }
            } catch (error) {
                console.error("Error fetching data for agreement:", error);
            } finally {
                setDataLoading(false);
            }
        };

        fetchData();
    }, [customer, initialData, isEditing]);
   
    const handleDeepChange = (section, field, value) => {
      setFormData(prev => ({
        ...prev,
        [section]: { 
            ...prev[section], 
            [field]: typeof value === 'string' ? value.toUpperCase() : value 
        }
      }));
    };
    
    const handleChange = (field, value) => {
      setFormData(prev => ({ 
          ...prev, 
          [field]: typeof value === 'string' ? value.toUpperCase() : value 
      }));
    };

    // MASTER CALCULATION HOOK (DTO never participates in profit/cost/dues)
    useEffect(() => {
        const safe = (val) => parseFloat(val) || 0;
        
        const exShowroom = safe(formData.model.exShowroom);
        const insurance = safe(formData.model.insurance);
        const rto = safe(formData.model.rto);
        const permit = safe(formData.model.permit);
        const registration = safe(formData.model.registration);
        const discount = safe(formData.model.discount);
        const bankFee = safe(formData.loan.processingFee);
        const loanAmt = safe(formData.loan.amount);
        const brokerAmt = safe(formData.broker.amount);
        const otherAmt = safe(formData.other.amount);

        let onRoadPrice, netProfit, magadhMargin;

        // 1. Magadh Margin (Auto)
        const magadhMarginVal = formData.agreementType === 'TYPE2'
            ? (exShowroom + rto + insurance + permit + bankFee - loanAmt)
            : (exShowroom + rto + insurance + permit + bankFee - loanAmt - discount);
        magadhMargin = magadhMarginVal.toFixed(2);

        // 2. DTO Total (purely sum of DTO breakup fields — records only)
        const dtoTotalVal = safe(formData.dto.registration) + safe(formData.dto.onlinePayment) + safe(formData.dto.permit);
        const dtoTotal = dtoTotalVal.toFixed(2);
        
        // 3. Customer Down Payment & Paid Amount
        const downPayment = safe(formData.payment.downPayment);
        const paidAmt = safe(formData.payment.paidAmount);
        
        // 4. Dues (Down payment - Paid amount)
        const dues = (downPayment - paidAmt).toFixed(2);
        
        // 5. Deal Commission
        const dealCommission = safe(formData.dse.commission);

        // 6. On Road & Net Profit (DTO Total NEVER participates)
        if (formData.agreementType === 'TYPE2') {
            const costPrice = insurance + registration + exShowroom;
            const sellingPrice = safe(formData.model.sellingPrice);
            onRoadPrice = sellingPrice.toFixed(2);
            netProfit = (sellingPrice - costPrice - bankFee - brokerAmt - otherAmt).toFixed(2);
        } else {
            onRoadPrice = (exShowroom + insurance + rto + permit - discount).toFixed(2);
            netProfit = (downPayment - safe(magadhMargin) + dealCommission).toFixed(2);
        }
        
        // 7. TDS and Final Net Profit
        const tds = (dealCommission * 0.05).toFixed(2);
        const finalNetProfit = (safe(netProfit) - safe(tds)).toFixed(2);
        
        // Calculate Collections Made (Initial Dues - Initial Net Dues)
        const collectionsMade = isEditing ? (safe(initialData?.payment?.dues) - safe(initialData?.payment?.netDues)) : 0;
        const newNetDues = Math.max(0, safe(dues) - collectionsMade).toFixed(2);

        const needsUpdate = (
            formData.model.onRoadPrice !== onRoadPrice ||
            formData.magadhMargin !== magadhMargin ||
            formData.dto.total !== dtoTotal ||
            formData.payment.dues !== dues ||
            formData.payment.netDues !== newNetDues ||
            formData.dse.netProfit !== netProfit ||
            formData.dse.tds !== tds ||
            formData.dse.finalNetProfit !== finalNetProfit
        );

        if (needsUpdate) {
            setFormData(prev => ({
                ...prev,
                model: { ...prev.model, onRoadPrice },
                magadhMargin,
                dto: { ...prev.dto, total: dtoTotal },
                payment: { 
                    ...prev.payment, 
                    dues, 
                    netDues: newNetDues 
                },
                dse: { ...prev.dse, netProfit, tds, finalNetProfit }
            }));
        }
    }, [
        formData.model.exShowroom, formData.model.insurance, formData.model.rto, formData.model.permit, formData.model.registration, formData.model.discount,
        formData.dto.registration, formData.dto.onlinePayment, formData.dto.permit,
        formData.loan.processingFee, formData.loan.amount,
        formData.payment.downPayment, formData.payment.paidAmount,
        formData.dse.commission, formData.agreementType, formData.model.sellingPrice,
        formData.broker.amount, formData.other.amount, isEditing, initialData
    ]);

    const isEV = formData.agreementType === 'TYPE2';
    const bajajCatalogModels = useMemo(() => stocks.filter(s => s.brand === 'BAJAJ'), [stocks]);

    const regOrRtoValue = parseFloat(isEV ? formData.model.registration : formData.model.rto) || 0;
    const dtoTotalValue = parseFloat(formData.dto.total) || 0;
    const hasDtoBreakup = Boolean(
        String(formData.dto.registration || '').trim() ||
        String(formData.dto.permit || '').trim() ||
        String(formData.dto.onlinePayment || '').trim()
    );
    const dtoMatchesTarget = Math.abs(dtoTotalValue - regOrRtoValue) < 0.01;
   
    const handleSubmit = async () => {
      if (hasDtoBreakup && !dtoMatchesTarget) {
          alert(`DTO Total (₹${dtoTotalValue.toFixed(2)}) must match ${isEV ? 'Registration' : 'RTO'} (₹${regOrRtoValue.toFixed(2)}). Please adjust before saving.`);
          return;
      }

      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        let url = `${API_URL}/agreement`;
        let method = 'POST';
        let payload = { ...formData, customerId: customer.originalId };
   
        if (isEditing) {
            url = `${API_URL}/agreement/${initialData._id}`;
            method = 'PUT';
            payload = formData;
        }
   
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json', 'Authorization': token },
          body: JSON.stringify(payload)
        });
        
        if (res.ok) { onSuccess(); } 
        else { 
            const err = await res.json(); 
            const msg = err.message || err.error || 'Unknown server error';
            alert(`Failed: ${msg}`); 
        }
      } catch (error) { console.error(error); } 
      finally { setLoading(false); }
    };

    const handleRollback = async () => {
      if (!isEditing) return;
      if (!window.confirm(`Rollback & delete Agreement #${formData.agreementId || ''}?\n\nThis will delete linked Dues collections & Ledger entries and move ${customer?.name} back to Pending Agreement.`)) {
        return;
      }
      setRollingBack(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/agreement/${initialData._id}`, {
          method: 'DELETE',
          headers: { Authorization: token }
        });
        if (res.ok) {
          if (onRollback) onRollback();
          else onSuccess();
        } else {
          const err = await res.json().catch(() => ({}));
          alert(err.message || err.error || 'Failed to rollback agreement');
        }
      } catch (err) {
        console.error(err);
        alert('Network error rolling back agreement');
      } finally {
        setRollingBack(false);
      }
    };

    return (
      <div className="animate-in zoom-in-95 duration-300 flex flex-col pb-8 h-full">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
              <button onClick={onBack} className="group flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer">
                 <div className="p-1.5 rounded-lg bg-white border border-gray-200 group-hover:bg-gray-50 transition-colors"><ArrowLeft className="h-3.5 w-3.5" /></div>
                 <span>Cancel</span>
              </button>
              <div className="h-4 w-px bg-gray-300"></div>
              <span className="text-xs font-bold text-slate-700">{isEditing ? 'Editing' : 'Creating'} Agreement for: <span className="text-slate-900">{customer?.name}</span></span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${isEV ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                  {isEV ? 'EV (Rajhans)' : 'Bajaj'}
              </span>
          </div>
          <div className="flex items-center gap-2">
              {isEditing && (
                  <button
                      type="button"
                      onClick={handleRollback}
                      disabled={rollingBack}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                      <RotateCcw className="h-3.5 w-3.5" /> {rollingBack ? 'Rolling back...' : 'Rollback Agreement'}
                  </button>
              )}
              <button onClick={handleSubmit} disabled={loading || dataLoading} className={`px-6 py-2 rounded-lg text-xs font-bold text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer ${theme.primary} ${(loading || dataLoading) ? 'opacity-50' : ''}`}>
                 {loading ? 'Processing...' : <><Save className="h-3.5 w-3.5" /> {isEditing ? 'Update Agreement' : 'Save Agreement'}</>}
              </button>
          </div>
        </div>
   
        <div className="bg-white border border-gray-200 rounded-2xl shadow-lg overflow-hidden flex flex-col md:flex-row flex-1 min-h-0">
           <div className={`w-full md:w-1/5 ${theme.primary} relative p-6 flex flex-col justify-between overflow-hidden shrink-0`}>
              <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
              <div className="relative z-10 text-white">
                  <div className="flex items-center justify-between mb-6">
                     <div className="h-10 w-10 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center border border-white/30 shadow-lg"><ScrollText className="h-5 w-5" /></div>
                  </div>
                  <h1 className="text-xl font-bold tracking-tight mb-2">{isEV ? 'EV Agreement' : 'Bajaj Agreement'}</h1>
                  <p className="text-blue-50/90 text-xs font-medium leading-relaxed">
                      {isEV
                          ? 'Auto-matched from EV Challan. Chassis, locked model & Stock Ex-Showroom sync automatically.'
                          : 'Bajaj contract using Bajaj catalog models, Permit/Charging Unit & RTO tracking.'}
                  </p>
              </div>
           </div>
   
           <div className="flex-1 bg-slate-50/50 overflow-y-auto">
              <form className="p-6 md:p-8 space-y-8" onSubmit={e => e.preventDefault()}>
                  {dataLoading && (
                      <div className="px-4 py-3 rounded-xl bg-white border border-slate-200 flex items-center gap-3 text-xs font-bold text-slate-500">
                          <RefreshCw className="h-4 w-4 animate-spin text-slate-400" />
                          <span>Loading Challan, Stock pricing &amp; catalog models...</span>
                      </div>
                  )}

                  {/* TOP CHASSIS & VEHICLE STRIP (Always on top for EV, also shown for Bajaj if present) */}
                  {(isEV || vehicleMeta.chassisNo) && (
                      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                          <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center">
                                  <Fingerprint className="h-5 w-5 text-emerald-400" />
                              </div>
                              <div>
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Chassis No. (From Challan)</span>
                                  <span className="text-base font-mono font-black tracking-wide">{vehicleMeta.chassisNo || 'NOT SET IN CHALLAN'}</span>
                              </div>
                          </div>
                          <div className="flex flex-wrap gap-4 text-xs">
                              {vehicleMeta.motorNo && (
                                  <div>
                                      <span className="block text-[9px] font-bold uppercase text-slate-400">Motor No</span>
                                      <span className="font-mono font-bold text-slate-200">{vehicleMeta.motorNo}</span>
                                  </div>
                              )}
                              {vehicleMeta.color && (
                                  <div>
                                      <span className="block text-[9px] font-bold uppercase text-slate-400">Color</span>
                                      <span className="font-bold text-slate-200">{vehicleMeta.color}</span>
                                  </div>
                              )}
                              {isEV && vehicleMeta.stockPurchaseRate !== null && (
                                  <div>
                                      <span className="block text-[9px] font-bold uppercase text-emerald-400">Stock Ex-Showroom</span>
                                      <span className="font-mono font-black text-emerald-300">₹{vehicleMeta.stockPurchaseRate.toLocaleString('en-IN')}</span>
                                  </div>
                              )}
                          </div>
                      </div>
                  )}

                  <div>
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><Car className="h-4 w-4 text-slate-400" /> Agreement & Model Details</h3>
                      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-5">
                          <div className="md:col-span-3">
                              <Input label="Agreement ID" value={formData.agreementId} onChange={v => handleChange('agreementId', v)} prefix="#" theme={theme} />
                              {!isEditing && <p className="text-[10px] text-slate-400 mt-1 font-bold italic">* Leave blank for auto-generation (Starts from 1001)</p>}
                          </div>
                          <div className="md:col-span-3 h-px bg-slate-100 my-1"></div>

                          {/* MODEL: Locked Read-Only for EV; Bajaj Catalog Select Only for Bajaj */}
                          <div>
                              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 flex items-center justify-between">
                                  <span>Model</span>
                                  {isEV && <span className="text-[9px] text-emerald-600 flex items-center gap-1"><Lock className="h-2.5 w-2.5" /> Auto-Locked</span>}
                              </label>
                              {isEV ? (
                                  <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-black text-slate-800 flex items-center justify-between">
                                      <span>{formData.model.name || 'N/A'}</span>
                                      <Lock className="h-3.5 w-3.5 text-slate-400" />
                                  </div>
                              ) : (
                                  <div>
                                      <select
                                          value={formData.model.name}
                                          onChange={e => handleDeepChange('model', 'name', e.target.value)}
                                          className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring}`}
                                      >
                                          <option value="">Select Bajaj Model</option>
                                          {formData.model.name && !bajajCatalogModels.some(m => m.modelName.toUpperCase() === formData.model.name.toUpperCase()) && (
                                              <option value={formData.model.name}>{formData.model.name}</option>
                                          )}
                                          {bajajCatalogModels.map(s => (
                                              <option key={s._id} value={s.modelName}>{s.modelName}</option>
                                          ))}
                                      </select>
                                      {bajajCatalogModels.length === 0 && (
                                          <p className="text-[10px] text-amber-600 mt-1 font-bold">Add Bajaj models in Stock &amp; Pricing → Bajaj Models.</p>
                                      )}
                                  </div>
                              )}
                          </div>

                          <Input
                              label={isEV && vehicleMeta.stockPurchaseRate !== null ? 'Ex-Showroom (From Stock)' : 'Ex-Showroom'}
                              value={formData.model.exShowroom}
                              onChange={v => handleDeepChange('model', 'exShowroom', v)}
                              theme={theme}
                          />
                          <Input label="Insurance" value={formData.model.insurance} onChange={v => handleDeepChange('model', 'insurance', v)} theme={theme} />
                          
                          {isEV ? (
                               <>
                                   <Input label="Registration" value={formData.model.registration} onChange={v => handleDeepChange('model', 'registration', v)} theme={theme} />
                                   <div className="md:col-span-1">
                                       <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Cost Price (Auto)</label>
                                       <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900">{(parseFloat(formData.model.insurance||0) + parseFloat(formData.model.registration||0) + parseFloat(formData.model.exShowroom||0)).toFixed(2)}</div>
                                   </div>
                                   <Input label="Selling Price" value={formData.model.sellingPrice} onChange={v => handleDeepChange('model', 'sellingPrice', v)} theme={theme} />
                               </>
                          ) : (
                               <>
                                  <Input label="RTO" value={formData.model.rto} onChange={v => handleDeepChange('model', 'rto', v)} theme={theme} />
                                  <Input label="Permit / Charging Unit" value={formData.model.permit} onChange={v => handleDeepChange('model', 'permit', v)} theme={theme} />
                                  <Input label="Discount" value={formData.model.discount} onChange={v => handleDeepChange('model', 'discount', v)} theme={theme} />
                                  <div className="md:col-span-1">
                                      <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">On Road Price (Auto)</label>
                                      <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900">{formData.model.onRoadPrice}</div>
                                  </div>
                               </>
                          )}
                      </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><Landmark className="h-4 w-4 text-slate-400" /> Loan Details</h3>
                        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
                            <Input label="Bank Name" value={formData.loan.bankName} onChange={v => handleDeepChange('loan', 'bankName', v)} theme={theme} />
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Loan Amount" value={formData.loan.amount} onChange={v => handleDeepChange('loan', 'amount', v)} theme={theme} />
                                <Input label="Bank Processing Fee" value={formData.loan.processingFee} onChange={v => handleDeepChange('loan', 'processingFee', v)} theme={theme} />
                            </div>
                        </div>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h3 className="text-xs font-extrabold text-slate-800 uppercase flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-slate-400" /> DTO Details
                                <span className="text-[10px] font-bold text-slate-400 normal-case">(Records only · no profit effect)</span>
                            </h3>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                dtoMatchesTarget
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : hasDtoBreakup
                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}>
                                {dtoMatchesTarget
                                    ? `Matches ${isEV ? 'Registration' : 'RTO'} ✓`
                                    : `Mismatch: ${isEV ? 'Reg' : 'RTO'} ₹${regOrRtoValue.toFixed(0)} vs DTO ₹${dtoTotalValue.toFixed(0)}`}
                            </span>
                        </div>
                        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">DTO Place</label><select value={formData.dto.place} onChange={e => handleDeepChange('dto', 'place', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring}`}><option>PATNA</option><option>MUZAFFARPUR</option><option>SARAN</option></select></div>
                                <Input label="DTO Registration" value={formData.dto.registration} onChange={v => handleDeepChange('dto', 'registration', v)} theme={theme} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="DTO Permit" value={formData.dto.permit} onChange={v => handleDeepChange('dto', 'permit', v)} theme={theme} />
                                <Input label="DTO Online Payment" value={formData.dto.onlinePayment} onChange={v => handleDeepChange('dto', 'onlinePayment', v)} theme={theme} />
                            </div>
                            <div className="flex items-end justify-between gap-4">
                                <div className="flex-1 space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">DTO Total (Auto)</label>
                                    <div className={`px-3 py-2 border rounded-lg text-xs font-black h-9 flex items-center ${dtoMatchesTarget ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-gray-200 text-slate-900'}`}>
                                        {formData.dto.total}
                                    </div>
                                </div>
                                {!dtoMatchesTarget && dtoTotalValue > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleDeepChange('model', isEV ? 'registration' : 'rto', String(dtoTotalValue))}
                                        className="h-9 px-3 rounded-lg bg-slate-900 text-white text-[10px] font-bold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                                    >
                                        Match {isEV ? 'Reg' : 'RTO'} = ₹{dtoTotalValue}
                                    </button>
                                )}
                            </div>
                        </div>
                      </div>
                  </div>

                  {formData.agreementType !== 'TYPE2' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                          <div>
                            <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" /> Magadh Margin</h3>
                            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Magadh Margin (Auto)</label>
                                    <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900 h-9 flex items-center">
                                        {formData.magadhMargin}
                                    </div>
                                </div>
                            </div>
                          </div>
                      </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><UserCheck className="h-4 w-4 text-slate-400" /> Broker Details</h3>
                        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
                            <Input label="Broker Name" value={formData.broker.name} onChange={v => handleDeepChange('broker', 'name', v)} theme={theme} />
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Broker Phone" value={formData.broker.phone} onChange={v => handleDeepChange('broker', 'phone', v)} theme={theme} />
                                <Input label="Broker Village" value={formData.broker.village} onChange={v => handleDeepChange('broker', 'village', v)} theme={theme} />
                            </div>
                            <Input label="Broker Amount" value={formData.broker.amount} onChange={v => handleDeepChange('broker', 'amount', v)} theme={theme} />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><Tag className="h-4 w-4 text-slate-400" /> Other</h3>
                        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
                            <Input label="Other Amount" value={formData.other.amount} onChange={v => handleDeepChange('other', 'amount', v)} theme={theme} />
                            <Input label="Other Remark" value={formData.other.remark} onChange={v => handleDeepChange('other', 'remark', v)} theme={theme} />
                        </div>
                      </div>
                  </div>

                  <div>
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><Calculator className="h-4 w-4 text-slate-400" /> Payment</h3>
                      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-5">
                          <Input label="Discount" value={formData.payment.discount} onChange={v => handleDeepChange('payment', 'discount', v)} theme={theme} />
                          <Input label="Customer Down Payment" value={formData.payment.downPayment} onChange={v => handleDeepChange('payment', 'downPayment', v)} theme={theme} />
                          <Input label="Customer Paid Amount" value={formData.payment.paidAmount} onChange={v => handleDeepChange('payment', 'paidAmount', v)} theme={theme} />
                          <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Payment Type</label><select value={formData.payment.type} onChange={e => handleDeepChange('payment', 'type', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring}`}><option>CASH</option><option>ONLINE</option><option>CHEQUE</option></select></div>
                          <Input label="Payment Date" type="date" value={formData.payment.date} onChange={v => handleDeepChange('payment', 'date', v)} theme={theme} />
                          <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Dues (Auto)</label>
                              <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900 h-9 flex items-center">{formData.payment.dues}</div>
                          </div>
                          <Input label="Net Dues Remaining" value={formData.payment.netDues} readOnly={true} theme={theme} />
                      </div>
                  </div>

                  <div>
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-4 flex items-center gap-2"><User className="h-4 w-4 text-slate-400" /> DSE Details</h3>
                      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-5">
                          <div className="md:col-span-3">
                            <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">DSE</label>
                            <select value={formData.dse.name} onChange={e => handleDeepChange('dse', 'name', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring}`}>
                                <option value="">SELECT DSE</option>
                                <option value="SHOWROOM">SHOWROOM</option>
                                <option value="OTHER">OTHER</option>
                                {dseList.map((name, i) => (
                                    <option key={i} value={name}>{name}</option>
                                ))}
                            </select>
                          </div>
                          <Input label="Deal Commission" value={formData.dse.commission} onChange={v => handleDeepChange('dse', 'commission', v)} theme={theme} />
                          <Input label="DSE Payout (Commission)" value={formData.dse.dseCommission} onChange={v => handleDeepChange('dse', 'dseCommission', v)} theme={theme} />
                          <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Net Profit (Auto)</label>
                              <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900 h-9 flex items-center">{formData.dse.netProfit}</div>
                          </div>
                          <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">TDS 5% (Auto)</label>
                              <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900 h-9 flex items-center">{formData.dse.tds}</div>
                          </div>
                          <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Final Net Profit (Auto)</label>
                              <div className="px-3 py-2 bg-slate-100 border border-gray-200 rounded-lg text-xs font-black text-slate-900 h-9 flex items-center">{formData.dse.finalNetProfit}</div>
                          </div>
                      </div>
                  </div>
              </form>
           </div>
        </div>
      </div>
    );
  };


// ==========================================
// 5. SUB-COMPONENT: ADD RECORD FORM
// ==========================================
const AddRecord = ({ theme, onBack, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    personal: { title: 'Mr.', firstName: '', lastName: '', fatherName: '', mobile: '', email: '' },
    address: { village: '', district: '', postOffice: '', policeStation: '', pincode: '' }
  });

  const handleChange = (section, field, value) => {
    setFormData(prev => ({ ...prev, [section]: { ...prev[section], [field]: value } }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': token },
        body: JSON.stringify(formData)
      });
      if (res.ok) onSuccess(); 
      else {
          const err = await res.json();
          alert(`Error: ${err.message}`);
      }
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  };

  return (
    <div className="animate-in zoom-in-95 duration-300 flex flex-col pb-8 h-full">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <button onClick={onBack} className="group flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors">
          <div className="p-1.5 rounded-lg bg-white border border-gray-200 group-hover:bg-gray-50 transition-colors"><ArrowLeft className="h-3.5 w-3.5" /></div>
          <span>Cancel</span>
        </button>
        <button onClick={handleSubmit} disabled={loading} className={`px-6 py-2 rounded-lg text-xs font-bold text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2 ${theme.primary} ${loading ? 'opacity-50' : ''}`}>
            {loading ? 'Saving...' : <><Save className="h-3.5 w-3.5" /> Save Record</>}
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-lg overflow-hidden flex flex-col md:flex-row flex-1 min-h-0">
         <div className={`w-full md:w-1/4 ${theme.primary} relative p-8 flex flex-col justify-between overflow-hidden shrink-0`}>
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
            <div className="relative z-10 text-white">
                <div className="flex items-center justify-between mb-6"><div className="h-10 w-10 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center border border-white/30 shadow-lg"><User className="h-5 w-5" /></div></div>
                <h1 className="text-2xl font-bold tracking-tight mb-2">New Customer</h1>
                <p className="text-blue-50/90 text-xs font-medium leading-relaxed">Create a new profile to start the documentation pipeline.</p>
            </div>
            {/* Stepper Steps (Visual Only) */}
            <div className="relative z-10 space-y-4">
               <div className="flex items-center gap-3 opacity-100"><div className="w-6 h-6 rounded-full bg-white text-emerald-600 flex items-center justify-center font-bold text-[10px] shadow-sm">1</div><span className="text-white text-xs font-bold">Profile Details</span></div>
               <div className="flex items-center gap-3 opacity-60"><div className="w-6 h-6 rounded-full border border-white/40 flex items-center justify-center font-bold text-[10px] text-white">2</div><span className="text-white text-xs font-medium">Challan</span></div>
               <div className="flex items-center gap-3 opacity-60"><div className="w-6 h-6 rounded-full border border-white/40 flex items-center justify-center font-bold text-[10px] text-white">3</div><span className="text-white text-xs font-medium">Agreement</span></div>
            </div>
         </div>

         <div className="flex-1 bg-slate-50/50 overflow-y-auto">
            <form className="p-6 md:p-8 space-y-6" onSubmit={(e) => e.preventDefault()}>
                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm relative">
                   <div className="absolute top-5 right-5"><div className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 rounded border border-gray-200"><Hash className="h-3 w-3 text-slate-400" /><span className="text-[10px] font-mono font-bold text-slate-600">ID: AUTO</span></div></div>
                   <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><User className={`h-3 w-3 ${theme.text}`} /> Personal Identity</h3>
                   <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-12 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Title</label><select onChange={e => handleChange('personal', 'title', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} transition-all`}><option>Mr.</option><option>Ms.</option></select></div>
                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">First Name</label><input type="text" onChange={e => handleChange('personal', 'firstName', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-5"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Last Name</label><input type="text" onChange={e => handleChange('personal', 'lastName', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-6"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Father's Name</label><input type="text" onChange={e => handleChange('personal', 'fatherName', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-6"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Mobile</label><input type="text" onChange={e => handleChange('personal', 'mobile', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                   </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                   <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Home className={`h-3 w-3 ${theme.text}`} /> Residence Info</h3>
                   <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-12 md:col-span-6"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Village / Building</label><input type="text" onChange={e => handleChange('address', 'village', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-6"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">District</label><input type="text" onChange={e => handleChange('address', 'district', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Post Office</label><input type="text" onChange={e => handleChange('address', 'postOffice', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Police Station</label><input type="text" onChange={e => handleChange('address', 'policeStation', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Pincode</label><input type="text" onChange={e => handleChange('address', 'pincode', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all`} /></div>
                   </div>
                </div>
            </form>
         </div>
      </div>
    </div>
  );
};

// ==========================================
// 6. COMPONENT: CHALLAN FORM (Create & Edit)
// ==========================================
// ==========================================
// 6. COMPONENT: CHALLAN FORM (Create & Edit)
// ==========================================
// ==========================================
// 6. COMPONENT: CHALLAN FORM (Create & Edit)
// ==========================================
const ChallanForm = ({ theme, onBack, customer, onSuccess, onRollback, initialData }) => {
  const isEditing = Boolean(initialData && initialData._id);
  const initialIsBajaj = isEditing
    ? ((initialData.details?.make || '').toUpperCase() === 'BAJAJ')
    : (initialData?.initialMode === 'bajaj');

  const [loading, setLoading] = useState(false);
  const [stockLoading, setStockLoading] = useState(true);
  const [rollingBack, setRollingBack] = useState(false);
  const [stocks, setStocks] = useState([]);
  const [availableColors, setAvailableColors] = useState([]); 
  const [availableStocks, setAvailableStocks] = useState([]);
  const [isBajaj, setIsBajaj] = useState(initialIsBajaj);
  const [autoFillModel, setAutoFillModel] = useState(isEditing ? (initialData.details?.model || '') : '');
  const [selectedStockId, setSelectedStockId] = useState('');
  
  // Initialize State
  const [formData, setFormData] = useState(isEditing ? initialData : {
    details: { 
        challanNo: '', 
        challanDate: new Date().toISOString().split('T')[0], 
        model: '', 
        dto: 'PATNA', 
        make: initialIsBajaj ? 'BAJAJ' : 'RAJHANS', 
        color: '',
        variant: '',
        voltage: ''
    },
    registration: { productNo: '', bookNo: '', keyNo: '', batteryNo: '', batteryCompany: '', chargerNo: '', chargerCompany: '' },
    engine: { frameNo: '', engineNo: initialIsBajaj ? '' : 'NA', cylinderNo: initialIsBajaj ? '' : 'NA', motorNo: '' },
    ids: { aadhar: '', pan: '' },
    checklist: []
  });

  // Full Checklist
  const fullChecklistItems = [
     "Reverse Mirror", "Ignition Lock", "Steering Lock", "Remote (Central Lock)", 
     "Remote (Music System)", "Stepney Cover", "Wheels Cap", "Driver Money Box/Bag", 
     "Tools Kit", "Battery Clamp", "Looking Glass", "Mat", "Fire Extinguisher", 
     "Luggage Carrier", "Camera", "Fan", "Cabin Light", "Jack", "Form 22", "Wiper Motor"
  ];

  const bajajChecklistItems = [
      "TOOLS", "MIRRORS", "REAR", "TYRE MAKE FRONT"
  ];

  const checklistItems = isBajaj ? bajajChecklistItems : fullChecklistItems;

  const evCatalogModels = useMemo(() => stocks.filter(s => (s.brand || 'EV') !== 'BAJAJ'), [stocks]);
  const bajajCatalogModels = useMemo(() => stocks.filter(s => s.brand === 'BAJAJ'), [stocks]);

  const filteredChassisOptions = useMemo(() => {
    if (!autoFillModel) return [];
    return availableStocks.filter(
      (st) => (st.modelId?.name || '').toUpperCase() === autoFillModel.toUpperCase()
    );
  }, [availableStocks, autoFillModel]);

  const handleSwitchType = (targetBajaj) => {
      setIsBajaj(targetBajaj);
      setSelectedStockId('');
      setAutoFillModel('');
      if (targetBajaj) {
          const firstBajaj = bajajCatalogModels[0]?.modelName || '';
          setFormData(prev => ({
              ...prev,
              details: { ...prev.details, model: firstBajaj, make: 'BAJAJ' },
              checklist: []
          }));
          setAvailableColors([]);
      } else {
          const firstEv = evCatalogModels[0]?.modelName || '';
          const firstEvStock = evCatalogModels[0];
          setFormData(prev => ({
              ...prev,
              details: { ...prev.details, model: firstEv, make: 'RAJHANS', color: firstEvStock?.colors?.[0] || '' },
              engine: { ...prev.engine, engineNo: prev.engine.engineNo || 'NA', cylinderNo: prev.engine.cylinderNo || 'NA' },
              checklist: []
          }));
          setAvailableColors(firstEvStock?.colors || []);
      }
  };

  // Fetch stocks on mount
  useEffect(() => {
    const fetchStocks = async () => {
        setStockLoading(true);
        try {
            const token = localStorage.getItem('token');
            const [invRes, availRes] = await Promise.all([
                fetch(`${API_URL}/inventory`, { headers: { 'Authorization': token } }),
                fetch(`${API_URL}/available-stocks`, { headers: { 'Authorization': token } })
            ]);
            if (invRes.ok) {
                const data = await invRes.json();
                setStocks(data);
                if (isEditing && initialData.details?.model) {
                    const selectedStock = data.find(s => s.modelName === initialData.details.model);
                    if (selectedStock?.colors) {
                        setAvailableColors(selectedStock.colors);
                    }
                } else if (!isEditing && !initialIsBajaj) {
                    const firstEv = data.find(s => (s.brand || 'EV') !== 'BAJAJ');
                    if (firstEv) {
                        setAvailableColors(firstEv.colors || []);
                    }
                }
            }

            if (availRes.ok) {
                setAvailableStocks(await availRes.json());
            }
        } catch (e) { console.error("Failed to fetch stocks", e); }
        finally { setStockLoading(false); }
    };
    fetchStocks();
  }, [isEditing, initialData, initialIsBajaj]);

  const handleDeepChange = (section, field, value) => {
    setFormData(prev => ({
      ...prev,
      [section]: { 
          ...prev[section], 
          [field]: typeof value === 'string' ? value.toUpperCase() : value 
      }
    }));
  };

  const handleModelChange = (modelName, currentStocks = stocks) => {
      const selectedStock = currentStocks.find(s => s.modelName === modelName);
      const colors = selectedStock ? selectedStock.colors : [];
      setAvailableColors(colors);

      setFormData(prev => ({
          ...prev,
          details: { 
              ...prev.details, 
              model: modelName,
              color: colors.length > 0 ? colors[0] : prev.details.color 
          }
      }));
  };

  const handleAutoFillModelSelect = (modelName) => {
      setAutoFillModel(modelName);
      setSelectedStockId('');
      if (modelName) {
          handleModelChange(modelName);
      }
  };

  const handleSelectStock = (stockId) => {
      setSelectedStockId(stockId);
      const selected = availableStocks.find(s => s._id === stockId);
      if (!selected) return;
      
      const modelName = selected.modelId?.name || autoFillModel || '';
      const colors = stocks.find(s => s.modelName === modelName)?.colors || [];
      setAvailableColors(colors);
      const cleanVoltage = String(selected.voltage || '').replace(/v$/i, '').trim();

      setFormData(prev => ({
          ...prev,
          details: {
              ...prev.details,
              model: modelName,
              make: 'RAJHANS',
              color: selected.color || '',
              variant: selected.variant || 'Lead Acid',
              voltage: cleanVoltage || '',
          },
          registration: {
              ...prev.registration,
              batteryNo: selected.batteryNo || '',
              batteryCompany: selected.batteryCompany || '',
              chargerNo: selected.chargerNo || '',
              chargerCompany: selected.chargerCompany || '',
          },
          engine: {
              ...prev.engine,
              frameNo: selected.chassisNo || '',
              motorNo: selected.motorNo || '',
          }
      }));
  };

  const handleChecklist = (item) => {
    setFormData(prev => {
        const list = prev.checklist.includes(item) 
            ? prev.checklist.filter(i => i !== item)
            : [...prev.checklist, item];
        return { ...prev, checklist: list };
    });
  };

  const allChecklistSelected = checklistItems.length > 0 && checklistItems.every(item => formData.checklist.includes(item));
  const handleToggleAllChecklist = () => {
      setFormData(prev => ({
          ...prev,
          checklist: allChecklistSelected ? [] : [...checklistItems]
      }));
  };

  const handleFillNA = () => {
      setFormData(prev => ({
          ...prev,
          details: {
              ...prev.details,
              variant: prev.details.variant || 'NA',
              voltage: prev.details.voltage || 'NA',
              color: prev.details.color || 'NA',
          },
          registration: {
              productNo: prev.registration.productNo || '2026',
              bookNo: prev.registration.bookNo || 'NEW',
              keyNo: prev.registration.keyNo || 'NA',
              batteryNo: prev.registration.batteryNo || 'NA',
              batteryCompany: prev.registration.batteryCompany || 'NA',
              chargerNo: prev.registration.chargerNo || 'NA',
              chargerCompany: prev.registration.chargerCompany || 'NA',
          },
          engine: {
              frameNo: prev.engine.frameNo || 'NA',
              engineNo: prev.engine.engineNo || 'NA',
              cylinderNo: prev.engine.cylinderNo || 'NA',
              motorNo: prev.engine.motorNo || 'NA',
          }
      }));
  };

  const isFormValid = () => {
      const details = formData.details;
      if (!details.challanDate || !details.model || !details.dto || !details.make || !details.color) return false;
      
      const reg = formData.registration;
      if (!reg.productNo || !reg.bookNo || !reg.keyNo || !reg.batteryNo) return false;

      const eng = formData.engine;
      if (!eng.frameNo || !eng.engineNo || !eng.cylinderNo || !eng.motorNo) return false;
      
      return true;
  };

  const handleSubmit = async () => {
    if (!isFormValid()) {
        alert("Please fill in all required details (you can use 'Fill Blanks as NA' for fields not applicable).");
        return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      let url = `${API_URL}/challan`;
      let method = 'POST';
      let payload = {
        ...formData,
        customerId: customer.originalId,
        stockId: !isBajaj && selectedStockId ? selectedStockId : undefined
      }; 

      if (isEditing) {
          url = `${API_URL}/challan/${initialData._id}`;
          method = 'PUT';
          payload = {
            ...formData,
            stockId: !isBajaj && selectedStockId ? selectedStockId : (initialData?.deductedStockId || undefined)
          };
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': token },
        body: JSON.stringify(payload)
      });
      
      if (res.ok) { onSuccess(); } 
      else { const err = await res.json(); alert(`Failed: ${err.message}`); }
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  };

  const handleRollback = async () => {
    if (!isEditing) return;
    if (!window.confirm(`Rollback & delete Challan #${formData.details?.challanNo || ''}?\n\nThis restores Chassis "${formData.engine?.frameNo || 'N/A'}" back to Available Stock and deletes any linked Agreement & Dues collections.`)) {
      return;
    }
    setRollingBack(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/challan/${initialData._id}`, {
        method: 'DELETE',
        headers: { Authorization: token }
      });
      if (res.ok) {
        if (onRollback) onRollback();
        else onSuccess();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || err.error || 'Failed to rollback challan');
      }
    } catch (err) {
      console.error(err);
      alert('Network error rolling back challan');
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <div className="animate-in zoom-in-95 duration-300 flex flex-col pb-8 h-full">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
        <div className="flex items-center gap-3">
            <button onClick={onBack} className="group flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer">
            <div className="p-1.5 rounded-lg bg-white border border-gray-200 group-hover:bg-gray-50 transition-colors"><ArrowLeft className="h-3.5 w-3.5" /></div>
            <span>Cancel</span>
            </button>
            <div className="h-4 w-px bg-gray-300"></div>
            <span className="text-xs font-bold text-slate-700">{isEditing ? 'Editing' : 'Creating'} Challan for: <span className="text-slate-900">{customer?.name}</span></span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${isBajaj ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                {isBajaj ? 'Bajaj Challan' : 'EV Challan (Rajhans)'}
            </span>
        </div>
        <div className="flex items-center gap-2">
            {!isEditing && (
                <button
                    type="button"
                    onClick={() => handleSwitchType(!isBajaj)}
                    className="px-3 py-2 rounded-lg text-[11px] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                    Switch to {isBajaj ? 'EV Challan' : 'Bajaj Challan'}
                </button>
            )}
            <button
                type="button"
                onClick={handleFillNA}
                className="px-3 py-2 rounded-lg text-[11px] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                title="Fill empty optional/missing fields with NA"
            >
                Fill Blanks as NA
            </button>
            {isEditing && (
                <button
                    type="button"
                    onClick={handleRollback}
                    disabled={rollingBack}
                    className="px-3 py-2 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                    <RotateCcw className="h-3.5 w-3.5" /> {rollingBack ? 'Rolling back...' : 'Rollback'}
                </button>
            )}
            <button 
                onClick={handleSubmit} 
                disabled={loading}
                className={`px-6 py-2 rounded-lg text-xs font-bold text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer ${theme.primary} ${loading ? 'opacity-50' : ''}`}
            >
               {loading ? 'Processing...' : <><Save className="h-3.5 w-3.5" /> {isEditing ? 'Update' : 'Save'} Challan</>}
            </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-lg overflow-hidden flex flex-col md:flex-row flex-1 min-h-0">
         
         {/* Left Side: Illustration / Info */}
         <div className={`w-full md:w-1/4 ${theme.primary} relative p-8 flex flex-col justify-between overflow-hidden shrink-0`}>
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
            <div className="relative z-10 text-white">
                <div className="flex items-center justify-between mb-6">
                   <div className="h-10 w-10 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center border border-white/30 shadow-lg"><Truck className="h-5 w-5" /></div>
                </div>
                <h1 className="text-2xl font-bold tracking-tight mb-2">{isBajaj ? 'Bajaj Challan' : 'EV Challan'}</h1>
                <p className="text-blue-50/90 text-xs font-medium leading-relaxed">
                    {isBajaj
                        ? 'Enter Bajaj delivery challan details. Select model from your Bajaj catalog.'
                        : 'Select EV model & chassis from live stock to auto-fill all vehicle & battery fields.'}
                </p>
            </div>
         </div>

         {/* Right Side: Form */}
         <div className="flex-1 bg-slate-50/50 overflow-y-auto">
            <form className="p-6 md:p-8 space-y-6" onSubmit={e => e.preventDefault()}>
                
                {/* 0. SMART STOCK SELECTOR (EV ONLY — 2-STEP MODEL THEN CHASSIS NO) */}
                {!isBajaj && (
                <div className="bg-indigo-50/70 p-5 rounded-xl border border-indigo-200/70 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-white text-indigo-600 shadow-2xs">
                                <Package className="h-5 w-5" />
                            </div>
                            <div>
                                <span className="block text-xs font-black uppercase tracking-wider text-indigo-900">Auto-Fill From EV Stock</span>
                                <span className="block text-[11px] font-medium text-indigo-600">Step 1: Select Model · Step 2: Select Chassis No.</span>
                            </div>
                        </div>
                        {stockLoading && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[11px] font-bold text-indigo-600 border border-indigo-200">
                                <RefreshCw className="h-3 w-3 animate-spin" /> Loading stock...
                            </span>
                        )}
                    </div>

                    {stockLoading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
                            <div className="h-10 rounded-lg bg-white/80 border border-indigo-100" />
                            <div className="h-10 rounded-lg bg-white/80 border border-indigo-100" />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label className="text-[10px] font-bold text-indigo-700 uppercase mb-1 block">1. Select Model</label>
                                <select
                                    value={autoFillModel}
                                    onChange={(e) => handleAutoFillModelSelect(e.target.value)}
                                    className="w-full px-3 py-2.5 bg-white border border-indigo-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 uppercase shadow-2xs cursor-pointer"
                                >
                                    <option value="">-- SELECT MODEL --</option>
                                    {evCatalogModels.map(m => (
                                        <option key={m._id} value={m.modelName}>
                                            {m.modelName} ({m.availableCount ?? 0} Available)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-bold text-indigo-700 uppercase mb-1 block">2. Select Chassis No.</label>
                                <select
                                    value={selectedStockId}
                                    onChange={(e) => handleSelectStock(e.target.value)}
                                    disabled={!autoFillModel}
                                    className="w-full px-3 py-2.5 bg-white border border-indigo-200 rounded-lg text-xs font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 uppercase shadow-2xs cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                >
                                    <option value="">
                                        {!autoFillModel
                                            ? '-- SELECT MODEL FIRST --'
                                            : filteredChassisOptions.length === 0
                                                ? '-- NO AVAILABLE CHASSIS --'
                                                : `-- SELECT CHASSIS (${filteredChassisOptions.length}) --`}
                                    </option>
                                    {filteredChassisOptions.map(stock => (
                                        <option key={stock._id} value={stock._id}>
                                            {stock.chassisNo}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}
                </div>
                )}

                {/* 1. Basic Details */}
                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                   <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><FileText className={`h-3 w-3 ${theme.text}`} /> Basic Details</h3>
                   <div className="grid grid-cols-12 gap-4">
                      
                      {/* Auto-Generated Challan No */}
                      <div className="col-span-12 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Challan No</label>
                          <input 
                            type="text" 
                            value={isEditing ? formData.details.challanNo : "Auto-generated (1001+)"} 
                            readOnly
                            className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-500 focus:outline-none cursor-not-allowed uppercase" 
                          />
                      </div>

                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Challan Date</label><input type="date" value={formData.details.challanDate ? new Date(formData.details.challanDate).toISOString().split('T')[0] : ''} onChange={e => handleDeepChange('details', 'challanDate', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-600 focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      
                      {/* Dynamic Model Select */}
                      <div className="col-span-12 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Model</label>
                          {isBajaj ? (
                              <div>
                                  <select
                                      value={formData.details.model}
                                      onChange={e => handleDeepChange('details', 'model', e.target.value)}
                                      className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                                  >
                                      <option value="">Select Bajaj Model</option>
                                      {formData.details.model && !bajajCatalogModels.some(m => m.modelName.toUpperCase() === formData.details.model.toUpperCase()) && (
                                          <option value={formData.details.model}>{formData.details.model}</option>
                                      )}
                                      {bajajCatalogModels.map(s => (
                                          <option key={s._id} value={s.modelName}>{s.modelName}</option>
                                      ))}
                                  </select>
                                  {!stockLoading && bajajCatalogModels.length === 0 && (
                                      <p className="text-[10px] text-amber-600 mt-1 font-bold">Add Bajaj models in Stock → Bajaj Models.</p>
                                  )}
                              </div>
                          ) : (
                              <select 
                                value={formData.details.model} 
                                onChange={e => handleModelChange(e.target.value)} 
                                className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                              >
                                <option value="">Select EV Model</option>
                                {formData.details.model && !evCatalogModels.some(s => s.modelName.toUpperCase() === formData.details.model.toUpperCase()) && (
                                    <option value={formData.details.model}>{formData.details.model}</option>
                                )}
                                {evCatalogModels.map(s => <option key={s._id} value={s.modelName}>{s.modelName}</option>)}
                              </select>
                          )}
                      </div>

                      {/* DTO Select or Type */}
                      <div className="col-span-12 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">DTO</label>
                          <input 
                              list="dto-options"
                              value={formData.details.dto} 
                              onChange={e => handleDeepChange('details', 'dto', e.target.value)} 
                              className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                              placeholder="Select DTO"
                          />
                          <datalist id="dto-options">
                              <option value="PATNA" />
                              <option value="SARAN" />
                              <option value="SONEPUR" />
                          </datalist>
                      </div>

                      <div className="col-span-12 md:col-span-4"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Make / ONE</label><input type="text" value={formData.details.make} onChange={e => handleDeepChange('details', 'make', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      
                      {/* Dynamic Color Select */}
                      <div className="col-span-12 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Color</label>
                          {availableColors.length > 0 && !isBajaj ? (
                              <select 
                                  value={formData.details.color} 
                                  onChange={e => handleDeepChange('details', 'color', e.target.value)} 
                                  className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                              >
                                  <option value="">Select Color</option>
                                  {availableColors.map((c, i) => (
                                      <option key={i} value={c}>{c}</option>
                                  ))}
                              </select>
                          ) : (
                              <input 
                                  type="text" 
                                  value={formData.details.color} 
                                  onChange={e => handleDeepChange('details', 'color', e.target.value)} 
                                  className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} 
                                  placeholder="Type Color"
                              />
                          )}
                      </div>

                      {/* Variant and Numeric Voltage */}
                      <div className="col-span-6 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Variant (Battery Type)</label>
                          <select 
                              value={formData.details.variant || ''} 
                              onChange={e => handleDeepChange('details', 'variant', e.target.value)} 
                              className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                          >
                              <option value="">Select</option>
                              <option value="Lead Acid">Lead Acid</option>
                              <option value="Lithium Ion">Lithium Ion</option>
                              {isBajaj && <option value="NA">NA</option>}
                          </select>
                      </div>

                      <div className="col-span-6 md:col-span-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Voltage (Number)</label>
                          <div className="relative">
                              <input
                                  type="text"
                                  inputMode="decimal"
                                  value={String(formData.details.voltage || '').replace(/v$/i, '')}
                                  onChange={e => handleDeepChange('details', 'voltage', e.target.value)}
                                  placeholder="e.g. 48, 60, 72"
                                  className={`w-full pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-transparent focus:ring-1 ${theme.ring} uppercase`}
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400">V</span>
                          </div>
                      </div>

                   </div>
                </div>

                {/* 2. Registration Details */}
                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                   <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Hash className={`h-3 w-3 ${theme.text}`} /> Registration Details</h3>
                   <div className="grid grid-cols-12 gap-4">
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Product No</label><input type="text" value={formData.registration.productNo} onChange={e => handleDeepChange('registration', 'productNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Book No</label><input type="text" value={formData.registration.bookNo} onChange={e => handleDeepChange('registration', 'bookNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Key No</label><input type="text" value={formData.registration.keyNo} onChange={e => handleDeepChange('registration', 'keyNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Battery No</label><input type="text" value={formData.registration.batteryNo} onChange={e => handleDeepChange('registration', 'batteryNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Battery Company</label><input type="text" value={formData.registration.batteryCompany || ''} onChange={e => handleDeepChange('registration', 'batteryCompany', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Charger No</label><input type="text" value={formData.registration.chargerNo || ''} onChange={e => handleDeepChange('registration', 'chargerNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                      <div className="col-span-6 md:col-span-3"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Charger Company</label><input type="text" value={formData.registration.chargerCompany || ''} onChange={e => handleDeepChange('registration', 'chargerCompany', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                   </div>
                </div>

                {/* 3. Middle Section: Engine & ID side-by-side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Engine & Frame */}
                    <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm h-full">
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Activity className={`h-3 w-3 ${theme.text}`} /> Engine & Frame</h3>
                        <div className="space-y-4">
                            <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Frame No</label><input type="text" value={formData.engine.frameNo} onChange={e => handleDeepChange('engine', 'frameNo', e.target.value)} className={`w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:bg-white focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                            <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Engine No</label><input type="text" value={formData.engine.engineNo} onChange={e => handleDeepChange('engine', 'engineNo', e.target.value)} className={`w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:bg-white focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                            <div className="flex gap-4">
                                <div className="flex-1"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Cylinder No</label><input type="text" value={formData.engine.cylinderNo} onChange={e => handleDeepChange('engine', 'cylinderNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                                <div className="flex-1"><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Motor No</label><input type="text" value={formData.engine.motorNo} onChange={e => handleDeepChange('engine', 'motorNo', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                            </div>
                        </div>
                    </div>

                    {/* ID Proof */}
                    <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm h-full">
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><User className={`h-3 w-3 ${theme.text}`} /> ID Proof</h3>
                        <div className="space-y-4">
                            <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Aadhar Number</label><input type="text" value={formData.ids.aadhar} onChange={e => handleDeepChange('ids', 'aadhar', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                            <div><label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">PAN Number</label><input type="text" value={formData.ids.pan} onChange={e => handleDeepChange('ids', 'pan', e.target.value)} className={`w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:border-transparent focus:ring-1 ${theme.ring} outline-none transition-all uppercase`} /></div>
                        </div>
                    </div>
                </div>

                {/* 4. Modern Horizontal Checklist with Select All */}
                <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <CheckCircle2 className={`h-4 w-4 ${theme.text}`} /> Delivery Checklist
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-black">
                                {formData.checklist.filter(item => checklistItems.includes(item)).length} / {checklistItems.length}
                            </span>
                        </h3>
                        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer select-none transition-colors">
                            <input
                                type="checkbox"
                                checked={allChecklistSelected}
                                onChange={handleToggleAllChecklist}
                                className="sr-only"
                            />
                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${allChecklistSelected ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-transparent'}`}>
                                <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                            <span className="text-xs font-bold text-slate-700">{allChecklistSelected ? 'Clear All' : 'Select All'}</span>
                        </label>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {checklistItems.map((item) => (
                            <label 
                                key={item} 
                                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200 group
                                    ${formData.checklist.includes(item) 
                                        ? `bg-emerald-50 border-emerald-200 shadow-sm` 
                                        : 'bg-white border-slate-100 hover:border-slate-300 hover:shadow-sm'
                                    }
                                `}
                            >
                                <div className="relative flex items-center">
                                    <input 
                                        type="checkbox" 
                                        checked={formData.checklist.includes(item)}
                                        onChange={() => handleChecklist(item)}
                                        className="peer sr-only" 
                                    />
                                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all 
                                        ${formData.checklist.includes(item) 
                                            ? 'bg-emerald-500 border-emerald-500 text-white' 
                                            : 'bg-white border-slate-300 text-transparent group-hover:border-slate-400'
                                        }`}
                                    >
                                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                                    </div>
                                </div>
                                <span className={`text-xs font-bold leading-tight ${formData.checklist.includes(item) ? 'text-emerald-700' : 'text-slate-600'}`}>
                                    {item}
                                </span>
                            </label>
                        ))}
                    </div>
                </div>

            </form>
         </div>
      </div>
    </div>
  );
};

// ==========================================
// 7. SUB-COMPONENT: STATUS BADGE
// ==========================================
const StatusPipeline = ({ status, theme }) => {
   const isAllComplete = status.created && status.challan && status.agreement;
   
   if (isAllComplete) {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 shadow-sm transition-all animate-in zoom-in">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="text-[11px] font-bold tracking-tight">Verified</span>
        </div>
      );
   }

   const steps = [{ id: 'created', label: 'Created' }, { id: 'challan', label: 'Challan' }, { id: 'agreement', label: 'Agreement' }];
   
   return (
      <div className="flex items-center gap-1.5 p-1 bg-white rounded-full border border-gray-100 shadow-sm">
         {steps.map((step, i) => {
            const isDone = status[step.id];
            const isActive = !isDone && (i === 0 || status[steps[i-1].id]);

            return (
               <div key={step.id} className="flex items-center group relative cursor-help">
                  <div className={`
                    w-2.5 h-2.5 rounded-full transition-all duration-300
                    ${isDone 
                        ? 'bg-emerald-500' 
                        : isActive 
                            ? 'bg-white border-2 border-amber-400' 
                            : 'bg-gray-100'}
                  `}></div>
                  {i < steps.length - 1 && (
                      <div className={`w-3 h-0.5 mx-0.5 rounded-full ${status[steps[i+1].id] ? 'bg-emerald-500' : 'bg-gray-100'}`}></div>
                  )}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-max px-2 py-1 bg-slate-800 text-white text-[10px] font-medium rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-lg">
                      {step.label}: {isDone ? 'Done' : 'Pending'}
                  </div>
               </div>
            )
         })}
      </div>
   );
};

// ==========================================
// 8. MAIN COMPONENT: SALES
// ==========================================
const Sales = ({ theme }) => {
  const [view, setView] = useState('list');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null); 
  const [activeCustomerForAction, setActiveCustomerForAction] = useState(null);
  const [editingChallanData, setEditingChallanData] = useState(null);
  const [editingAgreementData, setEditingAgreementData] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL'); // 'ALL' | 'EV' | 'BAJAJ' | 'PENDING'
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const fetchCustomers = async () => {
    try {
      const token = localStorage.getItem('token'); 
      if (!token) { console.log('No token found'); setLoading(false); return; }

      const res = await fetch(`${API_URL}/customers`, {
        headers: { 'Authorization': token }
      });
      const data = await res.json();
      
      if(Array.isArray(data)) {
        const mappedData = data.map(c => ({
            originalId: c._id,
            id: c.generatedId,
            name: `${c.personal.firstName} ${c.personal.lastName}`,
            email: c.personal.email,
            phone: c.personal.mobile,
            address: `${c.address.village}, ${c.address.district}`,
            pincode: c.address.pincode,
            createdAt: c.createdAt,
            pipeline: c.pipeline,
            challanDate: c.challanDate,
            challanNo: c.challanNo,
            challanMake: c.challanMake,
            vehicleType: c.vehicleType,
            vehicleModel: c.vehicleModel,
            chassisNo: c.chassisNo,
            agreementType: c.agreementType,
            agreementId: c.agreementId
        }));
        setCustomers(mappedData);
      }
    } catch (err) {
      console.error("Failed to load customers", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    fetchCustomers();
    setView('list');
    setActiveCustomerForAction(null);
    setEditingChallanData(null);
    setEditingAgreementData(null);
  };

  const getGradients = () => {
    if (theme.primary.includes('emerald')) return ['from-emerald-500 to-teal-600', 'text-emerald-600 bg-emerald-50'];
    if (theme.primary.includes('blue')) return ['from-blue-500 to-indigo-600', 'text-blue-600 bg-blue-50'];
    if (theme.primary.includes('violet')) return ['from-violet-500 to-fuchsia-600', 'text-violet-600 bg-violet-50'];
    if (theme.primary.includes('amber')) return ['from-amber-400 to-orange-500', 'text-amber-600 bg-amber-50'];
    if (theme.primary.includes('rose')) return ['from-rose-500 to-pink-600', 'text-rose-600 bg-rose-50'];
    return ['from-slate-700 to-slate-900', 'text-slate-600 bg-slate-50'];
  };
  const [brightGradient, themeAccent] = getGradients();

  const stats = [
    { label: 'Total Customers', value: customers.length, change: '+2.5%', trend: 'up', icon: DollarSign, style: 'solid', bg: `bg-gradient-to-br ${brightGradient} text-white` },
    { label: 'Pending Challan', value: customers.filter(c => !c.pipeline.challan).length, change: '+12.5%', trend: 'up', icon: ShoppingBag, style: 'dark', bg: 'bg-slate-900 text-white' },
    { label: 'Pending Agreement', value: customers.filter(c => c.pipeline.challan && !c.pipeline.agreement).length, change: '-4.0%', trend: 'down', icon: Activity, style: 'light', bg: 'bg-white text-slate-800 border border-gray-200' },
    { label: 'Completed', value: customers.filter(c => c.pipeline.agreement).length, change: '+8.2%', trend: 'up', icon: CreditCard, style: 'light', bg: 'bg-white text-slate-800 border border-gray-200' },
  ];

  const handleWorkflowAction = (actionType, customer) => {
      setSelectedCustomer(null);
      setActiveCustomerForAction(customer);
      
      if (actionType === 'challan' || actionType === 'challan-ev') {
          setEditingChallanData({ initialMode: 'ev' });
          setView('add-challan');
      }
      if (actionType === 'challan-bajaj') {
          setEditingChallanData({ initialMode: 'bajaj' });
          setView('add-challan');
      }
      if (actionType === 'view-challan') {
          setView('view-challan');
      }
      if (actionType === 'agreement') {
          setEditingAgreementData({ agreementType: customer?.vehicleType === 'BAJAJ' ? 'NORMAL' : 'TYPE2' });
          setView('add-agreement');
      }
      if (actionType === 'agreement-bajaj') {
          setEditingAgreementData({ agreementType: 'NORMAL' });
          setView('add-agreement');
      }
      if (actionType === 'agreement-ev') {
          setEditingAgreementData({ agreementType: 'TYPE2' });
          setView('add-agreement');
      }
      if (actionType === 'view-agreement') {
          setView('view-agreement');
      }
  };

  const handleEditChallan = (data) => {
      setEditingChallanData(data);
      setView('add-challan');
  };

  const handleEditAgreement = (data) => {
      setEditingAgreementData(data);
      setView('add-agreement');
  };

  const handleExportAllData = async () => {
    if (customers.length === 0) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/customers/export`, { headers: { 'Authorization': token } });
      const aggregatedData = await res.json();

      const exportData = aggregatedData.map(item => {
        const c = item.customer;
        const challan = item.challan;
        const agreement = item.agreement;

        return {
          "Customer ID": c.generatedId,
          "Name": c.personal ? `${c.personal.firstName} ${c.personal.lastName}` : 'N/A',
          "Father Name": c.personal?.fatherName || 'N/A',
          "Email": c.personal?.email || 'N/A',
          "Phone": c.personal?.mobile || 'N/A',
          "Address": c.address ? `${c.address.village}, ${c.address.district}` : 'N/A',
          "Police Station": c.address?.policeStation || 'N/A',
          "Post Office": c.address?.postOffice || 'N/A',
          "Pincode": c.address?.pincode || 'N/A',
          "Created At": new Date(c.createdAt).toLocaleDateString(),
          " ": "", // spacer
          "Challan No": challan?.details?.challanNo || 'N/A',
          "Challan Date": challan?.details?.challanDate ? new Date(challan.details.challanDate).toLocaleDateString() : 'N/A',
          "Model": challan?.details?.model || 'N/A',
          "Make": challan?.details?.make || 'N/A',
          "Color": challan?.details?.color || 'N/A',
          "Variant": challan?.details?.variant || 'N/A',
          "Voltage": challan?.details?.voltage || 'N/A',
          "Chassis No": challan?.engine?.frameNo || 'N/A',
          "Engine No": challan?.engine?.engineNo || 'N/A',
          "Motor No": challan?.engine?.motorNo || 'N/A',
          "Battery No": challan?.registration?.batteryNo || 'N/A',
          "Battery Company": challan?.registration?.batteryCompany || 'N/A',
          "Charger No": challan?.registration?.chargerNo || 'N/A',
          "Charger Company": challan?.registration?.chargerCompany || 'N/A',
          "Key No": challan?.registration?.keyNo || 'N/A',
          "Aadhar": challan?.ids?.aadhar || 'N/A',
          "PAN": challan?.ids?.pan || 'N/A',
          "  ": "", // spacer
          "Agreement ID": agreement?.agreementId || 'N/A',
          "Ex-Showroom": agreement?.model?.exShowroom || 'N/A',
          "Insurance": agreement?.model?.insurance || 'N/A',
          "RTO": agreement?.model?.rto || 'N/A',
          "Total On Road": agreement?.model?.onRoadPrice || 'N/A',
          "Bank Name": agreement?.loan?.bankName || 'N/A',
          "Loan Amount": agreement?.loan?.amount || 'N/A',
          "Broker Name": agreement?.broker?.name || 'N/A',
          "Down Payment": agreement?.payment?.downPayment || 'N/A',
          "Paid Amount": agreement?.payment?.paidAmount || 'N/A',
          "Payment Type": agreement?.payment?.type || 'N/A',
          "Dues": agreement?.payment?.dues || 'N/A',
          "Net Dues": agreement?.payment?.netDues || 'N/A',
          "Final Net Profit": agreement?.dse?.finalNetProfit || 'N/A',
        };
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "All Customers");
      XLSX.writeFile(wb, "All_Customers_Data.xlsx");
    } catch (err) {
      console.error("Export all error", err);
    }
  };

  const filteredAndSortedCustomers = useMemo(() => {
    let result = [...customers];

    if (brandFilter === 'EV') {
      result = result.filter(c => c.vehicleType === 'EV');
    } else if (brandFilter === 'BAJAJ') {
      result = result.filter(c => c.vehicleType === 'BAJAJ');
    } else if (brandFilter === 'PENDING') {
      result = result.filter(c => !c.pipeline.challan || !c.pipeline.agreement);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(c => 
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.id && c.id.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q)) ||
        (c.vehicleModel && c.vehicleModel.toLowerCase().includes(q)) ||
        (c.chassisNo && c.chassisNo.toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => {
      const hasChallanA = Boolean(a.challanDate);
      const hasChallanB = Boolean(b.challanDate);
      if (hasChallanA !== hasChallanB) return hasChallanA ? 1 : -1;

      const timeA = hasChallanA ? new Date(a.challanDate).getTime() : 0;
      const timeB = hasChallanB ? new Date(b.challanDate).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;

      const createA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const createB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return createB - createA;
    });

    return result;
  }, [customers, searchTerm, brandFilter]);

  const totalItems = filteredAndSortedCustomers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const paginatedCustomers = filteredAndSortedCustomers.slice(startIndex, endIndex);

  if (view === 'add') return <AddRecord theme={theme} onBack={() => setView('list')} onSuccess={handleRefresh} />;
  
  if (view === 'view-challan') {
      return <ViewChallan theme={theme} customer={activeCustomerForAction} onBack={() => { setView('list'); setActiveCustomerForAction(null); }} onEdit={handleEditChallan} onRollback={handleRefresh} />;
  }

  if (view === 'add-challan') {
      return <ChallanForm theme={theme} customer={activeCustomerForAction} onBack={() => { setView('list'); setActiveCustomerForAction(null); }} onSuccess={handleRefresh} onRollback={handleRefresh} initialData={editingChallanData} />;
  }

  if (view === 'view-agreement') {
      return <ViewAgreement theme={theme} customer={activeCustomerForAction} onBack={() => { setView('list'); setActiveCustomerForAction(null); }} onEdit={handleEditAgreement} onRollback={handleRefresh} />;
  }

  if (view === 'add-agreement') {
      return <AgreementForm theme={theme} customer={activeCustomerForAction} onBack={() => { setView('list'); setActiveCustomerForAction(null); }} onSuccess={handleRefresh} onRollback={handleRefresh} initialData={editingAgreementData} />;
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-500 pb-20 relative">
      {selectedCustomer && <ActionModal customer={selectedCustomer} theme={theme} onClose={() => setSelectedCustomer(null)} onNavigate={(action) => handleWorkflowAction(action, selectedCustomer)} onRollbackSuccess={() => { setSelectedCustomer(null); handleRefresh(); }} />}
      
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-slate-900 tracking-tight">Customer Management</h1><p className="text-sm text-slate-500 mt-1">Manage profiles and document pipelines.</p></div>
        <div className="flex gap-2">
           <button onClick={handleRefresh} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 text-xs font-bold text-slate-600 rounded-lg hover:bg-gray-50 transition-colors shadow-sm cursor-pointer"><RefreshCw className="h-3.5 w-3.5 text-gray-400" /><span>Refresh</span></button>
           <button onClick={handleExportAllData} className={`flex items-center gap-2 px-3 py-2 text-xs font-bold text-white rounded-lg shadow-md shadow-gray-200 hover:-translate-y-0.5 transition-all cursor-pointer ${theme.primary}`}><Download className="h-3.5 w-3.5" /><span>Export</span></button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <div key={i} className={`relative p-5 rounded-xl shadow-sm overflow-hidden group hover:shadow-lg transition-all duration-300 ${stat.bg} ${stat.border || ''}`}>
              {stat.style === 'solid' && (<><div className="absolute top-0 right-0 w-24 h-24 bg-white opacity-10 rounded-full blur-2xl -mr-8 -mt-8"></div><div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div></>)}
              <div className="relative z-10"><div className="flex justify-between items-start mb-4"><div className={`p-2.5 rounded-lg shadow-sm backdrop-blur-sm ${stat.style === 'solid' ? 'bg-white/20 text-white' : stat.style === 'dark' ? 'bg-slate-800 text-white border border-slate-700' : `${themeAccent}`}`}><stat.icon className="h-5 w-5" /></div></div><h3 className="text-2xl font-extrabold tracking-tight mb-0.5">{stat.value}</h3><p className={`text-xs font-bold uppercase tracking-wide opacity-70`}>{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
           <div className="flex flex-wrap items-center gap-3 flex-1">
             <h2 className="text-base font-bold text-slate-800">Records</h2>
             <div className="h-5 w-px bg-gray-200 hidden md:block"></div>
             <div className="flex items-center bg-slate-100 p-1 rounded-lg">
               {[
                 { id: 'ALL', label: `All (${customers.length})` },
                 { id: 'EV', label: `EV (${customers.filter(c => c.vehicleType === 'EV').length})` },
                 { id: 'BAJAJ', label: `Bajaj (${customers.filter(c => c.vehicleType === 'BAJAJ').length})` },
                 { id: 'PENDING', label: `Pending (${customers.filter(c => !c.pipeline.challan || !c.pipeline.agreement).length})` },
               ].map(tab => (
                 <button
                   key={tab.id}
                   onClick={() => { setBrandFilter(tab.id); setCurrentPage(1); }}
                   className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-all ${
                     brandFilter === tab.id ? `${theme.primary} text-white shadow-2xs` : 'text-slate-600 hover:text-slate-900'
                   }`}
                 >
                   {tab.label}
                 </button>
               ))}
             </div>
             <div className="relative w-full sm:max-w-xs group">
               <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400 group-focus-within:text-slate-600 transition-colors" />
               <input 
                 type="text" 
                 placeholder="Search name, ID, phone, model, chassis..." 
                 value={searchTerm}
                 onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                 className={`w-full pl-9 pr-3 py-2 bg-gray-50 border border-transparent rounded-lg text-xs font-medium placeholder-gray-400 focus:bg-white focus:border-gray-200 focus:shadow-sm outline-none transition-all ${theme.ring}`} 
               />
             </div>
           </div>
           <button onClick={() => setView('add')} className={`flex items-center gap-2 px-4 py-2 text-xs font-bold text-white rounded-lg shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer shrink-0 ${theme.primary}`}><Plus className="h-3.5 w-3.5" /><span>Add Record</span></button>
        </div>

        <div className="w-full overflow-x-auto">
           <table className="w-full text-left border-collapse">
             <thead><tr className="border-b border-gray-200 bg-gray-50/60"><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider w-24">ID</th><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Customer</th><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Brand / Model</th><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Details</th><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Challan Date</th><th className="px-5 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">Pipeline</th><th className="px-4 py-4 w-10"></th></tr></thead>
             <tbody className="divide-y divide-gray-100">
                 {loading ? (
                   <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-xs font-bold">Loading records...</td></tr>
                 ) : filteredAndSortedCustomers.length === 0 ? (
                   <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-xs font-bold">{searchTerm || brandFilter !== 'ALL' ? 'No matching records found.' : 'No records found. Add a new customer.'}</td></tr>
                 ) : paginatedCustomers.map((c, i) => (
                   <tr key={c.id || i} onClick={() => setSelectedCustomer(c)} className="group hover:bg-gray-50/50 transition-colors relative cursor-pointer">
                      <td className="px-5 py-4 align-middle"><span className="text-xs font-bold text-slate-600 font-mono group-hover:text-slate-900 transition-colors">{c.id}</span></td>
                      <td className="px-5 py-4 align-middle"><div className="flex items-center gap-3"><div className={`h-9 w-9 rounded-full ${theme.light || 'bg-slate-100'} flex items-center justify-center text-slate-500 shrink-0`}><User className="h-4 w-4" /></div><div><p className="text-xs font-bold text-slate-800">{c.name}</p><p className="text-[10px] font-medium text-gray-400">{c.phone || c.email}</p></div></div></td>
                      <td className="px-5 py-4 align-middle">
                        {c.vehicleType ? (
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wide shrink-0 ${
                              c.vehicleType === 'BAJAJ'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                            }`}>
                              {c.vehicleType === 'BAJAJ' ? 'Bajaj' : 'EV'}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 truncate max-w-[140px]">{c.vehicleModel || '-'}</p>
                              {c.chassisNo && <p className="text-[9px] font-mono text-slate-400 truncate max-w-[140px]">{c.chassisNo}</p>}
                            </div>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[10px] font-bold">Pending Challan</span>
                        )}
                      </td>
                      <td className="px-5 py-4 align-middle"><div className="flex flex-col"><span className="text-xs font-medium text-slate-700 truncate max-w-[140px]">{c.address}</span></div></td>
                      <td className="px-5 py-4 align-middle"><span className="text-[11px] font-medium text-slate-600">{c.challanDate ? new Date(c.challanDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}</span></td>
                      <td className="px-5 py-4 align-middle"><div className="flex justify-center"><StatusPipeline status={c.pipeline} theme={theme} /></div></td>
                      <td className="px-4 py-4 align-middle text-right"><button className="p-2 hover:bg-white hover:shadow-md rounded-lg text-gray-300 hover:text-slate-600 transition-all opacity-0 group-hover:opacity-100"><MoreHorizontal className="h-4 w-4" /></button></td>
                   </tr>
                 ))}
             </tbody>
           </table>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-gray-50/30 rounded-b-xl">
            <span className="text-[11px] font-medium text-gray-500">
              Showing {totalItems === 0 ? 0 : startIndex + 1}–{endIndex} of {totalItems} records
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button 
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={validCurrentPage === 1}
                  className="px-2.5 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all bg-white border border-gray-200 text-slate-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Prev
                </button>
                
                <div className="flex items-center gap-1 overflow-x-auto max-w-[280px] scrollbar-hide py-1">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(pageNum => (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[32px] h-8 px-2 flex items-center justify-center rounded-lg text-xs font-bold transition-all shrink-0 ${
                        validCurrentPage === pageNum
                          ? `${theme.primary} text-white shadow-sm`
                          : 'bg-white border border-gray-200 text-slate-700 hover:bg-gray-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                </div>

                <button 
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={validCurrentPage === totalPages}
                  className="px-2.5 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all bg-white border border-gray-200 text-slate-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                  title="Next Page"
                >
                  Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default Sales;