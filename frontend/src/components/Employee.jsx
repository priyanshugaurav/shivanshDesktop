import React, { useState, useEffect, useCallback } from 'react';
import { 
    Users, Search, Filter, Plus, ChevronRight, Mail, Phone, 
    MapPin, Calendar, DollarSign, TrendingUp, Award, Clock, 
    CheckCircle2, XCircle, AlertCircle, FileText, Download,
    Briefcase, CreditCard, ChevronLeft, MoreHorizontal, UserCheck,
    Smartphone, Shield, Building2, Wallet, Target, Zap, UserPlus,
    LayoutGrid, PieChart as PieIcon, Activity, CalendarClock,
    LogIn, LogOut, Timer, History, Ban, UserX, RotateCcw, RefreshCw
} from 'lucide-react';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area, PieChart, Pie, Cell, RadialBarChart, RadialBar
} from 'recharts';

const PayrollCalendar = ({ month, year, selectedDates, onSelectDate, theme }) => {
    const monthIndex = new Date(`${month} 1, 2000`).getMonth();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstDay = new Date(year, monthIndex, 1).getDay(); // 0 is Sunday
    
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const blanks = Array.from({ length: firstDay }, (_, i) => i);

    const [isDragging, setIsDragging] = React.useState(false);
    const [dragMode, setDragMode] = React.useState(null);

    const handleMouseDown = (day) => {
        setIsDragging(true);
        const dayStr = day.toString();
        const mode = selectedDates.includes(dayStr) ? 'deselect' : 'select';
        setDragMode(mode);
        onSelectDate(prev => {
            if (mode === 'select' && !prev.includes(dayStr)) return [...prev, dayStr];
            if (mode === 'deselect' && prev.includes(dayStr)) return prev.filter(d => d !== dayStr);
            return prev;
        });
    };

    const handleMouseEnter = (day) => {
        if (isDragging && dragMode) {
            onSelectDate(prev => {
                const dayStr = day.toString();
                if (dragMode === 'select' && !prev.includes(dayStr)) return [...prev, dayStr];
                if (dragMode === 'deselect' && prev.includes(dayStr)) return prev.filter(d => d !== dayStr);
                return prev;
            });
        }
    };

    React.useEffect(() => {
        const handleGlobalMouseUp = () => {
            setIsDragging(false);
            setDragMode(null);
        };
        window.addEventListener('mouseup', handleGlobalMouseUp);
        return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
    }, []);

    const selectRange = (start, end) => {
        const range = [];
        for (let i = start; i <= end; i++) range.push(i.toString());
        onSelectDate(range);
    };

    const shadowColor = theme.primary.split('-')[1]; // e.g. 'emerald'

    return (
        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm mt-6 w-full relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-slate-100">
                <div className={`h-full ${theme.primary} transition-all duration-500`} style={{ width: `${(selectedDates.length / daysInMonth) * 100}%` }}></div>
            </div>
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pt-2">
                <div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                        Select Payable Days
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[9px] font-bold text-slate-500 uppercase tracking-widest border border-slate-200">Drag to Select</span>
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs font-black ${selectedDates.length > 0 ? theme.text : 'text-slate-400'}`}>
                            {selectedDates.length} <span className="font-medium">/ {daysInMonth} Days Selected</span>
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-100">
                    <button onClick={() => selectRange(1, 15)} className="px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all bg-white text-slate-600 hover:text-slate-900 hover:shadow-sm border border-slate-200/60">1st Half</button>
                    <button onClick={() => selectRange(16, daysInMonth)} className="px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all bg-white text-slate-600 hover:text-slate-900 hover:shadow-sm border border-slate-200/60">2nd Half</button>
                    <button onClick={() => selectRange(1, daysInMonth)} className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${theme.light} ${theme.text} hover:scale-105`}>All</button>
                    <button onClick={() => onSelectDate([])} className="px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all bg-rose-50 text-rose-600 hover:bg-rose-100 hover:scale-105">Clear</button>
                </div>
            </div>
            
            <div className="grid grid-cols-7 gap-2 sm:gap-3 mb-3">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">{day}</div>
                ))}
            </div>
            <div className="grid grid-cols-7 gap-2 sm:gap-3" onMouseLeave={() => { setIsDragging(false); setDragMode(null); }}>
                {blanks.map(b => <div key={`blank-${b}`} className="aspect-square"></div>)}
                {days.map(day => {
                    const isSelected = selectedDates.includes(day.toString());
                    return (
                        <div
                            key={day}
                            onMouseDown={(e) => { e.preventDefault(); handleMouseDown(day); }}
                            onMouseEnter={() => handleMouseEnter(day)}
                            className={`aspect-square rounded-[1.2rem] flex flex-col items-center justify-center text-sm font-black transition-all cursor-pointer select-none border ${
                                isSelected 
                                ? `${theme.primary} text-white shadow-lg scale-105 border-transparent shadow-${shadowColor}-500/30` 
                                : 'bg-slate-50 text-slate-600 hover:bg-white hover:shadow-md border-slate-100 hover:border-slate-300'
                            }`}
                        >
                            {day}
                            {isSelected && <span className="w-1 h-1 bg-white rounded-full mt-0.5 opacity-80"></span>}
                        </div>
                    )
                })}
            </div>
        </div>
    );
};

const PAST_STATUSES = ['Suspended', 'Terminated', 'Left'];
const getCurrentISTMonth = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 7);
const shiftMonthStr = (monthStr, delta) => {
    const [y, m] = monthStr.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return d.toISOString().slice(0, 7);
};
const formatMonthLabel = (monthStr) => {
    const [y, m] = monthStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};
const getStatusBadgeStyle = (status) => {
    switch (status) {
        case 'Active': return { dot: 'bg-emerald-500 animate-pulse', text: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' };
        case 'Probation': return { dot: 'bg-blue-500', text: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' };
        case 'On Leave': return { dot: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' };
        case 'Suspended': return { dot: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' };
        case 'Terminated': return { dot: 'bg-rose-600', text: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' };
        case 'Left': return { dot: 'bg-slate-500', text: 'text-slate-600', bg: 'bg-slate-100 border-slate-200' };
        default: return { dot: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-50 border-slate-200' };
    }
};

const EMPTY_EMPLOYEE_FORM = {
    personal: { firstName: '', lastName: '', phone: '', email: '', dob: '', bloodGroup: '', address: '' },
    professional: { role: 'DSE', status: 'Active', location: 'Showroom', joinDate: new Date().toISOString().split('T')[0] },
    financial: { baseSalary: 0, allowance: 0, incentives: 0, tax: 0 }
};

const Employee = ({ theme: t }) => {
    const [viewMode, setViewMode] = useState('list'); // 'list' | 'detail' | 'add'
    const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'sales', 'payroll', 'attendance', 'salary_history', 'docs'
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Directory Filter & Archive States
    const [directoryTab, setDirectoryTab] = useState('active'); // 'active' | 'past'
    const [searchTerm, setSearchTerm] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [roleFilter, setRoleFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // ShivanshApp Attendance States
    const [attendanceSummary, setAttendanceSummary] = useState(null);
    const [attMonth, setAttMonth] = useState(getCurrentISTMonth);
    const [empAttendance, setEmpAttendance] = useState(null);
    const [loadingAtt, setLoadingAtt] = useState(false);
    const [syncingPayrollDays, setSyncingPayrollDays] = useState(false);

    const [selectedEmp, setSelectedEmp] = useState(null);
    
    // New Salary/Payroll States
    const [selectedMonth, setSelectedMonth] = useState(new Date().toLocaleString('en-US', { month: 'long' }));
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedDates, setSelectedDates] = useState([]);
    const [salaryHistory, setSalaryHistory] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [otherAmount, setOtherAmount] = useState(0);
    const [payRemark, setPayRemark] = useState('');
    const [showSuccess, setShowSuccess] = useState(false);
    const [staffSales, setStaffSales] = useState([]);
    const [isLoadingSales, setIsLoadingSales] = useState(false);

    // Custom Delete Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteConfig, setDeleteConfig] = useState({ id: null, type: '', name: '', recordId: null });
    const [deleteConfirmInput, setDeleteConfirmInput] = useState('');

    // Suspend / Terminate / Status Modal State
    const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
    const [statusTargetEmp, setStatusTargetEmp] = useState(null);
    const [statusForm, setStatusForm] = useState({ status: 'Suspended', reason: '', syncAppAccess: true });
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    const [newEmp, setNewEmp] = useState(EMPTY_EMPLOYEE_FORM);


    // --- THEME UTILS ---
    const getThemeGradient = () => {
        if (t.primary.includes('emerald')) return 'from-emerald-600 to-emerald-800';
        if (t.primary.includes('blue')) return 'from-blue-600 to-blue-800';
        if (t.primary.includes('violet')) return 'from-violet-600 to-violet-800';
        if (t.primary.includes('rose')) return 'from-rose-600 to-rose-800';
        if (t.primary.includes('amber')) return 'from-amber-500 to-amber-700';
        return 'from-slate-700 to-slate-900';
    };
    const THEME_GRADIENT = getThemeGradient();
    
    // Hex for charts
    const THEME_HEX = t.primary.includes('emerald') ? '#059669' : 
                      t.primary.includes('blue') ? '#2563eb' : 
                      t.primary.includes('rose') ? '#e11d48' : '#475569';

    // --- MOCK DATA ---
    // --- DATA FETCHING ---
    const fetchEmployees = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const [empRes, attRes] = await Promise.all([
                fetch('/api/employees', { headers: { Authorization: token } }),
                fetch('/api/employees/attendance-summary', { headers: { Authorization: token } }),
            ]);
            const empData = await empRes.json();
            if (Array.isArray(empData)) setEmployees(empData);
            if (attRes.ok) {
                const attData = await attRes.json();
                setAttendanceSummary(attData);
            }
            setLoading(false);
        } catch (error) {
            console.error('Error fetching employees:', error);
            setLoading(false);
        }
    }, []);

    const fetchEmployeeAttendance = useCallback(async (empId, monthStr) => {
        if (!empId) return;
        setLoadingAtt(true);
        try {
            const res = await fetch(`/api/employees/${empId}/attendance?month=${encodeURIComponent(monthStr)}`, {
                headers: { Authorization: localStorage.getItem('token') }
            });
            if (res.ok) {
                const data = await res.json();
                setEmpAttendance(data);
            }
        } catch (error) {
            console.error('Error fetching employee attendance:', error);
        } finally {
            setLoadingAtt(false);
        }
    }, []);

    const fetchSalaryHistory = useCallback(async (empId) => {
        try {
            const res = await fetch(`/api/employees/${empId}/payroll`, {
                headers: { 'Authorization': localStorage.getItem('token') }
            });
            const data = await res.json();
            if (Array.isArray(data)) setSalaryHistory(data);
        } catch (error) {
            console.error('Error fetching salary history:', error);
        }
    }, []);

    const fetchStaffSales = useCallback(async (firstName, lastName) => {
        setIsLoadingSales(true);
        try {
            const fullName = `${firstName || ''} ${lastName || ''}`.trim();
            const res = await fetch(`/api/agreements/staff/${encodeURIComponent(fullName)}`, {
                headers: { 'Authorization': localStorage.getItem('token') }
            });
            const data = await res.json();
            setStaffSales(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching staff sales:', error);
            setStaffSales([]);
        } finally {
            setIsLoadingSales(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchEmployees();
        }, 0);
        return () => clearTimeout(timer);
    }, [fetchEmployees]);

    useEffect(() => {
        if (!selectedEmp?._id) return;
        const firstName = selectedEmp.personal?.firstName;
        const lastName = selectedEmp.personal?.lastName;
        const empId = selectedEmp._id;
        const timer = setTimeout(() => {
            if (activeTab === 'salary_history') {
                fetchSalaryHistory(empId);
            }
            if (activeTab === 'dashboard' || activeTab === 'sales' || activeTab === 'payroll') {
                fetchStaffSales(firstName, lastName);
            }
            if (activeTab === 'dashboard' || activeTab === 'attendance') {
                fetchEmployeeAttendance(empId, attMonth);
            }
        }, 0);
        return () => clearTimeout(timer);
    }, [selectedEmp?._id, selectedEmp?.personal?.firstName, selectedEmp?.personal?.lastName, activeTab, attMonth, fetchEmployeeAttendance, fetchSalaryHistory, fetchStaffSales]);

    const activeEmployeesList = employees.filter(e => !PAST_STATUSES.includes(e.professional?.status));
    const pastEmployeesList = employees.filter(e => PAST_STATUSES.includes(e.professional?.status));

    const totalSalary = activeEmployeesList.reduce((acc, curr) => acc + (curr.financial?.baseSalary || 0) + (curr.financial?.allowance || 0), 0);
    const activeCount = activeEmployeesList.filter(e => e.professional?.status === 'Active').length;
    const probationCount = activeEmployeesList.filter(e => e.professional?.status === 'Probation').length;
    const salesCount = activeEmployeesList.filter(e => e.professional?.role === 'DSE').length;
    const serviceCount = activeEmployeesList.filter(e => e.professional?.role === 'Mechanic' || e.professional?.role === 'Helper').length;

    const currentDirectoryPool = directoryTab === 'past' ? pastEmployeesList : activeEmployeesList;
    const filteredEmployees = currentDirectoryPool.filter((emp) => {
        const q = searchTerm.toLowerCase().trim();
        const fullName = `${emp.personal?.firstName || ''} ${emp.personal?.lastName || ''}`.toLowerCase();
        const matchesQuery = !q ||
            fullName.includes(q) ||
            String(emp.professional?.employeeId || '').toLowerCase().includes(q) ||
            String(emp.professional?.role || '').toLowerCase().includes(q) ||
            String(emp.personal?.phone || '').includes(q) ||
            String(emp.personal?.email || '').toLowerCase().includes(q);
        if (!matchesQuery) return false;
        if (roleFilter !== 'All' && emp.professional?.role !== roleFilter) return false;
        if (statusFilter !== 'All' && emp.professional?.status !== statusFilter) return false;
        return true;
    });

    // --- SALES CALCULATIONS ---
    const getMonthlySalesData = () => {
        if (!staffSales.length) return { count: 0, commission: 0 };
        const filtered = staffSales.filter(sale => {
            const saleDate = new Date(sale.payment?.date || sale.createdAt);
            const m = saleDate.toLocaleString('en-US', { month: 'long' });
            const y = saleDate.getFullYear();
            return m === selectedMonth && y === selectedYear;
        });
        const commLine = filtered.reduce((acc, curr) => acc + (parseFloat(curr.dse?.dseCommission) || 0), 0);
        return { count: filtered.length, commission: commLine };
    };
    const monthlySales = getMonthlySalesData();

    // --- PERFORMANCE ANALYTICS (REAL DATA) ---
    const getYTDSalesData = () => {
        const currentYear = new Date().getFullYear();
        const ytdSales = staffSales.filter(sale => {
            const saleDate = new Date(sale.payment?.date || sale.createdAt);
            return saleDate.getFullYear() === currentYear;
        });
        const totalComm = ytdSales.reduce((acc, curr) => acc + (parseFloat(curr.dse?.dseCommission) || 0), 0);
        return { count: ytdSales.length, commission: totalComm };
    };
    const ytdSales = getYTDSalesData();

    const getRealPerformanceData = () => {
        const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const data = [];
        const now = new Date();
        
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mName = monthsShort[d.getMonth()];
            const year = d.getFullYear();
            
            const monthSales = staffSales.filter(sale => {
                const sDate = new Date(sale.payment?.date || sale.createdAt);
                return sDate.getMonth() === d.getMonth() && sDate.getFullYear() === year;
            });
            
            const revenue = monthSales.reduce((acc, curr) => acc + (parseFloat(curr.dse?.dseCommission) || 0), 0) / 100000; // In Lakhs
            data.push({ 
                month: mName, 
                sales: monthSales.length, 
                revenue: parseFloat(revenue.toFixed(2)) 
            });
        }
        return data;
    };
    const realPerformanceData = getRealPerformanceData();

    const handleDeleteEmployee = () => {
        setDeleteConfig({ 
            id: selectedEmp._id, 
            type: 'employee', 
            name: `${selectedEmp.personal.firstName} ${selectedEmp.personal.lastName}` 
        });
        setDeleteConfirmInput('');
        setIsDeleteModalOpen(true);
    };

    const handleOpenStatusModal = (emp, defaultStatus = 'Suspended') => {
        setStatusTargetEmp(emp);
        setStatusForm({
            status: defaultStatus,
            reason: emp?.professional?.statusReason || '',
            syncAppAccess: true,
        });
        setIsStatusModalOpen(true);
    };

    const executeStatusChange = async (e) => {
        e.preventDefault();
        if (!statusTargetEmp) return;
        setIsUpdatingStatus(true);
        try {
            const res = await fetch(`/api/employees/${statusTargetEmp._id}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': localStorage.getItem('token'),
                },
                body: JSON.stringify(statusForm),
            });
            const updated = await res.json();
            if (!res.ok) {
                alert(updated.message || 'Failed to update status');
                return;
            }
            setIsStatusModalOpen(false);
            if (selectedEmp?._id === updated._id) {
                setSelectedEmp(updated);
            }
            await fetchEmployees();
        } catch (err) {
            console.error('Status update failed:', err);
            alert('Failed to update employee status');
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const handleSyncPayrollDaysFromApp = async () => {
        if (!selectedEmp?._id) return;
        setSyncingPayrollDays(true);
        try {
            const mIdx = new Date(`${selectedMonth} 1, 2000`).getMonth() + 1;
            const monthStr = `${selectedYear}-${String(mIdx).padStart(2, '0')}`;
            const res = await fetch(`/api/employees/${selectedEmp._id}/attendance?month=${encodeURIComponent(monthStr)}`, {
                headers: { Authorization: localStorage.getItem('token') }
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.message || 'Unable to sync app attendance');
                return;
            }
            if (!data.appLinked) {
                alert('This employee is not matched in ShivanshApp yet (verify matching mobile number or name).');
                return;
            }
            const days = (data.presentDayNumbers || []).map(String);
            setSelectedDates(days);
            if (days.length === 0) {
                alert(`No app check-ins recorded for ${selectedMonth} ${selectedYear}.`);
            }
        } catch (err) {
            console.error('Sync payroll days failed:', err);
            alert('Failed to sync attendance days');
        } finally {
            setSyncingPayrollDays(false);
        }
    };

    const handleDeletePayroll = (recordId) => {
        const record = salaryHistory.find(r => r.id === recordId || r._id === recordId);
        setDeleteConfig({ 
            id: selectedEmp._id, 
            type: 'payroll', 
            name: `${record?.month} ${record?.year} Salary`,
            recordId: recordId
        });
        setDeleteConfirmInput('');
        setIsDeleteModalOpen(true);
    };

    const executeDeletion = async () => {
        if (deleteConfirmInput !== 'okay') return;

        try {
            if (deleteConfig.type === 'employee') {
                const res = await fetch(`/api/employees/${deleteConfig.id}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': localStorage.getItem('token') }
                });
                if (res.ok) {
                    setSelectedEmp(null);
                    setViewMode('list');
                    fetchEmployees();
                }
            } else if (deleteConfig.type === 'payroll') {
                const res = await fetch(`/api/employees/${deleteConfig.id}/payroll/${deleteConfig.recordId}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': localStorage.getItem('token') }
                });
                if (res.ok) {
                    fetchSalaryHistory(deleteConfig.id);
                }
            }
            setIsDeleteModalOpen(false);
        } catch (error) {
            console.error('Error executing deletion:', error);
        }
    };

    const handleEditProfile = () => {
        setNewEmp({
            personal: { ...EMPTY_EMPLOYEE_FORM.personal, ...selectedEmp.personal },
            professional: {
                ...EMPTY_EMPLOYEE_FORM.professional,
                ...selectedEmp.professional,
                joinDate: selectedEmp.professional?.joinDate
                    ? new Date(selectedEmp.professional.joinDate).toISOString().split('T')[0]
                    : new Date().toISOString().split('T')[0],
            },
            financial: { ...EMPTY_EMPLOYEE_FORM.financial, ...selectedEmp.financial }
        });
        setViewMode('add'); // Reusing the add screen for editing
    };

    const handleStartAddEmployee = () => {
        setSelectedEmp(null);
        setNewEmp({
            personal: { ...EMPTY_EMPLOYEE_FORM.personal },
            professional: { ...EMPTY_EMPLOYEE_FORM.professional, joinDate: new Date().toISOString().split('T')[0] },
            financial: { ...EMPTY_EMPLOYEE_FORM.financial }
        });
        setViewMode('add');
    };

    // --- HANDLERS ---
    const handleViewDetail = (emp) => {
        setSelectedEmp(emp);
        setEmpAttendance(null);
        setViewMode('detail');
        setActiveTab('dashboard');
    };

    const handleBack = () => {
        setViewMode('list');
        setSelectedEmp(null);
        setEmpAttendance(null);
    };

    const handleSaveEmployee = async () => {
        try {
            const res = await fetch(`/api/employees`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': localStorage.getItem('token')
                },
                body: JSON.stringify(newEmp)
            });
            if (res.ok) {
                await fetchEmployees();
                setViewMode('list');
                setNewEmp({
                    personal: { ...EMPTY_EMPLOYEE_FORM.personal },
                    professional: { ...EMPTY_EMPLOYEE_FORM.professional, joinDate: new Date().toISOString().split('T')[0] },
                    financial: { ...EMPTY_EMPLOYEE_FORM.financial }
                });
            }
        } catch (error) {
            console.error('Error saving employee:', error);
        }
    };

    const handleUpdateEmployee = async () => {
        if (!selectedEmp?._id) return;
        try {
            const res = await fetch(`/api/employees/${selectedEmp._id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': localStorage.getItem('token')
                },
                body: JSON.stringify(newEmp)
            });
            if (res.ok) {
                const updated = await res.json();
                setSelectedEmp(updated);
                setViewMode('detail');
                fetchEmployees();
            } else {
                const err = await res.json();
                alert(err.message || 'Failed to update employee');
            }
        } catch (error) {
            console.error('Error updating employee:', error);
        }
    };

    const handleProcessPayroll = async () => {
        if (!selectedEmp) return;
        setIsProcessing(true);
        try {
            const monthIndex = new Date(`${selectedMonth} 1, 2000`).getMonth();
            const totalDaysInMonth = new Date(selectedYear, monthIndex + 1, 0).getDate();
            
            // Pro-rated calculation
            const proRatedBase = selectedDates.length > 0 ? (selectedEmp.financial.baseSalary / totalDaysInMonth) * selectedDates.length : selectedEmp.financial.baseSalary;
            const proRatedAllowance = selectedDates.length > 0 ? (selectedEmp.financial.allowance / totalDaysInMonth) * selectedDates.length : selectedEmp.financial.allowance;

            const totalIncentives = (selectedEmp.financial.incentives || 0) + monthlySales.commission;
            const totalPayable = proRatedBase + proRatedAllowance + totalIncentives - selectedEmp.financial.tax + Number(otherAmount);

            const res = await fetch(`/api/employees/${selectedEmp._id}/payroll`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': localStorage.getItem('token')
                },
                body: JSON.stringify({
                    month: selectedMonth,
                    year: selectedYear,
                    baseSalary: Math.round(proRatedBase),
                    allowance: Math.round(proRatedAllowance),
                    incentives: totalIncentives,
                    tax: selectedEmp.financial.tax,
                    otherAmount: Number(otherAmount),
                    remark: payRemark,
                    totalPayable: Math.round(totalPayable),
                    payableDays: selectedDates.length > 0 ? selectedDates.length : totalDaysInMonth,
                    totalDaysInMonth,
                    selectedDates
                })
            });
            
            const data = await res.json();
            if (res.ok) {
                setShowSuccess(true);
                setOtherAmount(0);
                setPayRemark('');
                
                // Navigate to history after animation
                setTimeout(() => {
                    setShowSuccess(false);
                    setActiveTab('salary_history');
                }, 2500);
            } else {
                alert(data.message || 'Error processing payroll');
            }
        } catch (error) {
            console.error('Error processing payroll:', error);
            alert('Failed to process payroll');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleViewHistory = () => {
        setActiveTab('attendance');
    };

    const renderStatusModal = () => {
        if (!isStatusModalOpen || !statusTargetEmp) return null;
        return (
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6">
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsStatusModalOpen(false)} />
                <form onSubmit={executeStatusChange} className="relative bg-white w-full max-w-md rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden p-7 space-y-5">
                    <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-2xl ${statusForm.status === 'Terminated' ? 'bg-rose-50 text-rose-600' : statusForm.status === 'Suspended' ? 'bg-orange-50 text-orange-600' : 'bg-emerald-50 text-emerald-600'}`}>
                            {statusForm.status === 'Terminated' ? <UserX size={24} /> : statusForm.status === 'Suspended' ? <Ban size={24} /> : <RotateCcw size={24} />}
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-slate-900">Manage Staff ID Status</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {statusTargetEmp.personal?.firstName} {statusTargetEmp.personal?.lastName} ({statusTargetEmp.professional?.employeeId})
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">New Status</label>
                        <div className="grid grid-cols-2 gap-2">
                            {['Active', 'Suspended', 'Terminated', 'Left'].map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setStatusForm((prev) => ({ ...prev, status: st }))}
                                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border text-left transition-all ${
                                        statusForm.status === st
                                            ? st === 'Terminated'
                                                ? 'bg-rose-600 text-white border-rose-600 shadow'
                                                : st === 'Suspended'
                                                ? 'bg-orange-500 text-white border-orange-500 shadow'
                                                : st === 'Left'
                                                ? 'bg-slate-800 text-white border-slate-800 shadow'
                                                : 'bg-emerald-600 text-white border-emerald-600 shadow'
                                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    {st === 'Active' ? '✓ Reactivate (Active)' : st === 'Suspended' ? '⏸ Suspend ID' : st === 'Terminated' ? '✕ Terminate ID' : '→ Left Company'}
                                </button>
                            ))}
                        </div>
                        <p className="text-[11px] text-slate-400">
                            {PAST_STATUSES.includes(statusForm.status)
                                ? 'Employee will be moved to the Past & Inactive Staff directory and excluded from active payroll.'
                                : 'Employee will return to the Active Workforce directory.'}
                        </p>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Reason / Remark</label>
                        <input
                            type="text"
                            value={statusForm.reason}
                            onChange={(e) => setStatusForm((prev) => ({ ...prev, reason: e.target.value }))}
                            placeholder={statusForm.status === 'Terminated' ? 'e.g. Contract ended / Policy violation' : statusForm.status === 'Suspended' ? 'e.g. Pending enquiry / Unauthorized absence' : 'Optional remark'}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:bg-white focus:border-slate-400"
                        />
                    </div>

                    <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={statusForm.syncAppAccess}
                            onChange={(e) => setStatusForm((prev) => ({ ...prev, syncAppAccess: e.target.checked }))}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="text-xs font-semibold text-slate-700">
                            Also {PAST_STATUSES.includes(statusForm.status) ? 'disable' : 'enable'} mobile ShivanshApp access (if linked)
                        </span>
                    </label>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsStatusModalOpen(false)}
                            className="py-2.5 rounded-xl text-xs font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdatingStatus}
                            className={`py-2.5 rounded-xl text-xs font-bold text-white shadow transition-all ${
                                statusForm.status === 'Terminated'
                                    ? 'bg-rose-600 hover:bg-rose-700'
                                    : statusForm.status === 'Suspended'
                                    ? 'bg-orange-500 hover:bg-orange-600'
                                    : 'bg-slate-900 hover:bg-slate-800'
                            }`}
                        >
                            {isUpdatingStatus ? 'Updating...' : `Confirm ${statusForm.status}`}
                        </button>
                    </div>
                </form>
            </div>
        );
    };

    // --- 1. VIEW: EMPLOYEE LIST ---
    if (viewMode === 'list') {
        const appTodayRate = attendanceSummary?.summary?.todayRate ?? 0;
        const appPresentToday = attendanceSummary?.summary?.presentTodayAllAppStaff ?? 0;
        const appTotalStaff = attendanceSummary?.summary?.activeAppStaffCount ?? 0;
        const appMonthAvg = attendanceSummary?.summary?.monthRateAvg ?? 0;

        return (
            <div className="space-y-6 animate-in fade-in duration-300 pb-20">
                {renderStatusModal()}
                
                {/* --- BENTO GRID STATS --- */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    
                    {/* 1. Workforce Hero */}
                    <div className={`md:col-span-2 p-6 rounded-[2rem] bg-gradient-to-r ${THEME_GRADIENT} text-white shadow-xl relative overflow-hidden flex items-center justify-between`}>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                        <div className="relative z-10">
                            <div className="flex items-center gap-2 mb-2 opacity-90">
                                <Users size={16} />
                                <span className="text-xs font-bold uppercase tracking-widest">Active Workforce</span>
                            </div>
                            <p className="text-4xl font-black">{activeEmployeesList.length} <span className="text-lg font-medium opacity-70">Active Staff</span></p>
                            <div className="flex flex-wrap gap-2 mt-4">
                                <span className="bg-white/20 px-3 py-1 rounded-xl text-[10px] font-bold backdrop-blur-sm flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span> {activeCount} Regular
                                </span>
                                <span className="bg-white/20 px-3 py-1 rounded-xl text-[10px] font-bold backdrop-blur-sm">
                                    {pastEmployeesList.length} Past / Suspended
                                </span>
                                <span className="bg-white/20 px-3 py-1 rounded-xl text-[10px] font-bold backdrop-blur-sm">
                                    App MTD: {appMonthAvg}%
                                </span>
                            </div>
                        </div>
                        <div className="hidden sm:flex flex-col items-center p-4 bg-white/10 rounded-2xl backdrop-blur-md border border-white/10 min-w-[100px]">
                            <CircularProgress percentage={appTodayRate} color="white" size={60} stroke={6} />
                            <p className="text-[9px] font-bold text-center mt-2 uppercase tracking-wider">App Present</p>
                            <p className="text-[9px] opacity-80 font-mono">{appPresentToday}/{appTotalStaff} Today</p>
                        </div>
                    </div>

                    {/* 2. Department Split */}
                    <div className="p-6 rounded-[2rem] bg-white border border-slate-200/60 shadow-sm flex flex-col justify-between group hover:border-slate-300 transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Dept. Split</p>
                            <div className="p-2 bg-slate-50 rounded-xl text-slate-400"><LayoutGrid size={16} /></div>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-1">
                                    <span>Sales (DSE)</span> <span>{salesCount}</span>
                                </div>
                                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                    <div className={`h-full ${t.primary} transition-all duration-1000`} style={{ width: `${(salesCount / (activeEmployeesList.length || 1)) * 100}%` }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-1">
                                    <span>Service & Ops</span> <span>{serviceCount}</span>
                                </div>
                                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                    <div className="h-full bg-amber-500 transition-all duration-1000" style={{ width: `${(serviceCount / (activeEmployeesList.length || 1)) * 100}%` }}></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 3. Payroll Pulse */}
                    <div className="flex flex-col gap-4">
                        <div className="flex-1 p-5 rounded-[1.5rem] bg-slate-900 text-white shadow-lg relative overflow-hidden flex items-center justify-between">
                            <div>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Active Payroll Est.</p>
                                <p className="text-xl font-black mt-0.5">₹ {(totalSalary / 100000).toFixed(2)} L</p>
                            </div>
                            <div className="p-2.5 bg-white/10 rounded-full backdrop-blur-md">
                                <DollarSign size={18} className="text-emerald-400"/>
                            </div>
                        </div>
                        
                        <div className="flex-1 p-5 rounded-[1.5rem] bg-white border border-slate-200/60 shadow-sm flex items-center justify-between">
                            <div>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Probation</p>
                                <p className="text-xl font-black text-slate-900 mt-0.5">{probationCount} <span className="text-xs text-slate-400 font-medium">New</span></p>
                            </div>
                            <div className={`p-2.5 rounded-full ${t.light} ${t.text}`}>
                                <UserPlus size={18} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Directory Tabs & Search Controls */}
                <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
                            <button
                                onClick={() => { setDirectoryTab('active'); setStatusFilter('All'); }}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                                    directoryTab === 'active' ? `${t.primary} text-white shadow-sm` : 'text-slate-500 hover:bg-slate-50'
                                }`}
                            >
                                Active Staff ({activeEmployeesList.length})
                            </button>
                            <button
                                onClick={() => { setDirectoryTab('past'); setStatusFilter('All'); }}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                                    directoryTab === 'past' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'
                                }`}
                            >
                                Past / Suspended ({pastEmployeesList.length})
                            </button>
                        </div>

                        <div className="relative w-full sm:w-72 group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-600 transition-colors" size={16} />
                            <input 
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search by name, role, phone or ID..." 
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-300 transition-all shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {showFilters && (
                            <>
                                <select
                                    value={roleFilter}
                                    onChange={(e) => setRoleFilter(e.target.value)}
                                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none"
                                >
                                    <option value="All">All Roles</option>
                                    <option value="DSE">DSE (Sales)</option>
                                    <option value="Manager">Manager</option>
                                    <option value="Mechanic">Mechanic</option>
                                    <option value="Helper">Helper</option>
                                </select>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none"
                                >
                                    <option value="All">All Statuses</option>
                                    {(directoryTab === 'active'
                                        ? ['Active', 'Probation', 'On Leave']
                                        : ['Suspended', 'Terminated', 'Left']
                                    ).map((st) => (
                                        <option key={st} value={st}>{st}</option>
                                    ))}
                                </select>
                            </>
                        )}
                        <button
                            onClick={() => setShowFilters((s) => !s)}
                            className={`flex items-center justify-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-xs font-bold transition-all shadow-sm ${
                                showFilters ? 'border-slate-400 text-slate-900 bg-slate-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <Filter size={14} /> Filters
                        </button>
                        <button
                            onClick={fetchEmployees}
                            className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 shadow-sm"
                            title="Refresh Staff & App Attendance"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button 
                            onClick={handleStartAddEmployee}
                            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white rounded-xl shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all ${t.primary}`}
                        >
                            <Plus size={14} /> Add Employee
                        </button>
                    </div>
                </div>

                {/* Directory Table */}
                <div className="bg-white border border-slate-200/60 rounded-[1.5rem] shadow-sm overflow-hidden relative">
                    {loading && (
                        <div className="p-12 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">
                            Loading Workforce & ShivanshApp Attendance...
                        </div>
                    )}
                    {!loading && (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 border-b border-slate-100">
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider">Employee Details</th>
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider">Role & Status</th>
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider">App Attendance</th>
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider">Contact Info</th>
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider text-right">Base Pay</th>
                                    <th className="py-4 px-6 text-[10px] font-bold uppercase text-slate-400 tracking-wider text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredEmployees.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="py-16 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                                            {directoryTab === 'past'
                                                ? 'No suspended, terminated, or past employees.'
                                                : 'No matching employees found.'}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredEmployees.map((emp, idx) => {
                                        const stStyle = getStatusBadgeStyle(emp.professional?.status);
                                        const attInfo = attendanceSummary?.byEmployeeId?.[emp._id];
                                        const isPast = PAST_STATUSES.includes(emp.professional?.status);

                                        return (
                                            <tr 
                                                key={emp._id} 
                                                onClick={() => handleViewDetail(emp)}
                                                className="group hover:bg-slate-50/50 transition-colors cursor-pointer"
                                            >
                                                <td className="py-4 px-6">
                                                    <div className="flex items-center gap-4">
                                                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-black text-white shadow-md group-hover:scale-105 transition-transform ${
                                                            isPast
                                                                ? 'bg-slate-400'
                                                                : ['bg-indigo-500', 'bg-rose-500', 'bg-emerald-500', 'bg-amber-500'][idx % 4]
                                                        }`}>
                                                            {emp.personal.firstName.substring(0, 2).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                                                                {emp.personal.firstName} {emp.personal.lastName}
                                                            </p>
                                                            <p className="text-[10px] text-slate-400 font-mono font-medium mt-0.5">{emp.professional.employeeId}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-6">
                                                    <p className="text-xs font-bold text-slate-700">{emp.professional.role}</p>
                                                    <div className={`inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-full border ${stStyle.bg}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${stStyle.dot}`}></span>
                                                        <span className={`text-[10px] font-bold uppercase ${stStyle.text}`}>{emp.professional.status}</span>
                                                    </div>
                                                    {emp.professional?.statusReason && isPast && (
                                                        <p className="text-[10px] text-slate-400 mt-1 max-w-[160px] truncate">{emp.professional.statusReason}</p>
                                                    )}
                                                </td>
                                                <td className="py-4 px-6">
                                                    {attInfo?.appLinked ? (
                                                        <div className="space-y-1">
                                                            {attInfo.todayRecord ? (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                                                    ✓ In @ {attInfo.todayRecord.checkInTime} ({attInfo.todayRecord.hub_name || 'Hub'})
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                                                                    Absent Today
                                                                </span>
                                                            )}
                                                            <p className="text-[10px] font-semibold text-slate-500">
                                                                {attInfo.monthPresentDays}d this month ({attInfo.monthRate}%)
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-[10px] font-medium text-slate-400 italic">Not on App</span>
                                                    )}
                                                </td>
                                                <td className="py-4 px-6">
                                                    <div className="flex flex-col gap-1.5">
                                                        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition-colors">
                                                            <Mail size={12} className="text-slate-300"/> {emp.personal.email || 'N/A'}
                                                        </div>
                                                        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition-colors">
                                                            <Phone size={12} className="text-slate-300"/> {emp.personal.phone}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-6 text-right">
                                                    <p className="text-sm font-black text-slate-900">₹{(emp.financial.baseSalary + emp.financial.allowance + (emp.financial.incentives || 0)).toLocaleString()}</p>
                                                    <p className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md inline-block mt-1">
                                                        Tax: ₹{emp.financial.tax}
                                                    </p>
                                                </td>
                                                <td className="py-4 px-6 text-center" onClick={(e) => e.stopPropagation()}>
                                                    <div className="inline-flex items-center gap-1">
                                                        {isPast ? (
                                                            <button
                                                                onClick={() => handleOpenStatusModal(emp, 'Active')}
                                                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold"
                                                                title="Reactivate Staff ID"
                                                            >
                                                                Reactivate
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleOpenStatusModal(emp, 'Suspended')}
                                                                className="p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-all"
                                                                title="Suspend or Terminate ID"
                                                            >
                                                                <Ban size={15} />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleViewDetail(emp)}
                                                            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 transition-all"
                                                        >
                                                            <ChevronRight size={18} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Unlinked ShivanshApp Field Staff Notice */}
                {attendanceSummary?.unlinkedAppUsers?.length > 0 && (
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs font-bold text-slate-600">
                            <Smartphone size={16} className="text-emerald-600" />
                            <span>Active on ShivanshApp (Not in Payroll Registry):</span>
                            {attendanceSummary.unlinkedAppUsers.map((u) => (
                                <span key={u.id} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                    {u.name} · {u.mobile} ({u.monthPresentDays}d{u.todayPresent ? ' · Today In' : ''})
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (viewMode === 'add') {
        return (
            <AddEmployeeScreen
                theme={t}
                newEmp={newEmp}
                setNewEmp={setNewEmp}
                onSave={selectedEmp ? handleUpdateEmployee : handleSaveEmployee}
                onClose={() => setViewMode(selectedEmp ? 'detail' : 'list')}
                isEditing={!!selectedEmp}
            />
        );
    }

    // --- 2. VIEW: EMPLOYEE DETAILS ---
    return (
        <div className={`min-h-screen ${t.bg} p-4 sm:p-8 font-sans selection:bg-indigo-100 selection:text-indigo-900`}>
            {renderStatusModal()}
            {/* Custom Delete Modal */}
            {isDeleteModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setIsDeleteModalOpen(false)} />
                    <div className="relative bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-8 duration-300">
                        <div className="p-8 text-center">
                            <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center text-rose-500 mx-auto mb-6 rotate-12">
                                <AlertCircle size={40} />
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Are you sure?</h3>
                            <p className="text-sm font-medium text-slate-500 mb-8 leading-relaxed px-4">
                                You are about to permanently delete <span className="text-slate-900 font-bold underline decoration-rose-200">{deleteConfig.name}</span>. This action cannot be undone.
                            </p>
                            
                            <div className="relative mb-6">
                                <input 
                                    type="text" 
                                    placeholder='Type "okay" to confirm'
                                    value={deleteConfirmInput}
                                    onChange={(e) => setDeleteConfirmInput(e.target.value.toLowerCase())}
                                    className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-2 border-slate-100 focus:border-rose-200 focus:bg-white transition-all text-center font-bold text-slate-900 placeholder:text-slate-300 outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <button 
                                    onClick={() => setIsDeleteModalOpen(false)}
                                    className="px-6 py-4 rounded-2xl text-[11px] font-black text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all uppercase tracking-widest"
                                >
                                    No, Keep it
                                </button>
                                <button 
                                    onClick={executeDeletion}
                                    disabled={deleteConfirmInput !== 'okay'}
                                    className={`px-6 py-4 rounded-2xl text-[11px] font-black text-white shadow-xl transition-all uppercase tracking-widest ${deleteConfirmInput === 'okay' ? 'bg-rose-500 shadow-rose-200 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0' : 'bg-slate-200 cursor-not-allowed grayscale'}`}
                                >
                                    Yes, Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            
            {/* Top Navigation Bar (UNLOCKED / NOT STICKY) */}
            <div className="flex items-center gap-4 bg-white p-3 mb-10 rounded-2xl border border-slate-200/60 shadow-sm mb-2">
                <button 
                    onClick={handleBack}
                    className="p-2.5 rounded-xl bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-all"
                >
                    <ChevronLeft size={18} />
                </button>
                <div className="h-8 w-px bg-slate-200 mx-1"></div>
                <div>
                    <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                        {selectedEmp.personal.firstName} {selectedEmp.personal.lastName}
                    </h1>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{selectedEmp.professional.role}</span>
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        <span className="text-[10px] font-medium text-slate-400">{selectedEmp.professional.location}</span>
                    </div>
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                    {PAST_STATUSES.includes(selectedEmp.professional?.status) ? (
                        <button
                            onClick={() => handleOpenStatusModal(selectedEmp, 'Active')}
                            className="px-4 py-2 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-all flex items-center gap-1.5"
                        >
                            <RotateCcw size={14} /> Reactivate ID
                        </button>
                    ) : (
                        <>
                            <button
                                onClick={() => handleOpenStatusModal(selectedEmp, 'Suspended')}
                                className="px-4 py-2 rounded-xl text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-all flex items-center gap-1.5"
                            >
                                <Ban size={14} /> Suspend
                            </button>
                            <button
                                onClick={() => handleOpenStatusModal(selectedEmp, 'Terminated')}
                                className="px-4 py-2 rounded-xl text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all flex items-center gap-1.5"
                            >
                                <UserX size={14} /> Terminate
                            </button>
                        </>
                    )}
                    <button 
                        onClick={handleDeleteEmployee}
                        className="p-2.5 rounded-xl text-rose-400 hover:bg-rose-50 hover:text-rose-600 transition-all border border-transparent hover:border-rose-100"
                        title="Permanently Delete Record"
                    >
                        <XCircle size={18} />
                    </button>
                    <button 
                        onClick={handleEditProfile}
                        className={`px-5 py-2 rounded-xl text-[11px] font-bold text-white shadow-md hover:shadow-lg transition-all ${t.primary}`}
                    >
                        Edit Profile
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* --- LEFT COLUMN: PROFILE CARD (3 cols) --- */}
                <div className="lg:col-span-4 space-y-6">
                    {/* Hero Profile Card */}
                    <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden h-full flex flex-col">
                        <div className={`h-32 w-full bg-gradient-to-br ${THEME_GRADIENT}`}></div>
                        <div className="px-6 pb-6 text-center -mt-12 relative z-10 flex-1 flex flex-col">
                            <div className="w-24 h-24 mx-auto bg-white p-1 rounded-3xl shadow-xl">
                                <div className={`w-full h-full rounded-2xl flex items-center justify-center text-3xl font-black text-white bg-gradient-to-br ${THEME_GRADIENT}`}>
                                    {selectedEmp.personal.firstName.substring(0, 2).toUpperCase()}
                                </div>
                            </div>
                            <h2 className="text-xl font-bold text-slate-900 mt-4">{selectedEmp.personal.firstName} {selectedEmp.personal.lastName}</h2>
                            <p className="text-xs font-medium text-slate-500 mb-6">{selectedEmp.professional.employeeId}</p>
                            
                            <div className="grid grid-cols-2 gap-3 text-left mb-6">
                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Join Date</p>
                                    <div className="flex items-center gap-2">
                                        <Calendar size={14} className="text-slate-400"/>
                                        <span className="text-xs font-bold text-slate-700">
                                            {new Date(selectedEmp.professional.joinDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </span>
                                    </div>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Rating</p>
                                    <div className="flex items-center gap-2">
                                        <Award size={14} className="text-amber-500"/>
                                        <span className="text-xs font-bold text-slate-700">{selectedEmp.rating || '4.5'} / 5.0</span>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-6 border-t border-slate-100 flex flex-col gap-3 mt-auto">
                                <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                                    <div className="p-2 bg-slate-100 rounded-lg"><Mail size={14}/></div>
                                    {selectedEmp.personal.email || 'N/A'}
                                </div>
                                <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                                    <div className="p-2 bg-slate-100 rounded-lg"><Phone size={14}/></div>
                                    {selectedEmp.personal.phone}
                                </div>
                                <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                                    <div className="p-2 bg-slate-100 rounded-lg"><MapPin size={14}/></div>
                                    {selectedEmp.professional.location}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- RIGHT COLUMN: TABS & DATA (8 cols) --- */}
                <div className="lg:col-span-8 space-y-6">
                    
                    {/* Tab Navigation */}
                    <div className="bg-white p-1.5 rounded-2xl border border-slate-200/60 shadow-sm inline-flex w-full sm:w-auto overflow-x-auto">
                        {[
                            { id: 'dashboard', label: 'Dashboard', icon: TrendingUp },
                            { id: 'sales', label: 'Sales', icon: FileText },
                            { id: 'payroll', label: 'Payroll', icon: CreditCard },
                            { id: 'salary_history', label: 'History', icon: History },
                            { id: 'attendance', label: 'Attendance', icon: Clock },
                            { id: 'docs', label: 'Document', icon: Briefcase }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                                    activeTab === tab.id 
                                    ? `${t.primary} text-white shadow-md` 
                                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                                }`}
                            >
                                <tab.icon size={14} /> {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* --- TAB: DASHBOARD --- */}
                    {activeTab === 'dashboard' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                            {/* Performance Chart */}
                            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">Performance Trend</h3>
                                        <p className="text-[10px] text-slate-500 mt-0.5">Sales vs Revenue (Last 6 Months)</p>
                                    </div>
                                    <div className="flex gap-3">
                                        <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                            <span className={`w-2 h-2 rounded-full ${t.primary}`}></span>
                                            <span className="text-[10px] font-bold text-slate-600">Revenue (L)</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="h-[200px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={realPerformanceData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor={THEME_HEX} stopOpacity={0.2}/>
                                                    <stop offset="95%" stopColor={THEME_HEX} stopOpacity={0}/>
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9"/>
                                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 11, fill:'#94a3b8', fontWeight: 600}} dy={10}/>
                                            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 11, fill:'#94a3b8'}}/>
                                            <Tooltip contentStyle={{borderRadius:'12px', border:'none', boxShadow:'0 10px 15px -3px rgba(0,0,0,0.1)'}}/>
                                            <Area type="monotone" dataKey="revenue" strokeWidth={3} stroke={THEME_HEX} fill="url(#colorRevenue)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Bottom 3-Column Bento Grid (Aligned) */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                
                                {/* 1. Attendance Card */}
                                <div className="bg-white p-5 rounded-[2rem] border border-slate-200/60 shadow-sm flex flex-col justify-between">
                                    <div className="flex justify-between items-center mb-3">
                                        <h3 className="text-xs font-bold text-slate-900">App Attendance (14d)</h3>
                                        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                            {empAttendance?.appLinked ? `${empAttendance.summary?.attendanceRate ?? 0}%` : 'Not Linked'}
                                        </span>
                                    </div>
                                    {empAttendance?.appLinked && empAttendance.recent28 ? (
                                        <div className="grid grid-cols-7 gap-1.5">
                                            {empAttendance.recent28.slice(-14).map((item, i) => (
                                                <div
                                                    key={item.date || i}
                                                    title={`${item.date}: ${item.status}`}
                                                    className={`w-full aspect-square rounded-full ${
                                                        item.status === 'present' || item.status === 'checked_out'
                                                            ? 'bg-emerald-400'
                                                            : 'bg-slate-200'
                                                    }`}
                                                ></div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-[11px] text-slate-400 py-3">
                                            No ShivanshApp attendance linked yet for {selectedEmp.personal?.phone}.
                                        </p>
                                    )}
                                    <button 
                                        onClick={handleViewHistory}
                                        className="w-full mt-3 py-2 rounded-xl text-[10px] font-bold text-slate-500 hover:text-slate-800 border border-dashed border-slate-200 hover:bg-slate-50 transition-colors"
                                    >
                                        View Full History
                                    </button>
                                </div>

                                {/* 2. Monthly Goal */}
                                <div className="bg-indigo-50/50 p-5 rounded-[2rem] border border-indigo-100 flex flex-col justify-between">
                                    <div className="flex justify-between items-start">
                                        <div className="p-2 bg-white rounded-xl text-indigo-600 shadow-sm"><Target size={18}/></div>
                                        <span className="text-[9px] font-bold text-indigo-400">Target</span>
                                    </div>
                                    <div>
                                        <p className="text-3xl font-black text-indigo-900">{ytdSales.count}<span className="text-lg text-indigo-400">/15</span></p>
                                        <p className="text-[10px] font-bold text-indigo-600">Total Vehicles Sold</p>
                                    </div>
                                </div>

                                {/* 3. Earnings */}
                                <div className="bg-emerald-50/50 p-5 rounded-[2rem] border border-emerald-100 flex flex-col justify-between">
                                    <div className="flex justify-between items-start">
                                        <div className="p-2 bg-white rounded-xl text-emerald-600 shadow-sm"><Wallet size={18}/></div>
                                        <span className="text-[9px] font-bold text-emerald-400">Comm.</span>
                                    </div>
                                    <div>
                                        <p className="text-3xl font-black text-emerald-900">₹ {ytdSales.commission.toLocaleString()}</p>
                                        <p className="text-[10px] font-bold text-emerald-600">Total YTD Commission</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- TAB: ATTENDANCE HISTORY --- */}
                    {activeTab === 'attendance' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                            
                            {/* App Sync Banner */}
                            <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                                empAttendance?.appLinked
                                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                            }`}>
                                <div className="flex items-center gap-3">
                                    <Smartphone size={18} />
                                    <div className="text-xs">
                                        {empAttendance?.appLinked ? (
                                            <>
                                                <span className="font-bold">Synced with ShivanshApp</span>
                                                <span className="opacity-75 ml-2">
                                                    Code: {empAttendance.appUser?.employee_code} • Mobile: {empAttendance.appUser?.mobile}
                                                    {empAttendance.appUser?.device_name ? ` • ${empAttendance.appUser.device_name}` : ''}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="font-bold">App Account Not Matched</span>
                                                <span className="opacity-75 ml-2">
                                                    Matches automatically when phone ({selectedEmp.personal?.phone}) or full name exists in ShivanshApp.
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/80">
                                    {loadingAtt ? 'Syncing...' : `Rate: ${empAttendance?.summary?.attendanceRate ?? 0}%`}
                                </span>
                            </div>

                            {/* Calendar / Summary Stats */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                                    <p className="text-[10px] font-bold text-emerald-600 uppercase">Present Days</p>
                                    <p className="text-2xl font-black text-emerald-900 mt-1">{empAttendance?.summary?.presentDays ?? 0}</p>
                                </div>
                                <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                                    <p className="text-[10px] font-bold text-indigo-600 uppercase">Checked Out</p>
                                    <p className="text-2xl font-black text-indigo-900 mt-1">{empAttendance?.summary?.checkedOutDays ?? 0}</p>
                                </div>
                                <div className="bg-rose-50 p-4 rounded-2xl border border-rose-100">
                                    <p className="text-[10px] font-bold text-rose-600 uppercase">Absent (Elapsed)</p>
                                    <p className="text-2xl font-black text-rose-900 mt-1">{empAttendance?.summary?.absentDays ?? 0}</p>
                                </div>
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">Avg. Hrs / Mode</p>
                                    <p className="text-2xl font-black text-slate-800 mt-1">{empAttendance?.summary?.avgHours ?? '0.0'}</p>
                                </div>
                            </div>

                            {/* Detailed Log Table */}
                            <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-sm overflow-hidden">
                                <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                                    <h3 className="text-sm font-bold text-slate-900">{formatMonthLabel(attMonth)}</h3>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setAttMonth((m) => shiftMonthStr(m, -1))}
                                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500"
                                        >
                                            <ChevronLeft size={16}/>
                                        </button>
                                        <button
                                            onClick={() => setAttMonth((m) => shiftMonthStr(m, 1))}
                                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500"
                                        >
                                            <ChevronRight size={16}/>
                                        </button>
                                    </div>
                                </div>
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50/50">
                                        <tr>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase">Date</th>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase">Hub / Zone</th>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase text-center">Status</th>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase">Check In</th>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase">Check Out</th>
                                            <th className="py-3 px-5 text-[9px] font-bold text-slate-400 uppercase text-right">Work Hours</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {!empAttendance?.records?.length ? (
                                            <tr>
                                                <td colSpan="6" className="py-14 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                                                    No ShivanshApp attendance check-ins found for {formatMonthLabel(attMonth)}
                                                </td>
                                            </tr>
                                        ) : (
                                            empAttendance.records.map((day, idx) => (
                                                <tr key={day.id || idx} className="hover:bg-slate-50/30 transition-colors">
                                                    <td className="py-3 px-5 text-xs font-bold text-slate-700 font-mono">{day.attendanceDate}</td>
                                                    <td className="py-3 px-5 text-xs font-medium text-slate-600">
                                                        {day.hubName}
                                                        {day.distanceMeters !== null && <span className="text-[10px] text-slate-400 ml-1">({day.distanceMeters}m)</span>}
                                                    </td>
                                                    <td className="py-3 px-5 text-center">
                                                        <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                                                            day.status === 'Checked Out' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
                                                        }`}>
                                                            {day.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-5 text-xs font-medium text-slate-600">
                                                        <span className="flex items-center gap-1.5"><LogIn size={12} className="text-slate-400"/> {day.checkInTime}</span>
                                                    </td>
                                                    <td className="py-3 px-5 text-xs font-medium text-slate-600">
                                                        <span className="flex items-center gap-1.5"><LogOut size={12} className="text-slate-400"/> {day.checkOutTime}</span>
                                                    </td>
                                                    <td className="py-3 px-5 text-xs font-bold text-slate-800 text-right font-mono">
                                                        {day.hours}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* --- TAB: SALES LOG --- */}
                    {activeTab === 'sales' && (
                        <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Commission History</h3>
                                    <p className="text-[10px] text-slate-500 mt-0.5">Track all sales and incentives</p>
                                </div>
                                <button className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                                    <Download size={14}/> Export
                                </button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 border-b border-slate-100">
                                        <tr>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Invoice</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Product</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-right">Sale Value</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-right">Commission</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {isLoadingSales ? (
                                            <tr>
                                                <td colSpan="5" className="py-16 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                                                    Loading Sales History...
                                                </td>
                                            </tr>
                                        ) : staffSales.length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="py-20 text-center opacity-30">
                                                    <div className="flex flex-col items-center gap-2">
                                                        <FileText size={40} />
                                                        <p className="text-xs font-bold uppercase tracking-widest">No Sales Found</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            staffSales.map((sale, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="py-4 px-6">
                                                        <p className="text-xs font-bold text-slate-700 font-mono">#{sale.agreementId}</p>
                                                        <p className="text-[10px] text-slate-400 mt-0.5">{new Date(sale.payment?.date || sale.createdAt).toLocaleDateString()}</p>
                                                    </td>
                                                    <td className="py-4 px-6">
                                                        <p className="text-xs font-bold text-slate-900">{sale.model?.name || 'Unit Sale'}</p>
                                                        <p className="text-[10px] text-slate-500">Cust: {sale.customerId?.personal?.firstName} {sale.customerId?.personal?.lastName}</p>
                                                    </td>
                                                    <td className="py-4 px-6 text-xs font-bold text-slate-600 text-right">₹{sale.model?.onRoadPrice || '0'}</td>
                                                    <td className="py-4 px-6 text-right">
                                                        <p className="text-xs font-black text-emerald-600">₹{sale.dse?.dseCommission || '0'}</p>
                                                    </td>
                                                    <td className="py-4 px-6 text-center">
                                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide border ${
                                                            'bg-emerald-50 text-emerald-600 border-emerald-100'
                                                        }`}>
                                                            <CheckCircle2 size={10}/> Paid
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* --- TAB: PAYROLL --- */}
                    {activeTab === 'payroll' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                            
                            {/* Date Selector for Payroll */}
                            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className={`p-3 rounded-2xl ${t.primary} text-white shadow-lg`}>
                                        <Calendar size={20}/>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-slate-900">Period Selection</h3>
                                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Select month to process</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                                    <button
                                        onClick={handleSyncPayrollDaysFromApp}
                                        disabled={syncingPayrollDays}
                                        className="px-3.5 py-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                                    >
                                        <Smartphone size={14} className={syncingPayrollDays ? 'animate-spin' : ''} />
                                        {syncingPayrollDays ? 'Syncing...' : 'Sync App Present Days'}
                                    </button>
                                    <select 
                                        value={selectedMonth} 
                                        onChange={(e) => { setSelectedMonth(e.target.value); setSelectedDates([]); }}
                                        className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-slate-100"
                                    >
                                        {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                    <select 
                                        value={selectedYear} 
                                        onChange={(e) => { setSelectedYear(Number(e.target.value)); setSelectedDates([]); }}
                                        className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-slate-100"
                                    >
                                        {[selectedYear - 1, selectedYear, selectedYear + 1].filter((v, i, a) => a.indexOf(v) === i).map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            
                            <PayrollCalendar 
                                month={selectedMonth} 
                                year={selectedYear} 
                                selectedDates={selectedDates} 
                                onSelectDate={setSelectedDates} 
                                theme={t} 
                            />

                            {/* Digital Salary Slip */}
                            <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden shadow-2xl">
                                <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-white/5 rounded-full blur-3xl -mr-32 -mt-32"></div>
                                <div className="relative z-10">
                                    <div className="flex justify-between items-start mb-8">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">
                                                Total Payable ({selectedMonth} {selectedDates.length > 0 ? `- ${selectedDates.length} Days` : ''})
                                            </p>
                                            <h2 className="text-5xl font-black tracking-tight">
                                                ₹ {(() => {
                                                    const monthIdx = new Date(`${selectedMonth} 1, 2000`).getMonth();
                                                    const tDays = new Date(selectedYear, monthIdx + 1, 0).getDate();
                                                    const proBase = selectedDates.length > 0 ? (selectedEmp.financial.baseSalary / tDays) * selectedDates.length : selectedEmp.financial.baseSalary;
                                                    const proAllow = selectedDates.length > 0 ? (selectedEmp.financial.allowance / tDays) * selectedDates.length : selectedEmp.financial.allowance;
                                                    const tot = proBase + proAllow + (selectedEmp.financial.incentives || 0) + monthlySales.commission - selectedEmp.financial.tax + Number(otherAmount);
                                                    return Math.round(tot).toLocaleString();
                                                })()}
                                            </h2>
                                        </div>
                                        <div className="text-right">
                                            <div className="inline-block p-3 bg-white/10 rounded-2xl backdrop-blur-md border border-white/10">
                                                <Building2 size={24} className="text-emerald-400"/>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 p-6 bg-white/5 rounded-3xl border border-white/5 backdrop-blur-sm">
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Base Salary</p>
                                            <p className="text-lg font-bold">
                                                ₹ {(() => {
                                                    const monthIdx = new Date(`${selectedMonth} 1, 2000`).getMonth();
                                                    const tDays = new Date(selectedYear, monthIdx + 1, 0).getDate();
                                                    return selectedDates.length > 0 ? Math.round((selectedEmp.financial.baseSalary / tDays) * selectedDates.length).toLocaleString() : selectedEmp.financial.baseSalary.toLocaleString();
                                                })()}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Allowances</p>
                                            <p className="text-lg font-bold">
                                                ₹ {(() => {
                                                    const monthIdx = new Date(`${selectedMonth} 1, 2000`).getMonth();
                                                    const tDays = new Date(selectedYear, monthIdx + 1, 0).getDate();
                                                    return selectedDates.length > 0 ? Math.round((selectedEmp.financial.allowance / tDays) * selectedDates.length).toLocaleString() : selectedEmp.financial.allowance.toLocaleString();
                                                })()}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Sales Comm.</p>
                                            <p className="text-lg font-bold text-emerald-400">+ ₹ {monthlySales.commission}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Incentives</p>
                                            <p className="text-lg font-bold text-emerald-400">+ ₹ {selectedEmp.financial.incentives || 0}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Tax / TDS</p>
                                            <p className="text-lg font-bold text-rose-400">- ₹ {selectedEmp.financial.tax}</p>
                                        </div>
                                    </div>

                                    <div className="mt-8 flex gap-4">
                                        <button 
                                            onClick={handleProcessPayroll}
                                            disabled={isProcessing}
                                            className="flex-1 py-3 bg-white text-slate-900 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors shadow-lg flex items-center justify-center gap-2"
                                        >
                                            {isProcessing ? <Zap size={14} className="animate-spin" /> : <CreditCard size={14}/>} 
                                            {isProcessing ? 'Processing...' : 'Process Payment'}
                                        </button>
                                        <button className="px-6 py-3 bg-white/10 text-white rounded-xl text-xs font-bold hover:bg-white/20 transition-colors border border-white/10 flex items-center gap-2">
                                            <Download size={14}/> Slip
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Adjustment Manager */}
                            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm">
                                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                                    <Zap size={14} className="text-amber-500 fill-current"/> Add Bonus / Deduction
                                </h3>
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <div className="flex-1 relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                                        <input 
                                            type="number" 
                                            value={otherAmount}
                                            onChange={(e) => setOtherAmount(e.target.value)}
                                            placeholder="Amount" 
                                            className="w-full pl-8 pr-4 py-3 bg-slate-50 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-slate-100 outline-none"
                                        />
                                    </div>
                                    <input 
                                        type="text" 
                                        value={payRemark}
                                        onChange={(e) => setPayRemark(e.target.value)}
                                        placeholder="Reason (e.g. Festival Bonus)" 
                                        className="flex-[2] px-4 py-3 bg-slate-50 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-slate-100 outline-none"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- TAB: SALARY HISTORY --- */}
                    {activeTab === 'salary_history' && (
                        <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                             <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Payment Ledger</h3>
                                    <p className="text-[10px] text-slate-500 mt-0.5">Summary of all historical payments</p>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 border-b border-slate-100">
                                        <tr>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Payment ID</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Month/Year</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-right">Net Amount</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center">Status</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-right">Date</th>
                                            <th className="py-3 px-6 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {salaryHistory.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" className="py-20 text-center">
                                                    <div className="flex flex-col items-center gap-2 opacity-30">
                                                        <History size={40} />
                                                        <p className="text-xs font-bold uppercase tracking-[0.2em]">No history found</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            salaryHistory.map((rec) => (
                                                <tr key={rec._id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="py-4 px-6">
                                                        <p className="text-xs font-bold text-slate-700 font-mono">#{rec._id.substring(rec._id.length-6).toUpperCase()}</p>
                                                        {rec.remark && <p className="text-[9px] text-indigo-500 font-black uppercase mt-1">Note: {rec.remark}</p>}
                                                    </td>
                                                    <td className="py-4 px-6">
                                                        <p className="text-xs font-bold text-slate-900">{rec.month} {rec.year}</p>
                                                        {rec.otherAmount !== 0 && (
                                                            <p className={`text-[9px] font-bold mt-1 ${rec.otherAmount > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                                                {rec.otherAmount > 0 ? '+' : ''}₹{rec.otherAmount} Adjustment
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="py-4 px-6 text-xs font-black text-slate-700 text-right">₹{rec.totalPayable.toLocaleString()}</td>
                                                    <td className="py-4 px-6 text-center">
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide bg-emerald-50 text-emerald-600 border border-emerald-100">
                                                            <CheckCircle2 size={10}/> Paid
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-6 text-right">
                                                        <p className="text-[10px] font-bold text-slate-400">{new Date(rec.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                                                    </td>
                                                    <td className="py-4 px-6 text-center">
                                                        <button 
                                                            onClick={() => handleDeletePayroll(rec._id)}
                                                            className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                                                        >
                                                            <XCircle size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* --- TAB: DOCUMENTS --- */}
                    {activeTab === 'docs' && (
                        <div className="bg-white p-8 rounded-[2rem] border border-slate-200/60 shadow-sm text-center min-h-[400px] flex flex-col items-center justify-center animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="p-4 bg-slate-50 rounded-full mb-4">
                                <Shield size={32} className="text-slate-300"/>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900">Employee Documents</h3>
                            <p className="text-xs text-slate-500 mt-2 max-w-xs">Securely store ID proofs, contracts, and other confidential files here.</p>
                            <button className={`mt-6 px-6 py-2.5 rounded-xl text-xs font-bold text-white shadow-md ${t.primary}`}>
                                Upload New Document
                            </button>
                        </div>
                    )}

                </div>
            </div>

            {/* Success Animation Overlay (Global for Detail View) */}
            {showSuccess && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-2xl animate-in fade-in duration-500">
                    <div className="bg-white rounded-[3rem] p-12 text-center shadow-2xl max-w-sm w-full animate-in zoom-in-95 curve-spring duration-700">
                        <div className="relative mb-10">
                            <div className={`h-28 w-28 mx-auto rounded-full ${t.primary} flex items-center justify-center text-white shadow-2xl animate-bounce-subtle`}>
                                <CheckCircle2 size={56} className="animate-pulse" />
                            </div>
                            {/* Decorative Sparkles */}
                            <div className="absolute -top-4 -right-4 h-8 w-8 bg-amber-400 rounded-full blur-xl opacity-40 animate-ping"></div>
                            <div className="absolute -bottom-4 -left-4 h-10 w-10 bg-indigo-400 rounded-full blur-xl opacity-40 animate-pulse"></div>
                        </div>
                        <h2 className="text-3xl font-black text-slate-900 tracking-tighter mb-3 leading-none">Payroll Processed</h2>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-8">Generated Successfully</p>
                        <div className="h-1.5 w-48 mx-auto bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${t.primary} animate-progress-loading`}></div>
                        </div>
                        <p className="mt-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Redirecting to History...</p>
                    </div>
                </div>
            )}
        </div>
    );
};

const EmployeeInput = ({ label, name, value, onChange, placeholder, type = "text", prefix }) => (
    <div className="space-y-1.5 group">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
        <div className="relative">
            {prefix && <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-300">{prefix}</span>}
            <input 
                name={name}
                value={value} 
                onChange={onChange} 
                type={type}
                placeholder={placeholder} 
                className={`w-full ${prefix ? 'pl-8' : 'px-4'} py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:border-slate-200 focus:ring-4 focus:ring-slate-100 outline-none transition-all`} 
            />
        </div>
    </div>
);

// --- Add Employee Screen Component (Full-page redesigned) ---
const AddEmployeeScreen = ({ theme: t, newEmp, setNewEmp, onSave, onClose, isEditing }) => {
    const handlePersonalChange = (e) => {
        const { name, value } = e.target;
        setNewEmp(prev => ({ ...prev, personal: { ...prev.personal, [name]: value } }));
    };

    const handleProfessionalChange = (e) => {
        const { name, value } = e.target;
        setNewEmp(prev => ({ ...prev, professional: { ...prev.professional, [name]: value } }));
    };

    const handleFinancialChange = (e) => {
        const { name, value } = e.target;
        setNewEmp(prev => ({ ...prev, financial: { ...prev.financial, [name]: Number(value) } }));
    };

    const THEME_ACCENT = t.primary.includes('emerald') ? 'bg-emerald-500' : 
                         t.primary.includes('blue') ? 'bg-blue-500' : 
                         t.primary.includes('rose') ? 'bg-rose-500' : 'bg-slate-700';

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col h-full bg-slate-50/20">
            {/* 1. TOP ACTION BAR */}
            <div className="flex items-center justify-between mb-8 shrink-0">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                        {isEditing ? 'Edit Employee Profile' : 'Register New Staff'}
                    </h1>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                        {isEditing ? 'Update personnel and financial information' : 'Onboard a new member to your dealership workforce'}
                    </p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={onClose}
                        className="group flex items-center gap-3 text-[11px] font-black text-slate-400 hover:text-slate-900 transition-all uppercase tracking-widest"
                    >
                        <div className="p-2 rounded-xl bg-white border border-slate-200 group-hover:bg-slate-50 transition-all shrink-0 shadow-sm">
                            <ChevronLeft size={16} />
                        </div>
                        <span>Cancel & Exit</span>
                    </button>
                    <button 
                        onClick={onSave}
                        className={`px-8 py-3 rounded-2xl text-xs font-bold text-white shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all uppercase tracking-widest ${t.primary}`}
                    >
                        {isEditing ? 'Update Profile' : 'Complete Registration'}
                    </button>
                </div>
            </div>

            {/* 2. MAIN SPLIT CONTAINER */}
            <div className="flex-1 bg-white border border-slate-200 rounded-[2.5rem] shadow-[0_12px_44px_-16px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col md:flex-row items-stretch min-h-[600px]">
                
                {/* LEFT SIDEBAR */}
                <div className={`w-full md:w-[320px] ${THEME_ACCENT} relative p-10 flex flex-col shrink-0 overflow-hidden`}>
                    {/* Pattern Background */}
                    <div className="absolute inset-0 opacity-[0.08] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/10 to-transparent"></div>
                    
                    <div className="relative z-10 flex flex-col h-full">
                        <div className="mb-10">
                            <div className="h-14 w-14 bg-white/20 backdrop-blur-xl rounded-[1.25rem] flex items-center justify-center border border-white/30 shadow-2xl mb-6">
                                <Users size={28} className="text-white" />
                            </div>
                            <h1 className="text-3xl font-black text-white tracking-tighter mb-2 leading-tight">Staff Onboarding</h1>
                            <p className="text-white/70 text-[10px] font-black leading-relaxed uppercase tracking-widest">Employee Registry v4.0</p>
                        </div>

                        {/* Visual Steps */}
                        <div className="space-y-8 mt-4">
                            <div className="flex items-center gap-4 group">
                                <div className="h-8 w-8 rounded-full bg-white text-emerald-600 flex items-center justify-center font-black text-xs shadow-lg">1</div>
                                <span className="text-white text-xs font-black uppercase tracking-widest">Identity</span>
                            </div>
                            <div className="flex items-center gap-4 group opacity-50">
                                <div className="h-8 w-8 rounded-full border-2 border-white/40 text-white flex items-center justify-center font-black text-xs">2</div>
                                <span className="text-white text-xs font-black uppercase tracking-widest">Work Role</span>
                            </div>
                            <div className="flex items-center gap-4 group opacity-50">
                                <div className="h-8 w-8 rounded-full border-2 border-white/40 text-white flex items-center justify-center font-black text-xs">3</div>
                                <span className="text-white text-xs font-black uppercase tracking-widest">Salary Basis</span>
                            </div>
                        </div>

                        <div className="mt-auto pt-10">
                            <div className="p-5 bg-white/10 backdrop-blur-md rounded-[1.5rem] border border-white/10 shadow-inner">
                                <p className="text-[9px] text-white/40 font-black uppercase tracking-widest mb-2">Note</p>
                                <p className="text-[11px] text-white font-bold leading-relaxed opacity-90">Verify all financial records before finalizing.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* RIGHT FORM AREA */}
                <div className="flex-1 bg-slate-50/30 overflow-y-auto custom-scrollbar p-10 md:p-14">
                    <div className="max-w-3xl mx-auto space-y-12">
                        {/* FORM SECTIONS (REUSED FROM PREVIOUS DESIGN) */}
                        <div className="space-y-6">
                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-3 px-1">
                                <div className={`h-1.5 w-1.5 rounded-full ${t.primary}`}></div> Personal Profile
                            </h3>
                            <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/40 grid grid-cols-1 md:grid-cols-2 gap-6 relative overflow-hidden group hover:border-slate-200 transition-all">
                                <div className="grid grid-cols-2 gap-4">
                                    <EmployeeInput label="First Name" name="firstName" value={newEmp.personal.firstName} onChange={handlePersonalChange} placeholder="John" />
                                    <EmployeeInput label="Last Name" name="lastName" value={newEmp.personal.lastName} onChange={handlePersonalChange} placeholder="Doe" />
                                </div>
                                <EmployeeInput label="Email Address" name="email" value={newEmp.personal.email} onChange={handlePersonalChange} placeholder="john.doe@rajhans.com" />
                                <EmployeeInput label="Phone Number" name="phone" value={newEmp.personal.phone} onChange={handlePersonalChange} placeholder="+91 00000 00000" />
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Blood Group</label>
                                    <select 
                                        name="bloodGroup" 
                                        value={newEmp.personal.bloodGroup} 
                                        onChange={handlePersonalChange}
                                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-slate-200 focus:ring-4 focus:ring-slate-100 transition-all appearance-none cursor-pointer"
                                    >
                                        <option value="">Select</option>
                                        <option value="A+">A+</option><option value="B+">B+</option><option value="O+">O+</option><option value="AB+">AB+</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-3 px-1">
                                <div className={`h-1.5 w-1.5 rounded-full ${t.primary}`}></div> Work Contract
                            </h3>
                            <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/40 grid grid-cols-1 md:grid-cols-2 gap-6 transition-all hover:border-slate-200">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Role / Designation</label>
                                    <select 
                                        name="role" 
                                        value={newEmp.professional.role} 
                                        onChange={handleProfessionalChange}
                                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-slate-200 focus:ring-4 focus:ring-slate-100 transition-all"
                                    >
                                        <option value="DSE">DSE (Sales)</option>
                                        <option value="Manager">Manager</option>
                                        <option value="Mechanic">Mechanic</option>
                                        <option value="Helper">Helper</option>
                                    </select>
                                </div>
                                <EmployeeInput label="Work Location" name="location" value={newEmp.professional.location} onChange={handleProfessionalChange} placeholder="Showroom / Branch" />
                                <EmployeeInput label="Joining Date" name="joinDate" type="date" value={newEmp.professional.joinDate} onChange={handleProfessionalChange} />
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Employment Status</label>
                                    <select 
                                        name="status" 
                                        value={newEmp.professional.status} 
                                        onChange={handleProfessionalChange}
                                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-slate-200 focus:ring-4 focus:ring-slate-100 transition-all"
                                    >
                                        <option value="Probation">Probation</option>
                                        <option value="Active">Active</option>
                                        <option value="On Leave">On Leave</option>
                                        <option value="Suspended">Suspended (Past/Inactive)</option>
                                        <option value="Terminated">Terminated (Past/Inactive)</option>
                                        <option value="Left">Left (Past/Inactive)</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-3 px-1">
                                <div className={`h-1.5 w-1.5 rounded-full ${t.primary}`}></div> Salary Basis
                            </h3>
                            <div className="bg-slate-900 p-8 rounded-[2rem] border border-white/5 shadow-2xl grid grid-cols-1 md:grid-cols-3 gap-6 group/finance transition-all hover:border-white/10">
                                <EmployeeInput label="Base Salary" name="baseSalary" value={newEmp.financial.baseSalary} onChange={handleFinancialChange} prefix="₹" type="number" />
                                <EmployeeInput label="Allowances" name="allowance" value={newEmp.financial.allowance} onChange={handleFinancialChange} prefix="₹" type="number" />
                                <EmployeeInput label="TDS / Tax" name="tax" value={newEmp.financial.tax} onChange={handleFinancialChange} prefix="₹" type="number" />
                                
                                <div className="md:col-span-3 pt-6 border-t border-white/5 flex items-center justify-between">
                                    <div>
                                        <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Monthly Cost to Company (Est.)</p>
                                        <p className="text-4xl font-black text-white tracking-tighter">
                                            ₹ {(newEmp.financial.baseSalary + newEmp.financial.allowance).toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="p-4 bg-white/5 rounded-2xl backdrop-blur-md border border-white/5 hidden sm:block">
                                        <Wallet size={24} className="text-emerald-400" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- Helper Component for Circular Progress ---
const CircularProgress = ({ percentage, size, stroke }) => {
    const radius = (size - stroke) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="transform -rotate-90">
                <circle
                    stroke="currentColor"
                    strokeWidth={stroke}
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                    className="text-white/20"
                />
                <circle
                    stroke="currentColor"
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                    className="text-white transition-all duration-1000 ease-out"
                />
            </svg>
            <span className="absolute text-[10px] font-bold text-white">{percentage}%</span>
        </div>
    );
};

export default Employee;