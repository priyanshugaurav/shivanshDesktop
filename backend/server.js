const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

dotenv.config();

// --- Inline User Model (avoids relative path issues in serverless) ---
const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
});
const User = mongoose.models.User || mongoose.model('User', userSchema);

const app = express();
const frontendPath = path.join(__dirname, '../frontend/dist');


// --- CORS: allow env-configured origin (or any in dev) ---
const allowedOrigin = process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.trim() : true;
app.use(cors({
  origin: allowedOrigin,

  credentials: true,
}));
app.use(express.json());

// --- Maintenance / Paused Mode ---
const IS_SITE_PAUSED = false;
app.use((req, res, next) => {
  if (IS_SITE_PAUSED && req.query.preview !== 'true') {
    return res.status(402).json({
      error: 'Site Paused',
      message: 'Free limit exceeded'
    });
  }
  next();
});

// --- Serverless-safe MongoDB connection (cached promise) ---
let cachedPromise = null;
mongoose.set('bufferCommands', false); // Fail fast instead of hanging on Vercel
const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!cachedPromise) {
    const uri = (process.env.MONGO_URI || '').trim();
    console.log('Attempting MongoDB connection... URI length:', uri.length);
    cachedPromise = mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
      .then((conn) => {
        console.log('✅ MongoDB connected');
        return conn;
      })
      .catch((err) => {
        cachedPromise = null;
        console.error('❌ MongoDB Connection Error Details:', err.message);
        throw err;
      });
  }
  return cachedPromise;
};
// Do not blindly swallow the error. If it fails, API routes will handle it.
connectDB().catch(err => console.error('Initial DB Connect failed:', err.message));

// --- VERY IMPORTANT for Vercel Serverless: Await DB Connection on Every Request ---
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Database middleware error:', err.message);
    res.status(500).json({ error: 'Database Connection Failed', message: err.message });
  }
});



// ==========================================
//  SCHEMAS
// ==========================================

// 1. Customer Schema (CRM)
const CustomerSchema = new mongoose.Schema({
  generatedId: { type: String, required: true, unique: true },
  personal: {
    title: String,
    firstName: String,
    lastName: String,
    fatherName: String,
    mobile: String,
    email: String,
  },
  address: {
    village: String,
    district: String,
    postOffice: String,
    policeStation: String,
    pincode: String,
  },
  pipeline: {
    created: { type: Boolean, default: true },
    challan: { type: Boolean, default: false },
    agreement: { type: Boolean, default: false },
  },
  createdAt: { type: Date, default: Date.now }
});
const Customer = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);

// 2. Challan Schema
const ChallanSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  details: {
    challanNo: String,
    challanDate: Date,
    model: String,
    dto: String,
    make: String,
    color: String,
    variant: String,
    voltage: String,
  },
  registration: {
    productNo: String,
    bookNo: String,
    keyNo: String,
    batteryNo: String,
    batteryCompany: String,
    chargerNo: String,
    chargerCompany: String,
  },
  engine: {
    frameNo: String,
    engineNo: String,
    cylinderNo: String,
    motorNo: String,
  },
  ids: {
    aadhar: String,
    pan: String,
  },
  checklist: [String],
  deductedStockId: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleStock', default: null },
  deductedMatchType: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});
const Challan = mongoose.models.Challan || mongoose.model('Challan', ChallanSchema);

// 3. Agreement Schema
const AgreementSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  agreementId: String,
  agreementType: { type: String, default: 'NORMAL' },
  model: {
    name: String,
    exShowroom: String,
    insurance: String,
    rto: String,
    permit: String,
    registration: String,
    discount: String,
    onRoadPrice: String,
    landingPrice: String,
    sellingPrice: String
  },
  loan: {
    bankName: String,
    amount: String,
    processingFee: String
  },
  dto: {
    place: String,
    registration: String,
    onlinePayment: String,
    permit: String,
    total: String
  },
  broker: {
    name: String,
    phone: String,
    village: String,
    amount: String
  },
  payment: {
    downPaymentAuto: String,
    downPayment: String,
    discount: String,
    paidAmount: String,
    type: { type: String },
    date: Date,
    dues: String,
    netDues: String
  },
  other: {
    amount: String,
    remark: String
  },
  dse: {
    name: String,
    commission: String,
    dseCommission: String,
    netProfit: String,
    tds: String,
    finalNetProfit: String
  },
  magadhMargin: String,
  registrationNo: String,
  permitNo: String,
  permitDate: Date,
  createdAt: { type: Date, default: Date.now }
});
const Agreement = mongoose.models.Agreement || mongoose.model('Agreement', AgreementSchema);

// 5. COLLECTION SCHEMA (For Installments)
const CollectionSchema = new mongoose.Schema({
  agreementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agreement', required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  amount: { type: Number, required: true },
  method: { type: String, enum: ['Cash', 'UPI', 'Cheque', 'Bank Transfer'], default: 'Cash' },
  date: { type: Date, default: Date.now },
  ledgerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger' }
});
const Collection = mongoose.models.Collection || mongoose.model('Collection', CollectionSchema);

// 6. EMPLOYEE SCHEMA (For Staff & Payroll)
const EmployeeSchema = new mongoose.Schema({
  personal: {
    firstName: String,
    lastName: String,
    phone: String,
    email: String,
    dob: String,
    bloodGroup: String,
    address: String
  },
  professional: {
    employeeId: { type: String, unique: true },
    role: { type: String, default: 'DSE' },
    status: {
      type: String,
      enum: ['Active', 'On Leave', 'Probation', 'Suspended', 'Terminated', 'Left'],
      default: 'Probation'
    },
    statusReason: { type: String, default: '' },
    statusChangedAt: { type: Date },
    suspendedAt: { type: Date },
    terminatedAt: { type: Date },
    appUserId: { type: Number, default: null },
    location: { type: String, default: 'Showroom' },
    joinDate: { type: Date, default: Date.now },
  },
  financial: {
    baseSalary: { type: Number, default: 0 },
    allowance: { type: Number, default: 0 },
    incentives: { type: Number, default: 0 },
    tax: { type: Number, default: 0 }
  },
  createdAt: { type: Date, default: Date.now }
});
const Employee = mongoose.models.Employee || mongoose.model('Employee', EmployeeSchema);

// 6.5 SALARY RECORD SCHEMA (Monthly Payments)
const SalaryRecordSchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  month: { type: String, required: true }, // e.g: "March"
  year: { type: Number, required: true },  // e.g: 2026
  baseSalary: Number,
  allowance: Number,
  incentives: Number,
  tax: Number,
  otherAmount: { type: Number, default: 0 },
  remark: { type: String, default: '' },
  totalPayable: Number,
  payableDays: { type: Number, default: 30 },
  totalDaysInMonth: { type: Number, default: 30 },
  selectedDates: [{ type: String }],
  paymentDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['Paid', 'Pending', 'Adjusted'], default: 'Paid' },
  createdAt: { type: Date, default: Date.now }
});
const SalaryRecord = mongoose.models.SalaryRecord || mongoose.model('SalaryRecord', SalaryRecordSchema);

// 6.7 EXPENSE SCHEMA
const ExpenseSchema = new mongoose.Schema({
  id: String, // Auto-generated ID (e.g., EXP-001)
  category: { type: String, required: true },
  description: String,
  amount: { type: Number, required: true },
  date: { type: Number, required: true }, // Day of month (1-31)
  month: { type: String, required: true },
  year: { type: Number, required: true },
  status: { type: String, default: 'Paid' },
  type: { type: String, enum: ['Manual', 'Payroll'], default: 'Manual' },
  createdAt: { type: Date, default: Date.now }
});
const Expense = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);

// 6.7.1 PARTY SCHEMA (For Ledger)
const PartySchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String },
  type: { type: String, enum: ['Customer', 'Supplier', 'Financier', 'Expense'], required: true },
  openingBalance: { type: Number, default: 0 },
  balanceType: { type: String, enum: ['Receivable', 'Payable'], default: 'Receivable' },
  createdAt: { type: Date, default: Date.now }
});
const Party = mongoose.models.Party || mongoose.model('Party', PartySchema);

// 6.8 LEDGER SCHEMA (Business Transactions)
const LedgerSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  description: { type: String, required: true },
  category: { type: String, default: 'General' },
  type: { type: String, enum: ['Credit', 'Debit'], required: true },
  transactionPurpose: { type: String, enum: ['Payment Received', 'Payment Made', 'Credit Invoice', 'Credit Bill'], required: true },
  amount: { type: Number, required: true },
  balance: { type: Number, required: true }, // Running balance of the entire ledger book
  partyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Party' },
  partyName: { type: String, default: '' },
  paymentMethod: { type: String, default: 'Cash' },
  createdAt: { type: Date, default: Date.now }
});
const Ledger = mongoose.models.Ledger || mongoose.model('Ledger', LedgerSchema);

// 7. NEW INVENTORY SCHEMAS (Two-Tier)

// Tier 1: Vehicle Model (Catalog Name)
const VehicleModelSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true }, // e.g., "Rajhans Star"
  type: { type: String, default: 'E-Rickshaw' },
  brand: { type: String, enum: ['EV', 'BAJAJ'], default: 'EV' },
  createdAt: { type: Date, default: Date.now }
});
const VehicleModel = mongoose.models.VehicleModel || mongoose.model('VehicleModel', VehicleModelSchema);

// Tier 2: Vehicle Stock (Individual Physical Units)
const VehicleStockSchema = new mongoose.Schema({
  modelId: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleModel', required: true },

  // Configuration
  variant: { type: String, enum: ['Lead Acid', 'Lithium Ion'], required: true },
  voltage: { type: String, trim: true, default: '' },
  color: { type: String, default: 'Red' },

  // Technical Identifiers
  chassisNo: { type: String, required: true, unique: true, trim: true },
  motorNo: { type: String, trim: true, default: '' },
  batteryNo: { type: String, trim: true, default: '' },
  batteryCompany: { type: String, trim: true, default: '' },
  chargerNo: { type: String, trim: true, default: '' },
  chargerCompany: { type: String, trim: true, default: '' },

  // Financials
  rate: { type: Number, default: 0 },
  freight: { type: Number, default: 0 },
  purchaseRate: { type: Number, default: 0 },
  hsn: { type: String, default: '' },

  // Status
  status: { type: String, enum: ['Available', 'Sold', 'Booked'], default: 'Available' },
  createdAt: { type: Date, default: Date.now }
});
const VehicleStock = mongoose.models.VehicleStock || mongoose.model('VehicleStock', VehicleStockSchema);


// ==========================================
// SPARE STOCK SCHEMAS
// ==========================================

const SpareCategorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});
const SpareCategory = mongoose.models.SpareCategory || mongoose.model('SpareCategory', SpareCategorySchema);

const SpareStockSchema = new mongoose.Schema({
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'SpareCategory', required: true },
  name: { type: String, required: true, trim: true },
  qty: { type: Number, default: 0 },
  purchaseRate: { type: Number, default: 0 },
  status: { type: String, enum: ['Available', 'Out of Stock'], default: 'Available' },
  manualStockOut: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});
const SpareStock = mongoose.models.SpareStock || mongoose.model('SpareStock', SpareStockSchema);

const SpareBillSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true },
  customerPhone: { type: String, trim: true },
  customerVillage: { type: String, trim: true, default: '' },
  items: [{
    stockId: { type: mongoose.Schema.Types.ObjectId, ref: 'SpareStock', required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true },
    sellingPrice: { type: Number, required: true },
    discount: { type: Number, default: 0 }
  }],
  totalAmount: { type: Number, required: true },
  labourCharge: { type: Number, default: 0 },
  labourRemark: { type: String, trim: true, default: '' },
  labourList: [{
    amount: { type: Number, required: true },
    remark: { type: String, required: true },
    discount: { type: Number, default: 0 }
  }],
  isFreeService: { type: Boolean, default: false },
  serviceNumber: { type: String, default: '' },
  paymentMethod: { type: String, enum: ['Cash', 'UPI', 'Cheque', 'Bank Transfer'], default: 'Cash' },
  createdAt: { type: Date, default: Date.now }
});
const SpareBill = mongoose.models.SpareBill || mongoose.model('SpareBill', SpareBillSchema);

// ==========================================
//  MIDDLEWARE
// ==========================================

const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(403).json({ message: 'No token provided' });

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Unauthorized' });
    req.userId = decoded.id;
    req.userRole = decoded.role;
    next();
  });
};

// ==========================================
//  ROUTES
// ==========================================

// --- Auth Routes ---
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashedPassword, role: role || 'user' });
    res.status(201).json({ message: 'User created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token, user: { id: user._id, username: user.username, role: user.role } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 8. ENQUIRY SCHEMA (CRM)
const EnquirySchema = new mongoose.Schema({
  Name: String,
  Phone: String,
  Village: String,
  Model: String,
  status: { type: String, default: 'New' },
  createdAt: { type: Date, default: Date.now }
});
const Enquiry = mongoose.models.Enquiry || mongoose.model('Enquiry', EnquirySchema);

// --- Dashboard Stats Route ---
app.get('/api/dashboard/stats', verifyToken, async (req, res) => {
  try {
    const now = new Date();
    const currentMonth = now.toLocaleString('default', { month: 'long' });
    const currentYear = now.getFullYear();

    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = lastMonthDate.toLocaleString('default', { month: 'long' });
    const lastMonthYear = lastMonthDate.getFullYear();

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // 1. Profit (Calculate using Agreements but filtered by the Challan Date)
    const currentMonthChallans = await Challan.find({
      'details.challanDate': { $gte: startOfMonth, $lte: endOfMonth }
    });
    const currentMonthCustomerIds = currentMonthChallans.map(c => c.customer);
    const agreements = await Agreement.find({ customerId: { $in: currentMonthCustomerIds } });

    const currentMonthProfit = agreements.reduce((acc, curr) => acc + (Number(curr.dse?.finalNetProfit) || 0), 0);
    const currentMonthRevenue = agreements.reduce((acc, curr) => acc + (Number(curr.payment?.paidAmount) || 0), 0);

    const startOfLastMonth = new Date(lastMonthYear, lastMonthDate.getMonth(), 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const lastMonthChallans = await Challan.find({
      'details.challanDate': { $gte: startOfLastMonth, $lte: endOfLastMonth }
    });
    const lastMonthCustomerIds = lastMonthChallans.map(c => c.customer);
    const lastMonthAgreements = await Agreement.find({ customerId: { $in: lastMonthCustomerIds } });

    const lastMonthProfit = lastMonthAgreements.reduce((acc, curr) => acc + (Number(curr.dse?.finalNetProfit) || 0), 0);
    const profitGrowth = lastMonthProfit === 0 ? 100 : ((currentMonthProfit - lastMonthProfit) / lastMonthProfit) * 100;

    // 2. Enquiries (Filtered by this month)
    const totalEnquiries = await Enquiry.countDocuments({ status: { $ne: 'Closed' }, createdAt: { $gte: startOfMonth, $lte: endOfMonth } });
    const hotEnquiries = await Enquiry.countDocuments({ status: 'Hot', createdAt: { $gte: startOfMonth, $lte: endOfMonth } });
    const newEnquiries = await Enquiry.countDocuments({ status: 'New', createdAt: { $gte: startOfMonth, $lte: endOfMonth } });

    // 3. Inventory
    const totalInventory = await VehicleStock.countDocuments({ status: 'Available' });
    const lowStockAlert = await VehicleStock.findOne({ status: 'Available' }).populate('modelId');

    // 4. Pending Dues
    const allAgreements = await Agreement.find();
    const totalDues = allAgreements.reduce((acc, curr) => acc + (Number(curr.payment?.netDues) || 0), 0);
    const overdueCount = allAgreements.filter(a => Number(a.payment?.netDues) > 0).length;

    // 5. Staff Presence
    const activeStaff = await Employee.countDocuments({ 'professional.status': 'Active' });
    const totalStaff = await Employee.countDocuments();

    // 6. Expenses
    const currentMonthExpenses = await Expense.find({ month: currentMonth, year: currentYear });
    const totalExpenses = currentMonthExpenses.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const payrollExpenses = currentMonthExpenses.filter(e => e.type === 'Payroll').reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const payrollPercentage = totalExpenses === 0 ? 0 : Math.round((payrollExpenses / totalExpenses) * 100);

    res.json({
      revenue: {
        amount: currentMonthProfit, // User wants this to be Net Profit
        growth: profitGrowth.toFixed(1)
      },
      collections: { // Kept separate just in case
        amount: currentMonthRevenue
      },
      enquiries: {
        total: totalEnquiries,
        hot: hotEnquiries,
        new: newEnquiries
      },
      inventory: {
        total: totalInventory,
        alert: lowStockAlert ? `${lowStockAlert.modelId.name} (${lowStockAlert.color})` : 'Stable'
      },
      dues: {
        amount: totalDues,
        customers: overdueCount
      },
      staff: {
        active: activeStaff,
        total: totalStaff
      },
      expenses: {
        amount: totalExpenses,
        payrollPercentage
      }
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Non-Monetary Analytics Route ---
app.get('/api/dashboard/non-monetary-analytics', verifyToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    let dateFilter = {};
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter = { $gte: start, $lte: end };
    }

    // 1. Vehicles Sold (from Challan)
    const challanQuery = dateFilter.$gte ? { 'details.challanDate': dateFilter } : {};
    const challans = await Challan.find(challanQuery).populate('customer').lean();

    const salesTrend = challans.map(c => ({
      date: c.details?.challanDate,
      model: c.details?.model,
      customerName: c.customer?.personal?.firstName + ' ' + (c.customer?.personal?.lastName || ''),
    }));

    const salesByModel = {};
    challans.forEach(c => {
      const model = c.details?.model || 'Unknown';
      salesByModel[model] = (salesByModel[model] || 0) + 1;
    });

    // 2. Spares Volume
    const spareQuery = dateFilter.$gte ? { createdAt: dateFilter } : {};
    const spareBills = await SpareBill.find(spareQuery).lean();
    let totalSparesSold = 0;
    const sparesItemCount = {};

    spareBills.forEach(bill => {
      bill.items?.forEach(item => {
        totalSparesSold += (item.qty || 0);
        if (item.name) {
          sparesItemCount[item.name] = (sparesItemCount[item.name] || 0) + (item.qty || 0);
        }
      });
    });

    const topSpares = Object.keys(sparesItemCount)
      .map(name => ({ name, qty: sparesItemCount[name] }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // 3. Current Stock
    const availableStock = await VehicleStock.find({ status: 'Available' }).populate('modelId').lean();
    const stockByModel = {};
    availableStock.forEach(stock => {
      const modelName = stock.modelId?.name || 'Unknown';
      stockByModel[modelName] = (stockByModel[modelName] || 0) + 1;
    });

    // Determine low stock alert (model with least available stock > 0, or just the first one)
    const lowStockAlertModel = availableStock.length > 0 ? availableStock[0] : null;

    // 4. Staff Active
    const activeStaff = await Employee.countDocuments({ 'professional.status': 'Active' });
    const totalStaff = await Employee.countDocuments();

    res.json({
      sales: {
        total: challans.length,
        trend: salesTrend,
        byModel: Object.keys(salesByModel).map(key => ({ name: key, count: salesByModel[key] }))
      },
      spares: {
        totalSold: totalSparesSold,
        topItems: topSpares
      },
      stock: {
        total: availableStock.length,
        byModel: Object.keys(stockByModel).map(key => ({ name: key, count: stockByModel[key] })),
        alert: lowStockAlertModel ? `${lowStockAlertModel.modelId?.name} (${lowStockAlertModel.color})` : 'Optimal'
      },
      staff: {
        active: activeStaff,
        total: totalStaff
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Secondary Connection for ShivanshApp (Enquiries, Followups, GPS Attendance) ---
let cachedAppDbPromise = null;
const connectAppDB = async () => {
  const uri = (process.env.SHIVANSHAUTO_MONGO_URI || '').trim();
  if (!uri) return null;
  const dbName = (process.env.SHIVANSHAUTO_DB_NAME || 'shivanshauto').trim();
  if (!cachedAppDbPromise) {
    const conn = mongoose.createConnection(uri, {
      dbName,
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    cachedAppDbPromise = conn.asPromise()
      .then((connected) => connected.db)
      .catch((err) => {
        cachedAppDbPromise = null;
        console.error('ShivanshApp DB connection error:', err.message);
        return null;
      });
  }
  return cachedAppDbPromise;
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const getISTDateStr = (date = new Date()) => new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
const addDaysToDateStr = (dateStr, days) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
const diffDaysStr = (targetStr, baseStr) => {
  if (!targetStr || !baseStr) return null;
  const [ty, tm, td] = targetStr.split('-').map(Number);
  const [by, bm, bd] = baseStr.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(by, bm - 1, bd)) / 86400000);
};
const normalizeFinancierName = (raw) => {
  const s = String(raw || '').trim().toUpperCase();
  if (!s || s === 'NA' || s === 'N/A' || s === 'NONE' || s === 'CASH') return 'CASH / DIRECT';
  if (s.includes('SUVIDHA')) return 'LOK SUVIDHA';
  if (s.includes('AKASA')) return 'AKASA FINANCE';
  if (s.includes('BACL')) return 'BACL';
  if (s.includes('IDFC')) return 'IDFC FIRST';
  return s;
};
const normalizeVariantLabel = (raw) => {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('lithium')) return 'Lithium Ion';
  if (s.includes('lead')) return 'Lead Acid';
  return 'CNG / Other';
};
const normalizeMakeLabel = (raw) => {
  const s = String(raw || '').trim().toUpperCase();
  if (s.includes('BAJAJ')) return 'Bajaj';
  if (s.includes('RAJHANS')) return 'Rajhans';
  return 'Other';
};

// --- Unified Non-Monetary Home Overview (Accessible to all roles: user & admin) ---
app.get('/api/dashboard/home-overview', verifyToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    let dateRange = null;
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        dateRange = { start, end };
      }
    }

    const todayIST = getISTDateStr();
    const monthPrefix = todayIST.slice(0, 7);

    // Query Desktop DB (strictly non-monetary projections) + App DB in parallel
    const [
      allCustomers,
      allChallans,
      allAgreements,
      allVehicleStocks,
      allVehicleModels,
      allEmployees,
      spareCategories,
      spareStocks,
      allSpareBills,
      appDb,
    ] = await Promise.all([
      Customer.find({}, 'generatedId personal.firstName personal.lastName address.village address.district pipeline createdAt').lean(),
      Challan.find({}, 'customer details.challanNo details.challanDate details.model details.dto details.make details.color details.variant createdAt').populate('customer', 'personal address generatedId').lean(),
      Agreement.find({}, 'customerId agreementId agreementType model.name loan.bankName dto.place dse.name createdAt').lean(),
      VehicleStock.find({}, 'modelId variant voltage color status createdAt').populate('modelId', 'name type brand').lean(),
      VehicleModel.find({}, 'name type brand').lean(),
      Employee.find({}, 'personal.firstName personal.lastName professional.role professional.status').lean(),
      SpareCategory.find({}, 'name').lean(),
      SpareStock.find({}, 'categoryId name qty status manualStockOut').lean(),
      SpareBill.find({}, 'customerName customerVillage items.name items.qty isFreeService serviceNumber createdAt').sort({ createdAt: -1 }).lean(),
      connectAppDB(),
    ]);

    // ================================
    // 1. ENQUIRY, FOLLOW-UPS & STAFF ATTENDANCE (shivanshauto)
    // ================================
    let enquirySection = {
      connected: false,
      summary: {
        total: 0, allTimeTotal: 0, open: 0, converted: 0, closed: 0,
        hot: 0, warm: 0, cold: 0, evCount: 0, otherModelCount: 0,
        evSharePct: 0, conversionRate: 0, brokersTotal: 0, brokersInPeriod: 0,
      },
      followups: {
        todayCount: 0, upcomingCount: 0, overdueCount: 0, reminderWindowCount: 0,
        logsInPeriod: 0, overdueQueue: [], todayQueue: [], upcomingQueue: [], recentLogs: [],
      },
      charts: {
        dailyTrend: [], byManufacturer: [], bySegment: [], byModelType: [], topLocations: [],
      },
      recentEnquiries: [],
      attendance: {
        todayDate: todayIST, totalFieldStaff: 0, totalAppUsers: 0,
        checkedInToday: 0, fullDayToday: 0, inFieldToday: 0, attendanceRateToday: 0,
        activeHubs: [], weeklyTrend: [], staffList: [],
        desktopStaff: { total: 0, active: 0, byRole: [] },
      },
    };

    // Desktop employees summary (non-monetary)
    const deskRoleCounts = {};
    let deskActiveCount = 0;
    allEmployees.forEach((emp) => {
      if (emp.professional?.status === 'Active') deskActiveCount += 1;
      const role = emp.professional?.role || 'Staff';
      deskRoleCounts[role] = (deskRoleCounts[role] || 0) + 1;
    });
    enquirySection.attendance.desktopStaff = {
      total: allEmployees.length,
      active: deskActiveCount,
      byRole: Object.entries(deskRoleCounts).map(([role, count]) => ({ role, count })),
    };

    if (appDb) {
      const [appUsers, appEnquiries, appFollowups, appAttendance, appGeofences, appBrokers] = await Promise.all([
        appDb.collection('users').find({}, { projection: { _id: 0, id: 1, name: 1, mobile: 1, role: 1, employee_code: 1, is_active: 1, device_name: 1 } }).toArray(),
        appDb.collection('enquiries').find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).toArray(),
        appDb.collection('followups').find({}, { projection: { _id: 0 } }).sort({ created_at: -1, id: -1 }).toArray(),
        appDb.collection('attendance').find({}, { projection: { _id: 0, id: 1, user_id: 1, hub_id: 1, hub_name: 1, attendance_date: 1, check_in_at: 1, check_out_at: 1, check_in_distance_m: 1, status: 1 } }).sort({ attendance_date: -1, check_in_at: -1 }).toArray(),
        appDb.collection('geofence_zones').find({ is_active: 1 }, { projection: { _id: 0, id: 1, hub_name: 1, radius_meters: 1 } }).sort({ id: 1 }).toArray(),
        appDb.collection('brokers').find({}, { projection: { _id: 0, id: 1, staff_id: 1, created_at: 1 } }).toArray(),
      ]);

      const appUserMap = new Map(appUsers.map((u) => [u.id, u]));
      const inRangeISO = (isoStr) => {
        if (!dateRange || !isoStr) return true;
        const dt = new Date(isoStr);
        return dt >= dateRange.start && dt <= dateRange.end;
      };

      const filteredEnquiries = appEnquiries.filter((e) => inRangeISO(e.created_at));
      const filteredFollowups = appFollowups.filter((f) => inRangeISO(f.created_at));
      const filteredBrokers = appBrokers.filter((b) => inRangeISO(b.created_at));

      // Followup stats per enquiry
      const fuStatsByEnq = new Map();
      appFollowups.forEach((f) => {
        const prev = fuStatsByEnq.get(f.enquiry_id);
        if (!prev) {
          fuStatsByEnq.set(f.enquiry_id, { count: 1, latestRemark: f.remark });
        } else {
          prev.count += 1;
        }
      });

      let openCount = 0, convertedCount = 0, closedCount = 0;
      let hotCount = 0, warmCount = 0, coldCount = 0;
      let evCount = 0, otherModelCount = 0;
      const mfgMap = {}, segMap = {}, locMap = {};

      filteredEnquiries.forEach((e) => {
        if (e.status === 'Converted') convertedCount += 1;
        else if (e.status === 'Closed') closedCount += 1;
        else openCount += 1;

        if (e.enquiry_type === 'Hot') hotCount += 1;
        else if (e.enquiry_type === 'Warm') warmCount += 1;
        else coldCount += 1;

        if (e.model_type === 'EV') evCount += 1;
        else otherModelCount += 1;

        const mfg = e.manufacturer || 'Other';
        mfgMap[mfg] = (mfgMap[mfg] || 0) + 1;

        const seg = e.income_source || 'Other';
        segMap[seg] = (segMap[seg] || 0) + 1;

        const loc = e.location ? String(e.location).split(',')[0].trim() : 'Unknown';
        locMap[loc] = (locMap[loc] || 0) + 1;
      });

      // Follow-up queues (Live from all Open enquiries regardless of creation date)
      const overdueQueue = [];
      const todayQueue = [];
      const upcomingQueue = [];
      let reminderWindowCount = 0;

      const enqCountByStaff = new Map();
      const openFuByStaff = new Map();
      const overdueFuByStaff = new Map();

      filteredEnquiries.forEach((e) => {
        enqCountByStaff.set(e.staff_id, (enqCountByStaff.get(e.staff_id) || 0) + 1);
      });

      appEnquiries.forEach((e) => {
        if (e.status === 'Open' && e.next_followup_date) {
          openFuByStaff.set(e.staff_id, (openFuByStaff.get(e.staff_id) || 0) + 1);
          const diff = diffDaysStr(e.next_followup_date, todayIST);
          const staff = appUserMap.get(e.staff_id);
          const fuMeta = fuStatsByEnq.get(e.id);
          const item = {
            id: e.id,
            name: e.name,
            phone: e.phone,
            location: e.location,
            manufacturer: e.manufacturer,
            model_type: e.model_type,
            enquiry_type: e.enquiry_type,
            next_followup_date: e.next_followup_date,
            daysUntil: diff,
            staff_name: staff?.name || 'Unassigned',
            followup_count: fuMeta?.count || 0,
            latest_remark: fuMeta?.latestRemark || e.remarks || '',
          };
          if (diff < 0) {
            overdueQueue.push(item);
            overdueFuByStaff.set(e.staff_id, (overdueFuByStaff.get(e.staff_id) || 0) + 1);
          } else if (diff === 0) {
            todayQueue.push(item);
            reminderWindowCount += 1;
          } else {
            if (diff <= 3) reminderWindowCount += 1;
            upcomingQueue.push(item);
          }
        }
      });

      overdueQueue.sort((a, b) => a.next_followup_date.localeCompare(b.next_followup_date));
      upcomingQueue.sort((a, b) => a.next_followup_date.localeCompare(b.next_followup_date));

      // Daily Enquiry & Follow-up Curve (last 10 active/calendar days up to todayIST)
      const dayKeys = [];
      for (let i = 9; i >= 0; i -= 1) {
        dayKeys.push(addDaysToDateStr(todayIST, -i));
      }
      const dailyEnqCounts = new Map(dayKeys.map((k) => [k, 0]));
      const dailyFuDueCounts = new Map(dayKeys.map((k) => [k, 0]));
      appEnquiries.forEach((e) => {
        if (e.created_at) {
          const dStr = getISTDateStr(new Date(e.created_at));
          if (dailyEnqCounts.has(dStr)) dailyEnqCounts.set(dStr, dailyEnqCounts.get(dStr) + 1);
        }
        if (e.status === 'Open' && e.next_followup_date && dailyFuDueCounts.has(e.next_followup_date)) {
          dailyFuDueCounts.set(e.next_followup_date, dailyFuDueCounts.get(e.next_followup_date) + 1);
        }
      });
      // Also include upcoming next 4 days on followups or stick to recent 10 days
      const dailyTrend = dayKeys.map((dStr) => {
        const dt = new Date(`${dStr}T00:00:00Z`);
        return {
          date: dStr,
          label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }),
          enquiries: dailyEnqCounts.get(dStr) || 0,
          followups: dailyFuDueCounts.get(dStr) || 0,
          isToday: dStr === todayIST,
        };
      });

      // Followup logs enriched
      const enqMapById = new Map(appEnquiries.map((e) => [e.id, e]));
      const recentLogs = filteredFollowups.slice(0, 10).map((f) => {
        const enq = enqMapById.get(f.enquiry_id);
        const stf = appUserMap.get(f.staff_id);
        return {
          id: f.id,
          customer_name: enq?.name || 'Customer',
          customer_phone: enq?.phone || '',
          manufacturer: enq?.manufacturer || '',
          outcome_type: f.outcome_type,
          remark: f.remark,
          next_followup_date: f.next_followup_date,
          staff_name: stf?.name || 'Staff',
          created_at: f.created_at,
        };
      });

      // Attendance Analytics
      const fieldStaffUsers = appUsers.filter((u) => u.role === 'staff' && u.is_active);
      const todayAttRows = appAttendance.filter((a) => a.attendance_date === todayIST);
      const todayAttMap = new Map(todayAttRows.map((a) => [a.user_id, a]));
      const monthAttByUser = new Map();
      appAttendance.forEach((a) => {
        if (String(a.attendance_date).startsWith(monthPrefix)) {
          monthAttByUser.set(a.user_id, (monthAttByUser.get(a.user_id) || 0) + 1);
        }
      });

      const brokerCountByStaff = new Map();
      appBrokers.forEach((b) => {
        brokerCountByStaff.set(b.staff_id, (brokerCountByStaff.get(b.staff_id) || 0) + 1);
      });

      // 7-Day Attendance Strip (last 7 days ending todayIST)
      const weeklyTrend = [];
      for (let i = 6; i >= 0; i -= 1) {
        const dStr = addDaysToDateStr(todayIST, -i);
        const dayRows = appAttendance.filter((a) => a.attendance_date === dStr);
        const dt = new Date(`${dStr}T00:00:00Z`);
        const checkedOut = dayRows.filter((r) => r.status === 'checked_out').length;
        const present = dayRows.length;
        weeklyTrend.push({
          date: dStr,
          label: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 3),
          dayNum: Number(dStr.slice(8, 10)),
          isToday: dStr === todayIST,
          present,
          checkedOut,
          absent: Math.max(0, fieldStaffUsers.length - present),
        });
      }

      const activeHubs = appGeofences.map((g) => ({
        id: g.id,
        hub_name: g.hub_name,
        radius_meters: g.radius_meters,
        todayCount: todayAttRows.filter((a) => a.hub_id === g.id || a.hub_name === g.hub_name).length,
      }));

      const staffList = fieldStaffUsers
        .map((u) => {
          const att = todayAttMap.get(u.id);
          return {
            id: u.id,
            name: u.name,
            mobile: u.mobile,
            employee_code: u.employee_code,
            todayStatus: att ? (att.status === 'checked_out' ? 'checked_out' : 'present') : 'absent',
            checkInAt: att?.check_in_at || null,
            checkOutAt: att?.check_out_at || null,
            hubName: att?.hub_name || null,
            distanceMeters: att?.check_in_distance_m ?? null,
            monthPresentDays: monthAttByUser.get(u.id) || 0,
            enquiriesCount: enqCountByStaff.get(u.id) || 0,
            openFollowups: openFuByStaff.get(u.id) || 0,
            overdueFollowups: overdueFuByStaff.get(u.id) || 0,
            brokersCount: brokerCountByStaff.get(u.id) || 0,
          };
        })
        .sort((a, b) => {
          const score = (s) => (s === 'present' ? 2 : s === 'checked_out' ? 1 : 0);
          if (score(b.todayStatus) !== score(a.todayStatus)) return score(b.todayStatus) - score(a.todayStatus);
          return b.enquiriesCount - a.enquiriesCount;
        });

      const checkedInTodayCount = staffList.filter((s) => s.todayStatus !== 'absent').length;
      const fullDayTodayCount = staffList.filter((s) => s.todayStatus === 'checked_out').length;
      const inFieldTodayCount = staffList.filter((s) => s.todayStatus === 'present').length;

      enquirySection = {
        ...enquirySection,
        connected: true,
        summary: {
          total: filteredEnquiries.length,
          allTimeTotal: appEnquiries.length,
          open: openCount,
          converted: convertedCount,
          closed: closedCount,
          hot: hotCount,
          warm: warmCount,
          cold: coldCount,
          evCount,
          otherModelCount,
          evSharePct: filteredEnquiries.length > 0 ? Math.round((evCount / filteredEnquiries.length) * 100) : 0,
          conversionRate: filteredEnquiries.length > 0 ? Math.round((convertedCount / filteredEnquiries.length) * 100) : 0,
          brokersTotal: appBrokers.length,
          brokersInPeriod: filteredBrokers.length,
        },
        followups: {
          todayCount: todayQueue.length,
          upcomingCount: upcomingQueue.length,
          overdueCount: overdueQueue.length,
          reminderWindowCount,
          logsInPeriod: filteredFollowups.length,
          overdueQueue: overdueQueue.slice(0, 30),
          todayQueue: todayQueue.slice(0, 30),
          upcomingQueue: upcomingQueue.slice(0, 30),
          recentLogs,
        },
        charts: {
          dailyTrend,
          byManufacturer: Object.entries(mfgMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
          bySegment: Object.entries(segMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
          byModelType: [
            { name: 'EV', count: evCount },
            { name: 'CNG / Other', count: otherModelCount },
          ].filter((x) => x.count > 0),
          topLocations: Object.entries(locMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 6),
        },
        recentEnquiries: filteredEnquiries.slice(0, 30).map((e) => ({
          id: e.id,
          name: e.name,
          phone: e.phone,
          location: e.location,
          pincode: e.pincode,
          manufacturer: e.manufacturer,
          model_type: e.model_type,
          enquiry_type: e.enquiry_type,
          status: e.status,
          income_source: e.income_source,
          next_followup_date: e.next_followup_date,
          staff_name: appUserMap.get(e.staff_id)?.name || 'Staff',
          created_at: e.created_at,
          followup_count: fuStatsByEnq.get(e.id)?.count || 0,
        })),
        attendance: {
          ...enquirySection.attendance,
          todayDate: todayIST,
          totalFieldStaff: fieldStaffUsers.length,
          totalAppUsers: appUsers.length,
          checkedInToday: checkedInTodayCount,
          fullDayToday: fullDayTodayCount,
          inFieldToday: inFieldTodayCount,
          attendanceRateToday: fieldStaffUsers.length > 0 ? Math.round((checkedInTodayCount / fieldStaffUsers.length) * 100) : 0,
          activeHubs,
          weeklyTrend,
          staffList,
        },
      };
    }

    // ================================
    // 2. SALES, DELIVERIES & VEHICLE STOCK (Desktop DB - Non-Monetary)
    // ================================
    const inDateRange = (dateVal) => {
      if (!dateRange) return true;
      if (!dateVal) return false;
      const dt = new Date(dateVal);
      return dt >= dateRange.start && dt <= dateRange.end;
    };

    const filteredCustomers = dateRange ? allCustomers.filter((c) => inDateRange(c.createdAt)) : allCustomers;
    const filteredChallans = dateRange ? allChallans.filter((c) => inDateRange(c.details?.challanDate || c.createdAt)) : allChallans;
    const filteredChallanCustomerIds = new Set(filteredChallans.map((c) => c.customer?._id?.toString() || c.customer?.toString()).filter(Boolean));

    const filteredAgreements = dateRange
      ? allAgreements.filter((a) => filteredChallanCustomerIds.has(a.customerId?.toString()))
      : allAgreements;

    let rajhansCount = 0, bajajCount = 0, otherMakeCount = 0;
    let lithiumCount = 0, leadAcidCount = 0, cngOtherCount = 0;
    const salesByModelMap = {};
    const salesByDtoMap = {};
    const monthlyTrendMap = {};
    const dailySalesMap = {};

    // Always compute all-time monthly delivery trend so single-month filters still show the full multi-month graph
    allChallans.forEach((c) => {
      const makeRaw = String(c.details?.make || '').trim().toUpperCase();
      const makeNorm = makeRaw.includes('BAJAJ') ? 'Bajaj' : makeRaw.includes('RAJHANS') ? 'Rajhans' : 'Other';
      const d = new Date(c.details?.challanDate || c.createdAt);
      if (!isNaN(d.getTime())) {
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const mLabel = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        if (!monthlyTrendMap[ym]) monthlyTrendMap[ym] = { monthKey: ym, label: mLabel, total: 0, rajhans: 0, bajaj: 0 };
        monthlyTrendMap[ym].total += 1;
        if (makeNorm === 'Rajhans') monthlyTrendMap[ym].rajhans += 1;
        else if (makeNorm === 'Bajaj') monthlyTrendMap[ym].bajaj += 1;
      }
    });

    const sortedChallans = [...filteredChallans].sort((a, b) => {
      const da = new Date(a.details?.challanDate || a.createdAt).getTime();
      const db = new Date(b.details?.challanDate || b.createdAt).getTime();
      return da - db;
    });

    sortedChallans.forEach((c) => {
      const makeRaw = String(c.details?.make || '').trim().toUpperCase();
      let makeNorm = 'Other';
      if (makeRaw.includes('BAJAJ')) {
        bajajCount += 1;
        makeNorm = 'Bajaj';
      } else if (makeRaw.includes('RAJHANS')) {
        rajhansCount += 1;
        makeNorm = 'Rajhans';
      } else {
        otherMakeCount += 1;
      }

      const vLabel = normalizeVariantLabel(c.details?.variant);
      if (vLabel === 'Lithium Ion') lithiumCount += 1;
      else if (vLabel === 'Lead Acid') leadAcidCount += 1;
      else cngOtherCount += 1;

      const modelName = String(c.details?.model || 'Unknown').trim().toUpperCase();
      if (!salesByModelMap[modelName]) salesByModelMap[modelName] = { name: modelName, count: 0, make: makeNorm };
      salesByModelMap[modelName].count += 1;

      const dtoRaw = String(c.details?.dto || 'PATNA').trim().toUpperCase();
      const dto = dtoRaw.length <= 1 ? 'OTHER' : dtoRaw;
      salesByDtoMap[dto] = (salesByDtoMap[dto] || 0) + 1;

      const d = new Date(c.details?.challanDate || c.createdAt);
      if (!isNaN(d.getTime())) {
        const ymd = getISTDateStr(d);
        const dLabel = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        if (!dailySalesMap[ymd]) dailySalesMap[ymd] = { dateKey: ymd, label: dLabel, total: 0, rajhans: 0, bajaj: 0 };
        dailySalesMap[ymd].total += 1;
        if (makeNorm === 'Rajhans') dailySalesMap[ymd].rajhans += 1;
        else if (makeNorm === 'Bajaj') dailySalesMap[ymd].bajaj += 1;
      }
    });

    let financedCount = 0, cashCount = 0;
    const financierMap = {};
    const dseUnitMap = {};
    const agreementCustSet = new Set();

    filteredAgreements.forEach((a) => {
      if (a.customerId) agreementCustSet.add(a.customerId.toString());
      const fin = normalizeFinancierName(a.loan?.bankName);
      if (fin === 'CASH / DIRECT') cashCount += 1;
      else financedCount += 1;
      financierMap[fin] = (financierMap[fin] || 0) + 1;

      const dse = String(a.dse?.name || '').trim().toUpperCase() || 'DIRECT / SHOWROOM';
      dseUnitMap[dse] = (dseUnitMap[dse] || 0) + 1;
    });

    // Global pipeline counters
    const pendingChallan = allCustomers.filter((c) => !c.pipeline?.challan).length;
    const pendingAgreement = allCustomers.filter((c) => c.pipeline?.challan && !c.pipeline?.agreement).length;
    const pipelineCompleted = allCustomers.filter((c) => c.pipeline?.agreement).length;

    // Live Vehicle Stock breakdown — Strictly Rajhans (EV) Physical Stock vs Bajaj Catalog Deliveries
    const stockModelMap = {};
    const bajajCatalogMap = {};
    allVehicleModels.forEach((m) => {
      if (!m.name) return;
      if (resolveModelBrand(m) === 'BAJAJ') {
        const cleanName = m.name.trim().toUpperCase();
        bajajCatalogMap[cleanName] = { name: cleanName, delivered: 0, periodDelivered: 0 };
      } else {
        stockModelMap[m.name] = { name: m.name, available: 0, sold: 0 };
      }
    });
    let totalAvailableVehicles = 0;
    let totalSoldVehicles = 0;
    const stockVariantMap = {};

    allVehicleStocks.forEach((s) => {
      if (s.modelId && resolveModelBrand(s.modelId) === 'BAJAJ') return;
      const mName = s.modelId?.name || 'Other';
      if (!stockModelMap[mName]) stockModelMap[mName] = { name: mName, available: 0, sold: 0 };
      if (s.status === 'Available') {
        totalAvailableVehicles += 1;
        stockModelMap[mName].available += 1;
        const v = s.variant || 'Standard';
        stockVariantMap[v] = (stockVariantMap[v] || 0) + 1;
      } else if (s.status === 'Sold') {
        totalSoldVehicles += 1;
        stockModelMap[mName].sold += 1;
      }
    });

    // Populate Bajaj deliveries per model (All-time + Period) separately from Rajhans Stock
    allChallans.forEach((c) => {
      if (normalizeMakeLabel(c.details?.make) !== 'Bajaj') return;
      const mName = String(c.details?.model || 'BAJAJ').trim().toUpperCase();
      if (!bajajCatalogMap[mName]) bajajCatalogMap[mName] = { name: mName, delivered: 0, periodDelivered: 0 };
      bajajCatalogMap[mName].delivered += 1;
    });
    filteredChallans.forEach((c) => {
      if (normalizeMakeLabel(c.details?.make) !== 'Bajaj') return;
      const mName = String(c.details?.model || 'BAJAJ').trim().toUpperCase();
      if (!bajajCatalogMap[mName]) bajajCatalogMap[mName] = { name: mName, delivered: 0, periodDelivered: 0 };
      bajajCatalogMap[mName].periodDelivered += 1;
    });

    const stockByModel = Object.values(stockModelMap).sort((a, b) => b.available - a.available || b.sold - a.sold);
    const bajajModelsSummary = Object.values(bajajCatalogMap).sort((a, b) => b.delivered - a.delivered);
    const lowStockModels = stockByModel.filter((m) => m.available <= 1);

    const recentDeliveries = [...sortedChallans]
      .reverse()
      .slice(0, 8)
      .map((c) => {
        const custIdStr = c.customer?._id?.toString();
        const firstName = c.customer?.personal?.firstName || '';
        const lastName = c.customer?.personal?.lastName || '';
        return {
          challanNo: c.details?.challanNo || '-',
          challanDate: c.details?.challanDate || c.createdAt,
          customerName: `${firstName} ${lastName}`.trim() || 'Customer',
          location: [c.customer?.address?.village, c.customer?.address?.district].filter(Boolean).join(', '),
          model: c.details?.model || '-',
          make: c.details?.make || '-',
          variant: normalizeVariantLabel(c.details?.variant),
          color: c.details?.color || '-',
          dto: c.details?.dto || '-',
          hasAgreement: custIdStr ? (agreementCustSet.has(custIdStr) || Boolean(c.customer?.pipeline?.agreement)) : false,
        };
      });

    const salesSection = {
      summary: {
        totalCustomers: filteredCustomers.length,
        allTimeCustomers: allCustomers.length,
        totalDeliveries: filteredChallans.length,
        allTimeDeliveries: allChallans.length,
        agreementsCompleted: filteredAgreements.length,
        pendingChallan,
        pendingAgreement,
        pipelineCompleted,
        rajhansCount,
        bajajCount,
        otherMakeCount,
        financedCount,
        cashCount,
        lithiumCount,
        leadAcidCount,
        cngOtherCount,
      },
      charts: {
        monthlyTrend: Object.values(monthlyTrendMap).sort((a, b) => a.monthKey.localeCompare(b.monthKey)),
        dailyTrend: Object.values(dailySalesMap).sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
        byModel: Object.values(salesByModelMap).sort((a, b) => b.count - a.count).slice(0, 14),
        byModelRajhans: Object.values(salesByModelMap).filter((m) => m.make === 'Rajhans').sort((a, b) => b.count - a.count),
        byModelBajaj: Object.values(salesByModelMap).filter((m) => m.make === 'Bajaj').sort((a, b) => b.count - a.count),
        byDto: Object.entries(salesByDtoMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        byFinancier: Object.entries(financierMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        dseLeaderboard: Object.entries(dseUnitMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 6),
        funnel: [
          { stage: 'Customers', count: allCustomers.length },
          { stage: 'Challans', count: allChallans.length },
          { stage: 'Agreements', count: pipelineCompleted },
        ],
      },
      stock: {
        totalAvailable: totalAvailableVehicles,
        totalSold: totalSoldVehicles,
        byModel: stockByModel,
        bajajByModel: bajajModelsSummary,
        byVariant: Object.entries(stockVariantMap).map(([name, count]) => ({ name, count })),
        lowStockModels,
      },
      recentDeliveries,
    };

    // ================================
    // 3. SPARES & WORKSHOP (Desktop DB - Non-Monetary)
    // ================================
    const catMap = new Map(spareCategories.map((c) => [c._id.toString(), c.name]));
    const catStats = {};
    spareCategories.forEach((c) => { catStats[c.name] = { name: c.name, skus: 0, units: 0 }; });

    let totalStockUnits = 0, inStockSkus = 0, outOfStockCount = 0, lowStockCount = 0, healthyStockCount = 0;
    const lowStockAlerts = [];

    spareStocks.forEach((s) => {
      const qty = Number(s.qty || 0);
      totalStockUnits += qty;
      const catName = catMap.get(s.categoryId?.toString()) || 'OTHER';
      if (!catStats[catName]) catStats[catName] = { name: catName, skus: 0, units: 0 };
      catStats[catName].skus += 1;
      catStats[catName].units += qty;

      if (qty === 0 || s.status === 'Out of Stock') {
        outOfStockCount += 1;
        lowStockAlerts.push({ name: s.name, qty, status: 'Out of Stock', category: catName });
      } else if (qty <= 2) {
        lowStockCount += 1;
        inStockSkus += 1;
        lowStockAlerts.push({ name: s.name, qty, status: 'Low Stock', category: catName });
      } else {
        healthyStockCount += 1;
        inStockSkus += 1;
      }
    });
    lowStockAlerts.sort((a, b) => a.qty - b.qty);

    const filteredSpareBills = dateRange ? allSpareBills.filter((b) => inDateRange(b.createdAt)) : allSpareBills;
    const summarizeBills = (bills) => {
      let itemsIssued = 0, freeBills = 0, paidBills = 0;
      const itemCounts = {};
      bills.forEach((b) => {
        if (b.isFreeService) freeBills += 1;
        else paidBills += 1;
        (b.items || []).forEach((it) => {
          const q = Number(it.qty || 0);
          itemsIssued += q;
          if (it.name) itemCounts[it.name] = (itemCounts[it.name] || 0) + q;
        });
      });
      const topMoving = Object.entries(itemCounts)
        .map(([name, qty]) => ({ name, qty }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 6);
      return { itemsIssued, freeBills, paidBills, topMoving };
    };

    const periodSpareSummary = summarizeBills(filteredSpareBills);
    const allTimeSpareSummary = summarizeBills(allSpareBills);

    const recentSpareBills = (filteredSpareBills.length > 0 ? filteredSpareBills : allSpareBills)
      .slice(0, 6)
      .map((b) => {
        const totalQty = (b.items || []).reduce((s, it) => s + Number(it.qty || 0), 0);
        return {
          id: b._id.toString().slice(-6).toUpperCase(),
          customerName: b.customerName,
          customerVillage: b.customerVillage || '',
          itemsSummary: (b.items || []).map((i) => `${i.qty}x ${i.name}`).join(', '),
          totalQty,
          isFreeService: Boolean(b.isFreeService),
          serviceNumber: b.serviceNumber || '',
          date: b.createdAt,
        };
      });

    const sparesSection = {
      summary: {
        totalSkus: spareStocks.length,
        inStockSkus,
        outOfStockCount,
        lowStockCount,
        healthyStockCount,
        totalStockUnits,
        totalBillsInPeriod: filteredSpareBills.length,
        allTimeBills: allSpareBills.length,
        totalItemsIssuedInPeriod: periodSpareSummary.itemsIssued,
        allTimeItemsIssued: allTimeSpareSummary.itemsIssued,
        freeServiceBills: periodSpareSummary.freeBills,
        paidServiceBills: periodSpareSummary.paidBills,
      },
      charts: {
        byCategory: Object.values(catStats),
        topMovingItems: periodSpareSummary.topMoving.length > 0 ? periodSpareSummary.topMoving : allTimeSpareSummary.topMoving,
        isShowingAllTimeTopMoving: periodSpareSummary.topMoving.length === 0 && allTimeSpareSummary.topMoving.length > 0,
        stockHealth: [
          { name: 'Healthy', value: healthyStockCount },
          { name: 'Low Stock', value: lowStockCount },
          { name: 'Out of Stock', value: outOfStockCount },
        ].filter((x) => x.value > 0),
      },
      lowStockAlerts: lowStockAlerts.slice(0, 8),
      recentBills: recentSpareBills,
    };

    res.json({
      meta: {
        todayIST,
        lastUpdated: new Date().toISOString(),
        appConnected: enquirySection.connected,
        appSourceUrl: process.env.SHIVANSHAUTO_API_URL || 'https://shivanshauto-api.vercel.app',
        isPeriodFiltered: Boolean(dateRange),
      },
      enquirySection,
      salesSection,
      sparesSection,
    });
  } catch (error) {
    console.error('Home overview error:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- CRM Routes (Customers) ---

app.get('/api/customers', verifyToken, async (req, res) => {
  try {
    const customers = await Customer.find().lean();
    const customerIds = customers.map(c => c._id);
    const [challans, agreements] = await Promise.all([
      Challan.find(
        { customer: { $in: customerIds } },
        'customer details.challanNo details.challanDate details.make details.model engine.frameNo'
      ).lean(),
      Agreement.find(
        { customerId: { $in: customerIds } },
        'customerId agreementId agreementType model.name'
      ).lean()
    ]);

    const challanByCust = {};
    challans.forEach(ch => {
      if (ch.customer) challanByCust[ch.customer.toString()] = ch;
    });

    const agreementByCust = {};
    agreements.forEach(ag => {
      if (ag.customerId) agreementByCust[ag.customerId.toString()] = ag;
    });

    const enrichedCustomers = customers.map(c => {
      const cid = c._id.toString();
      const challan = challanByCust[cid];
      const agreement = agreementByCust[cid];
      const makeUpper = (challan?.details?.make || '').toUpperCase();
      const modelUpper = (challan?.details?.model || agreement?.model?.name || '').toUpperCase();

      let vehicleType = null;
      if (challan || agreement) {
        if (makeUpper === 'BAJAJ' || agreement?.agreementType === 'NORMAL' || (!challan && modelUpper.includes('BAJAJ')) || (challan && makeUpper !== 'RAJHANS' && modelUpper.includes('BAJAJ'))) {
          vehicleType = 'BAJAJ';
        } else {
          vehicleType = 'EV';
        }
      }

      return {
        ...c,
        challanDate: challan?.details?.challanDate || null,
        challanNo: challan?.details?.challanNo || null,
        challanMake: challan?.details?.make || null,
        vehicleModel: challan?.details?.model || agreement?.model?.name || '',
        chassisNo: challan?.engine?.frameNo || '',
        agreementType: agreement?.agreementType || null,
        agreementId: agreement?.agreementId || null,
        vehicleType
      };
    });

    // Pending challan (new entries without challanDate) first sorted by createdAt desc,
    // then completed challans sorted by challanDate descending (latest date on top)
    enrichedCustomers.sort((a, b) => {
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

    res.json(enrichedCustomers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/customers/export', verifyToken, async (req, res) => {
  try {
    const customers = await Customer.find().lean();
    const challans = await Challan.find().lean();
    const agreements = await Agreement.find().lean();

    const result = customers.map(c => {
      const customerIdStr = c._id.toString();
      const challan = challans.find(ch => ch.customer.toString() === customerIdStr);
      const agreement = agreements.find(ag => ag.customerId.toString() === customerIdStr);

      return {
        customer: c,
        challan: challan || null,
        agreement: agreement || null
      };
    });

    // Sort by challanDate descending (latest date on top)
    result.sort((a, b) => {
      const timeA = a.challan?.details?.challanDate ? new Date(a.challan.details.challanDate).getTime() : 0;
      const timeB = b.challan?.details?.challanDate ? new Date(b.challan.details.challanDate).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      const createA = a.customer?.createdAt ? new Date(a.customer.createdAt).getTime() : 0;
      const createB = b.customer?.createdAt ? new Date(b.customer.createdAt).getTime() : 0;
      return createB - createA;
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/customers', verifyToken, async (req, res) => {
  try {
    const { personal, address } = req.body;
    const generatedId = `CUS-${Date.now().toString().slice(-4)}`;
    const newCustomer = await Customer.create({
      generatedId,
      personal,
      address,
      pipeline: { created: true, challan: false, agreement: false }
    });
    res.status(201).json(newCustomer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Challan Routes ---

// --- Shared Smart EV Stock Matching & Deduction Helpers ---
const normalizeSerialCode = (val) => String(val || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
const ocrNormalizeSerial = (val) => normalizeSerialCode(val).replace(/I/g, '1').replace(/O/g, '0');
const countTrailingMatch = (a, b) => {
  let i = a.length - 1;
  let j = b.length - 1;
  let count = 0;
  while (i >= 0 && j >= 0 && a[i] === b[j]) {
    count += 1;
    i -= 1;
    j -= 1;
  }
  return count;
};
const editDistance = (a, b) => {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
};

const findMatchingEvStockForChallan = async ({ stockId = null, details = {}, engine = {}, allowedStatuses = ['Available', 'Sold'], fuzzyAllowedStatuses = allowedStatuses }) => {
  const makeUpper = String(details?.make || '').trim().toUpperCase();
  const modelUpper = String(details?.model || '').trim().toUpperCase();
  const cleanFrame = normalizeSerialCode(engine?.frameNo);
  const cleanMotor = normalizeSerialCode(engine?.motorNo);

  const models = await VehicleModel.find().lean();
  const evModelNames = new Set();
  const bajajModelNames = new Set();
  for (const m of models) {
    const nameU = String(m.name || '').trim().toUpperCase();
    if (resolveModelBrand(m) === 'BAJAJ') bajajModelNames.add(nameU);
    else evModelNames.add(nameU);
  }

  // Never deduct EV physical stock for Bajaj challans
  if (makeUpper.includes('BAJAJ')) {
    return { skipped: true, reason: 'BAJAJ_MAKE' };
  }
  if (!makeUpper.includes('RAJHANS') && modelUpper && bajajModelNames.has(modelUpper) && !evModelNames.has(modelUpper)) {
    return { skipped: true, reason: 'BAJAJ_MODEL' };
  }
  if (!stockId && cleanFrame.startsWith('MD2') && !makeUpper.includes('RAJHANS')) {
    return { skipped: true, reason: 'BAJAJ_CHASSIS' };
  }

  const queryStatuses = [...new Set([...allowedStatuses, ...fuzzyAllowedStatuses])];
  const stocks = await VehicleStock.find({ status: { $in: queryStatuses } }).populate('modelId').lean();
  const evStocksPrimary = stocks.filter((s) => resolveModelBrand(s.modelId) !== 'BAJAJ' && allowedStatuses.includes(s.status));
  const evStocksFuzzy = stocks.filter((s) => resolveModelBrand(s.modelId) !== 'BAJAJ' && fuzzyAllowedStatuses.includes(s.status));
  if (evStocksPrimary.length === 0 && evStocksFuzzy.length === 0) return { stock: null, matchType: 'none' };

  // Priority 0: Explicit stockId from UI dropdown
  if (stockId) {
    const byId = evStocksPrimary.find((s) => String(s._id) === String(stockId));
    if (byId) return { stock: byId, matchType: 'stockId' };
  }

  const frameValid = cleanFrame.length >= 2 && !['NA', 'NAN', 'NONE', 'NULL'].includes(cleanFrame);
  const motorValid = cleanMotor.length >= 5 && !['NA', 'NAN', 'NONE', 'NULL'].includes(cleanMotor);
  if (!frameValid && !motorValid) {
    return { stock: null, matchType: 'none' };
  }

  // Priority 1: Exact normalized chassis match
  if (frameValid) {
    const exact = evStocksPrimary.find((s) => normalizeSerialCode(s.chassisNo) === cleanFrame);
    if (exact) return { stock: exact, matchType: 'exact' };

    // Priority 2: OCR-exact match (handles I/1, O/0 typos)
    const ocrTarget = ocrNormalizeSerial(cleanFrame);
    const ocrExact = evStocksPrimary.find((s) => ocrNormalizeSerial(s.chassisNo) === ocrTarget);
    if (ocrExact) return { stock: ocrExact, matchType: 'ocr_exact' };
  }

  // Priority 3: Motor No exact match
  if (motorValid) {
    const ocrMotor = ocrNormalizeSerial(cleanMotor);
    const motorMatch = evStocksPrimary.find((s) => {
      const sm = normalizeSerialCode(s.motorNo);
      return sm && (sm === cleanMotor || ocrNormalizeSerial(sm) === ocrMotor);
    });
    if (motorMatch) return { stock: motorMatch, matchType: 'motor' };
  }

  // Priority 4: Fuzzy typo & Last-2-digit match (safe across EV models)
  if (!frameValid) return { stock: null, matchType: 'none' };

  const ocrTarget = ocrNormalizeSerial(cleanFrame);
  const normModelUpper = normalizeSerialCode(modelUpper);
  const scored = [];

  for (const s of evStocksFuzzy) {
    const sFrame = normalizeSerialCode(s.chassisNo);
    const sOcr = ocrNormalizeSerial(sFrame);
    if (sFrame.length < 2) continue;

    const sModelNorm = normalizeSerialCode(s.modelId?.name);
    const sameModel = !normModelUpper || sModelNorm === normModelUpper;

    const rawSuffix = countTrailingMatch(sFrame, cleanFrame);
    const ocrSuffix = countTrailingMatch(sOcr, ocrTarget);
    const exactLast2 = sFrame.slice(-2) === cleanFrame.slice(-2);
    const ocrLast2 = sOcr.slice(-2) === ocrTarget.slice(-2);
    if (!exactLast2 && !ocrLast2) continue;

    const dist = sOcr.length >= 6 && ocrTarget.length >= 6 ? editDistance(sOcr, ocrTarget) : 0;

    // Safety guard so different EV models don't collide on an accidental 2-digit match
    const qualifies =
      (sameModel && (exactLast2 || ocrSuffix >= 3)) ||
      ocrSuffix >= 5 ||
      (!normModelUpper && (exactLast2 || ocrLast2));

    if (!qualifies) continue;

    const score =
      (sameModel ? 2000 : 0) +
      (exactLast2 ? 600 : 200) +
      ocrSuffix * 40 +
      rawSuffix * 10 +
      (s.status === 'Available' ? 5 : 0) -
      dist * 15;

    scored.push({ stock: s, score, sameModel, ocrSuffix, exactLast2, dist });
  }

  if (scored.length === 0) return { stock: null, matchType: 'none' };

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const second = scored[1];

  // If ambiguous identical suffix scores within the same model, skip instead of guessing
  if (second && best.sameModel === second.sameModel && best.ocrSuffix === second.ocrSuffix && Math.abs(best.score - second.score) <= 5) {
    return { stock: null, matchType: 'ambiguous' };
  }

  return { stock: best.stock, matchType: `last2_suffix(${best.ocrSuffix})` };
};

app.post('/api/challan', verifyToken, async (req, res) => {
  try {
    const { customerId, details, registration, engine, ids, checklist, stockId } = req.body;

    // Auto-generate Challan No
    const lastChallan = await Challan.findOne().sort({ createdAt: -1 });
    let nextChallanNo = 1001;

    if (lastChallan && lastChallan.details && lastChallan.details.challanNo) {
      const lastNo = parseInt(lastChallan.details.challanNo, 10);
      if (!isNaN(lastNo)) {
        nextChallanNo = lastNo + 1;
      }
    }

    const finalDetails = {
      ...details,
      challanNo: nextChallanNo.toString()
    };

    const newChallan = await Challan.create({
      customer: customerId,
      details: finalDetails,
      registration,
      engine,
      ids,
      checklist
    });

    // Deduct stock (supports stockId, exact chassis, OCR-exact, motorNo, or last-2-digit fuzzy EV match)
    let stockSync = { deducted: false, reason: 'no_match' };
    try {
      const matchRes = await findMatchingEvStockForChallan({
        stockId,
        details: finalDetails,
        engine,
        allowedStatuses: ['Available', 'Sold'],
        fuzzyAllowedStatuses: ['Available']
      });
      if (matchRes.skipped) {
        stockSync = { deducted: false, reason: matchRes.reason };
      } else if (matchRes.stock) {
        if (matchRes.stock.status === 'Available') {
          const updatedStock = await VehicleStock.findOneAndUpdate(
            { _id: matchRes.stock._id, status: 'Available' },
            { $set: { status: 'Sold' } },
            { returnDocument: 'after' }
          );
          if (updatedStock) {
            await Challan.findByIdAndUpdate(newChallan._id, {
              $set: { deductedStockId: updatedStock._id, deductedMatchType: matchRes.matchType }
            });
            newChallan.deductedStockId = updatedStock._id;
            newChallan.deductedMatchType = matchRes.matchType;
            stockSync = {
              deducted: true,
              stockId: updatedStock._id,
              chassisNo: updatedStock.chassisNo,
              matchType: matchRes.matchType
            };
            console.log(`[CHALLAN CREATE] Stock marked Sold via ${matchRes.matchType}: ${updatedStock.chassisNo}`);
          }
        } else {
          await Challan.findByIdAndUpdate(newChallan._id, {
            $set: { deductedStockId: matchRes.stock._id, deductedMatchType: matchRes.matchType }
          });
          stockSync = {
            deducted: false,
            reason: 'already_sold',
            stockId: matchRes.stock._id,
            chassisNo: matchRes.stock.chassisNo,
            matchType: matchRes.matchType
          };
        }
      } else {
        console.log(`[CHALLAN CREATE] No Available EV stock matched for frame="${engine?.frameNo || ''}"`);
      }
    } catch (syncErr) {
      console.error('[CHALLAN CREATE] Stock deduction error:', syncErr);
    }

    await Customer.findByIdAndUpdate(customerId, { $set: { 'pipeline.challan': true } });
    res.status(201).json({ ...newChallan.toObject(), stockSync });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/challan/:customerId', verifyToken, async (req, res) => {
  try {
    const challan = await Challan.findOne({ customer: req.params.customerId });
    if (!challan) return res.status(404).json({ message: 'Challan not found' });
    res.json(challan);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/challan/:id', verifyToken, async (req, res) => {
  try {
    const oldChallan = await Challan.findById(req.params.id);
    if (!oldChallan) return res.status(404).json({ message: 'Challan not found' });

    const { stockId, ...updateBody } = req.body;
    const updatedChallan = await Challan.findByIdAndUpdate(
      req.params.id,
      { $set: updateBody },
      { returnDocument: 'after' }
    );

    let stockSync = { deducted: false, reason: 'unchanged' };
    try {
      const nextDetails = updatedChallan.details || {};
      const nextEngine = updatedChallan.engine || {};
      const newMatch = await findMatchingEvStockForChallan({
        stockId,
        details: nextDetails,
        engine: nextEngine,
        allowedStatuses: ['Available', 'Sold']
      });

      const oldStockIdStr = oldChallan.deductedStockId ? String(oldChallan.deductedStockId) : null;
      const newStockIdStr = newMatch?.stock?._id ? String(newMatch.stock._id) : null;

      // Release previously deducted stock if switching to a different vehicle unit (or Bajaj)
      if (oldStockIdStr && oldStockIdStr !== newStockIdStr) {
        await VehicleStock.findByIdAndUpdate(oldStockIdStr, { $set: { status: 'Available' } });
      } else if (!oldStockIdStr && oldChallan.engine?.frameNo) {
        const oldFrameNorm = normalizeSerialCode(oldChallan.engine.frameNo);
        const newFrameNorm = normalizeSerialCode(nextEngine.frameNo);
        if (oldFrameNorm && oldFrameNorm !== newFrameNorm) {
          await VehicleStock.findOneAndUpdate({ chassisNo: oldFrameNorm }, { $set: { status: 'Available' } });
        }
      }

      if (newMatch?.stock) {
        const updatedStock = await VehicleStock.findByIdAndUpdate(
          newMatch.stock._id,
          { $set: { status: 'Sold' } },
          { returnDocument: 'after' }
        );
        await Challan.findByIdAndUpdate(updatedChallan._id, {
          $set: { deductedStockId: newMatch.stock._id, deductedMatchType: newMatch.matchType }
        });
        stockSync = {
          deducted: true,
          stockId: newMatch.stock._id,
          chassisNo: updatedStock?.chassisNo || newMatch.stock.chassisNo,
          matchType: newMatch.matchType
        };
      } else if (newMatch?.skipped) {
        await Challan.findByIdAndUpdate(updatedChallan._id, {
          $set: { deductedStockId: null, deductedMatchType: '' }
        });
        stockSync = { deducted: false, reason: newMatch.reason };
      }
    } catch (syncErr) {
      console.error('[CHALLAN UPDATE] Stock sync error:', syncErr);
    }

    res.json({ ...updatedChallan.toObject(), stockSync });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// --- Bulk Stock Sync (Fix existing EV challans including typo & last-2-digit matches) ---
app.post('/api/challan/sync-stock', verifyToken, async (req, res) => {
  try {
    const allChallans = await Challan.find().sort({ createdAt: -1 }).lean();
    const updatedUnits = [];
    let alreadySynced = 0;
    let skippedBajaj = 0;
    let unmatched = 0;

    for (const challan of allChallans) {
      const matchRes = await findMatchingEvStockForChallan({
        stockId: challan.deductedStockId,
        details: challan.details,
        engine: challan.engine,
        allowedStatuses: ['Available', 'Sold'],
        fuzzyAllowedStatuses: ['Available', 'Sold']
      });

      if (matchRes.skipped) {
        skippedBajaj += 1;
        continue;
      }

      if (matchRes.stock) {
        if (matchRes.stock.status === 'Available') {
          const updatedStock = await VehicleStock.findOneAndUpdate(
            { _id: matchRes.stock._id, status: 'Available' },
            { $set: { status: 'Sold' } },
            { returnDocument: 'after' }
          );
          if (updatedStock) {
            await Challan.findByIdAndUpdate(challan._id, {
              $set: { deductedStockId: updatedStock._id, deductedMatchType: matchRes.matchType }
            });
            updatedUnits.push({
              challanNo: challan.details?.challanNo,
              challanFrame: challan.engine?.frameNo,
              stockChassis: updatedStock.chassisNo,
              matchType: matchRes.matchType
            });
            continue;
          }
        }
        alreadySynced += 1;
        if (!challan.deductedStockId) {
          await Challan.findByIdAndUpdate(challan._id, {
            $set: { deductedStockId: matchRes.stock._id, deductedMatchType: matchRes.matchType }
          });
        }
      } else {
        unmatched += 1;
      }
    }

    res.json({
      message: `Sync complete. ${updatedUnits.length} available unit(s) marked Sold (${alreadySynced} already synced, ${unmatched} unmatched).`,
      matched: updatedUnits.length,
      alreadySynced,
      skippedBajaj,
      unmatched,
      updatedUnits
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Shared Rollback Helpers (Challan, Agreement, Collections, Ledgers, Stock)
const rollbackAgreementRecord = async (agreement) => {
  if (!agreement) return { collectionsRemoved: 0, ledgersRemoved: 0 };
  const collections = await Collection.find({ agreementId: agreement._id });
  const ledgerIds = collections.map(c => c.ledgerId).filter(Boolean);
  let ledgersRemoved = 0;
  if (ledgerIds.length > 0) {
    const ledgerDel = await Ledger.deleteMany({ _id: { $in: ledgerIds } });
    ledgersRemoved = ledgerDel.deletedCount || 0;
  }
  const colDel = await Collection.deleteMany({ agreementId: agreement._id });
  await Agreement.findByIdAndDelete(agreement._id);
  await Customer.findByIdAndUpdate(agreement.customerId, { $set: { 'pipeline.agreement': false } });
  return { collectionsRemoved: colDel.deletedCount || 0, ledgersRemoved };
};

const rollbackChallanRecord = async (challan) => {
  if (!challan) return { stockRestored: false, agreementRolledBack: false };
  let stockRestored = false;
  if (challan.deductedStockId) {
    const restoredById = await VehicleStock.findByIdAndUpdate(
      challan.deductedStockId,
      { $set: { status: 'Available' } },
      { returnDocument: 'after' }
    );
    stockRestored = Boolean(restoredById);
  } else if (challan.engine?.frameNo) {
    const matchRes = await findMatchingEvStockForChallan({
      details: challan.details,
      engine: challan.engine,
      allowedStatuses: ['Sold']
    });
    if (matchRes?.stock) {
      const restored = await VehicleStock.findByIdAndUpdate(
        matchRes.stock._id,
        { $set: { status: 'Available' } },
        { returnDocument: 'after' }
      );
      stockRestored = Boolean(restored);
    }
  }
  const linkedAgreement = await Agreement.findOne({ customerId: challan.customer });
  let agreementRolledBack = false;
  if (linkedAgreement) {
    await rollbackAgreementRecord(linkedAgreement);
    agreementRolledBack = true;
  }
  await Challan.findByIdAndDelete(challan._id);
  await Customer.findByIdAndUpdate(challan.customer, {
    $set: { 'pipeline.challan': false, 'pipeline.agreement': false }
  });
  return { stockRestored, agreementRolledBack };
};

// Delete entire Customer + full rollback of Challan, Agreement, Stock & Dues collections
app.delete('/api/customers/:id', verifyToken, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    const challans = await Challan.find({ customer: customer._id });
    for (const ch of challans) {
      await rollbackChallanRecord(ch);
    }

    const remainingAgreements = await Agreement.find({ customerId: customer._id });
    for (const ag of remainingAgreements) {
      await rollbackAgreementRecord(ag);
    }

    await Customer.findByIdAndDelete(customer._id);
    res.json({ message: 'Customer and all linked records rolled back and deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rollback & Delete Challan (restores Stock to Available and rolls back linked Agreement if present)
app.delete('/api/challan/:id', verifyToken, async (req, res) => {
  try {
    const challan = await Challan.findById(req.params.id);
    if (!challan) return res.status(404).json({ message: 'Challan not found' });

    const result = await rollbackChallanRecord(challan);
    res.json({ message: 'Challan rolled back and deleted successfully', ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rollback & Delete Agreement (deletes Agreement, reverts dues collections & ledger entries)
app.delete('/api/agreement/:id', verifyToken, async (req, res) => {
  try {
    const agreement = await Agreement.findById(req.params.id);
    if (!agreement) return res.status(404).json({ message: 'Agreement not found' });

    const result = await rollbackAgreementRecord(agreement);
    res.json({ message: 'Agreement rolled back and deleted successfully', ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Agreement Routes ---

app.post('/api/agreement', verifyToken, async (req, res) => {
  try {
    // Auto-generate Agreement ID (starts from 1001)
    const lastAgreement = await Agreement.findOne().sort({ createdAt: -1 });
    let nextNo = 1001;

    if (lastAgreement && lastAgreement.agreementId) {
      const lastNo = parseInt(lastAgreement.agreementId, 10);
      if (!isNaN(lastNo)) {
        nextNo = lastNo + 1;
      }
    }

    const payload = { ...req.body };
    if (!payload.agreementId) {
      payload.agreementId = nextNo.toString();
    }

    const newAgreement = await Agreement.create(payload);
    await Customer.findByIdAndUpdate(payload.customerId, { $set: { 'pipeline.agreement': true } });

    res.status(201).json(newAgreement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/agreement/:customerId', verifyToken, async (req, res) => {
  try {
    const agreement = await Agreement.findOne({ customerId: req.params.customerId });
    if (!agreement) return res.status(404).json({ message: 'Agreement not found' });
    res.json(agreement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all agreements for a specific staff (DSE) by name (case & whitespace tolerant)
app.get('/api/agreements/staff/:name', verifyToken, async (req, res) => {
  try {
    const rawName = decodeURIComponent(req.params.name || '').trim();
    if (!rawName) return res.json([]);
    const escaped = rawName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const nameRegex = new RegExp(`^\\s*${escaped}\\s*$`, 'i');
    const agreements = await Agreement.find({ 'dse.name': { $regex: nameRegex } })
      .populate('customerId')
      .sort({ createdAt: -1 });
    res.json(agreements);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET: All agreements for Registration Queue with enriched data
app.get('/api/agreements/registration-queue', verifyToken, async (req, res) => {
  try {
    const agreements = await Agreement.find()
      .populate('customerId')
      .sort({ createdAt: -1 })
      .lean();

    const customerIds = agreements
      .map((agg) => agg.customerId?._id)
      .filter(Boolean);

    const challans = customerIds.length
      ? await Challan.find(
          { customer: { $in: customerIds } },
          'customer challanId modelName engine.frameNo chassis'
        )
          .sort({ createdAt: -1 })
          .lean()
      : [];

    const challanByCustId = new Map();
    for (const ch of challans) {
      const key = String(ch.customer);
      if (!challanByCustId.has(key)) challanByCustId.set(key, ch);
    }

    const enriched = agreements.map((agg) => {
      const cust = agg.customerId || {};
      const personal = cust.personal || {};
      const fullName =
        [personal.firstName, personal.lastName].filter(Boolean).join(' ').trim() ||
        personal.name ||
        cust.generatedId ||
        'Unknown';
      const challan = challanByCustId.get(String(cust._id));
      return {
        ...agg,
        customerName: fullName,
        customerPhone: personal.phone || '',
        customerGeneratedId: cust.generatedId || '',
        challanId: challan?.challanId || null,
        challanModel: challan?.modelName || null,
        chassis: challan?.engine?.frameNo || challan?.chassis || 'N/A',
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put('/api/agreement/:id', verifyToken, async (req, res) => {
  try {
    const updatedAgreement = await Agreement.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true }
    );
    res.json(updatedAgreement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// --- NEW INVENTORY ROUTES ---

const resolveModelBrand = (model) => {
  if (model?.brand === 'BAJAJ' || model?.brand === 'EV') return model.brand;
  const nameUpper = (model?.name || '').trim().toUpperCase();
  const typeUpper = (model?.type || '').trim().toUpperCase();
  if (nameUpper === 'BAJAJ' || nameUpper.startsWith('BAJAJ ') || typeUpper === 'BAJAJ') return 'BAJAJ';
  return 'EV';
};

// 1. Get Models (Sidebar)
app.get('/api/models', verifyToken, async (req, res) => {
  try {
    const models = await VehicleModel.find().sort({ name: 1 });

    // Add "stockCount" and resolved "brand" ('EV' | 'BAJAJ') to each model
    const modelsWithCount = await Promise.all(models.map(async (model) => {
      const brand = resolveModelBrand(model);
      let count = 0;
      if (brand !== 'BAJAJ') {
        count = await VehicleStock.countDocuments({
          modelId: model._id,
          status: 'Available'
        });
      }
      return { ...model.toObject(), brand, stockCount: count };
    }));

    res.json(modelsWithCount);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Add New Model
app.post('/api/models', verifyToken, async (req, res) => {
  try {
    const { name, type, brand } = req.body;
    const cleanName = (name || '').trim();
    if (!cleanName) return res.status(400).json({ message: 'Model name is required' });
    const existing = await VehicleModel.findOne({ name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (existing) return res.status(400).json({ message: 'Model already exists' });

    const resolvedBrand = brand === 'BAJAJ' ? 'BAJAJ' : 'EV';
    const newModel = await VehicleModel.create({
      name: cleanName.toUpperCase(),
      type: type || (resolvedBrand === 'BAJAJ' ? 'Bajaj' : 'E-Rickshaw'),
      brand: resolvedBrand
    });
    res.status(201).json(newModel);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2.1 Update Model
app.put('/api/models/:id', verifyToken, async (req, res) => {
  try {
    const { name, type, brand } = req.body;
    const updatePayload = {};
    if (name !== undefined) updatePayload.name = String(name).trim().toUpperCase();
    if (type !== undefined) updatePayload.type = type;
    if (brand === 'BAJAJ' || brand === 'EV') updatePayload.brand = brand;
    const updated = await VehicleModel.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true }
    );
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2.2 Delete Model (Only if no stock units exist)
app.delete('/api/models/:id', verifyToken, async (req, res) => {
  try {
    // Security: Deleting a model requires checking if stock exists
    const stockCount = await VehicleStock.countDocuments({ modelId: req.params.id });
    if (stockCount > 0) {
      return res.status(400).json({ message: `Cannot delete model. ${stockCount} units are still in stock.` });
    }
    await VehicleModel.findByIdAndDelete(req.params.id);
    res.json({ message: 'Model deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3.01 Get ALL Stocks for Export
app.get('/api/stocks/all/export', verifyToken, async (req, res) => {
  try {
    const stocks = await VehicleStock.find().populate('modelId').sort({ createdAt: -1 });
    res.json(stocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Get Stocks for a specific Model (Main Dashboard Table)
app.get('/api/stocks/:modelId', verifyToken, async (req, res) => {
  try {
    const stocks = await VehicleStock.find({ modelId: req.params.modelId }).sort({ createdAt: -1 });
    res.json(stocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3.1 Get Stock by Chassis Number (For Agreement Auto-fill)
app.get('/api/stocks/chassis/:chassisNo', verifyToken, async (req, res) => {
  try {
    const cleanChassis = (req.params.chassisNo || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const stock = await VehicleStock.findOne({ chassisNo: cleanChassis }).populate('modelId');
    if (!stock) return res.status(404).json({ message: 'Stock not found' });
    res.json(stock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3.1.5 Get ALL stocks (Used for Invoice where stock might be 'Sold')
app.get('/api/all-stocks', verifyToken, async (req, res) => {
  try {
    const stocks = await VehicleStock.find().populate('modelId').sort({ createdAt: -1 });
    res.json(stocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3.2 Get ALL available stocks (For Challan Auto-fill)
app.get('/api/available-stocks', verifyToken, async (req, res) => {
  try {
    const stocks = await VehicleStock.find({ status: 'Available' }).populate('modelId');
    res.json(stocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Add Specific Stock Unit
app.post('/api/stocks', verifyToken, async (req, res) => {
  try {
    const {
      modelId, variant, voltage,
      chassisNo, motorNo, batteryNo, batteryCompany,
      chargerNo, chargerCompany, color, status,
      rate, freight, purchaseRate, hsn,
      exShowroom, insurance, rto, permit
    } = req.body;

    const cleanChassisNo = chassisNo ? chassisNo.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : '';
    if (!cleanChassisNo) {
      return res.status(400).json({ message: 'Chassis Number is required' });
    }
    const existingItem = await VehicleStock.findOne({ chassisNo: cleanChassisNo });
    if (existingItem) {
      return res.status(400).json({ message: 'Vehicle with this Chassis Number already exists' });
    }

    const newStock = await VehicleStock.create({
      modelId,
      variant,
      voltage: voltage ? String(voltage).trim() : '',
      chassisNo: cleanChassisNo,
      motorNo: motorNo ? String(motorNo).trim() : '',
      batteryNo: batteryNo ? String(batteryNo).trim() : '',
      batteryCompany: batteryCompany ? String(batteryCompany).trim() : '',
      chargerNo: chargerNo ? String(chargerNo).trim() : '',
      chargerCompany: chargerCompany ? String(chargerCompany).trim() : '',
      color,
      status: ['Available', 'Sold', 'Booked'].includes(status) ? status : 'Available',
      rate: Number(rate) || 0,
      freight: Number(freight) || 0,
      purchaseRate: Number(purchaseRate) || 0,
      hsn: hsn ? String(hsn).trim() : '',
      exShowroom: Number(exShowroom) || 0,
      insurance: Number(insurance) || 0,
      rto: Number(rto) || 0,
      permit: Number(permit) || 0
    });

    res.status(201).json(newStock);
  } catch (error) {
    console.error("Stock Add Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5. Delete Stock Unit
app.delete('/api/stocks/:id', verifyToken, async (req, res) => {
  try {
    await VehicleStock.findByIdAndDelete(req.params.id);
    res.json({ message: 'Stock unit deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Update Stock (e.g., mark as sold)
app.put('/api/stocks/:id', verifyToken, async (req, res) => {
  try {
    const updateData = { ...req.body };
    if (updateData.chassisNo) {
      updateData.chassisNo = updateData.chassisNo.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    }
    if (updateData.voltage !== undefined) updateData.voltage = String(updateData.voltage).trim();
    if (updateData.batteryNo !== undefined) updateData.batteryNo = String(updateData.batteryNo).trim();
    if (updateData.batteryCompany !== undefined) updateData.batteryCompany = String(updateData.batteryCompany).trim();
    if (updateData.motorNo !== undefined) updateData.motorNo = String(updateData.motorNo).trim();
    if (updateData.chargerNo !== undefined) updateData.chargerNo = String(updateData.chargerNo).trim();
    if (updateData.chargerCompany !== undefined) updateData.chargerCompany = String(updateData.chargerCompany).trim();
    if (updateData.rate !== undefined) updateData.rate = Number(updateData.rate) || 0;
    if (updateData.freight !== undefined) updateData.freight = Number(updateData.freight) || 0;
    if (updateData.purchaseRate !== undefined) updateData.purchaseRate = Number(updateData.purchaseRate) || 0;

    const updatedStock = await VehicleStock.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );
    res.json(updatedStock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// 7. Aggregate Inventory (For Sales/Challan Dropdowns)
app.get('/api/inventory', verifyToken, async (req, res) => {
  try {
    const models = await VehicleModel.find().sort({ name: 1 });
    const inventory = await Promise.all(models.map(async (model) => {
      const brand = resolveModelBrand(model);
      const stocks = await VehicleStock.find({
        modelId: model._id,
        status: 'Available'
      });
      // Extract unique colors from stock units
      const uniqueColors = [...new Set(stocks.map(s => s.color).filter(c => c))];

      const firstStock = stocks[0] || {};

      return {
        _id: model._id,
        modelName: model.name, // Maps to 'modelName' context in Sales.jsx
        brand,
        type: model.type,
        availableCount: brand === 'BAJAJ' ? 0 : stocks.length,
        colors: uniqueColors,
        pricing: {
          exShowroom: firstStock.exShowroom || 0,
          insurance: firstStock.insurance || 0,
          rto: firstStock.rto || 0,
          permit: firstStock.permit || 0,
          purchaseRate: firstStock.purchaseRate || 0
        }
      };
    }));
    res.json(inventory);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 8. Sales Analytics Aggregator (Full Financial, Challan, Agreement, Expense & Stock Analysis)
app.get('/api/analytics/sales', verifyToken, async (req, res) => {
  try {
    const { range, month, year } = req.query;
    let challanQuery = {};
    let expenseQuery = {};
    const now = new Date();
    const monthsFull = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const shortToFull = { "Jan": "January", "Feb": "February", "Mar": "March", "Apr": "April", "May": "May", "Jun": "June", "Jul": "July", "Aug": "August", "Sep": "September", "Oct": "October", "Nov": "November", "Dec": "December" };
    const monthNameToNum = {};
    monthsFull.forEach((m, idx) => { monthNameToNum[m.toLowerCase()] = idx + 1; });

    const activeRange = range || 'All Time';

    if (activeRange === 'This Month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      challanQuery['details.challanDate'] = { $gte: start, $lte: end };
      expenseQuery.month = monthsFull[now.getMonth()];
      expenseQuery.year = now.getFullYear();
    } else if (activeRange === 'Last Month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      challanQuery['details.challanDate'] = { $gte: start, $lte: end };
      expenseQuery.month = monthsFull[start.getMonth()];
      expenseQuery.year = start.getFullYear();
    } else if (activeRange === 'Custom Month' && month && year) {
      const monthIdx = new Date(`${month} 1, 2000`).getMonth();
      const start = new Date(Number(year), monthIdx, 1);
      const end = new Date(Number(year), monthIdx + 1, 0, 23, 59, 59, 999);
      challanQuery['details.challanDate'] = { $gte: start, $lte: end };
      expenseQuery.month = shortToFull[month] || month;
      expenseQuery.year = Number(year);
    }

    const isAllTime = activeRange === 'All Time';

    const [challans, expenses, allCustomers, allAgreementsCount, allChallansCount, allVehicleModelsList, allVehicleStocksList] = await Promise.all([
      Challan.find(challanQuery).populate('customer', 'personal address generatedId').lean(),
      Expense.find(expenseQuery).lean(),
      Customer.find({}, 'pipeline').lean(),
      Agreement.countDocuments(),
      Challan.countDocuments(),
      VehicleModel.find({}, 'name type brand').lean(),
      VehicleStock.find({}, 'modelId status').populate('modelId', 'name type brand').lean(),
    ]);

    const customerIds = challans.map(c => c.customer?._id || c.customer).filter(Boolean);
    const challanMapByCust = {};
    challans.forEach(c => {
      const cid = (c.customer?._id || c.customer)?.toString();
      if (cid) {
        challanMapByCust[cid] = {
          challanNo: c.details?.challanNo,
          challanDate: c.details?.challanDate ? new Date(c.details.challanDate) : new Date(c.createdAt),
          make: c.details?.make || '',
          model: c.details?.model || '',
          variant: c.details?.variant || '',
          dto: c.details?.dto || 'PATNA',
        };
      }
    });

    const agreementQuery = isAllTime ? {} : { customerId: { $in: customerIds } };
    const agreements = await Agreement.find(agreementQuery)
      .populate('customerId', 'personal address generatedId')
      .sort({ createdAt: 1 })
      .lean();

    const totalExpenses = expenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

    // Expense breakdown by category
    const expCatMap = {};
    expenses.forEach(exp => {
      const cat = exp.category || 'Others';
      if (!expCatMap[cat]) expCatMap[cat] = { name: cat, amount: 0, count: 0 };
      expCatMap[cat].amount += Number(exp.amount) || 0;
      expCatMap[cat].count += 1;
    });
    const expenseByCategory = Object.values(expCatMap).sort((a, b) => b.amount - a.amount);

    // Financial KPI aggregation
    const stats = agreements.reduce((acc, curr) => {
      const profit = parseFloat(curr.dse?.finalNetProfit) || 0;
      const onRoad = parseFloat(curr.model?.onRoadPrice) || 0;
      const loanAmt = parseFloat(curr.loan?.amount) || 0;
      const paidAmt = parseFloat(curr.payment?.paidAmount) || 0;
      const duesAmt = parseFloat(curr.payment?.netDues) || 0;
      const tdsAmt = parseFloat(curr.dse?.tds) || 0;
      const dseComm = parseFloat(curr.dse?.dseCommission) || 0;

      acc.netProfit += profit;
      acc.totalRevenue += onRoad;
      acc.totalLoan += loanAmt;
      acc.totalPaid += paidAmt;
      acc.pendingDues += duesAmt;
      acc.tds += tdsAmt;
      acc.dseComm += dseComm;

      if (curr.agreementType === 'TYPE2') {
        acc.evNetProfit += profit;
        acc.evRevenue += onRoad;
        acc.evUnits += 1;
      } else {
        acc.bajajNetProfit += profit;
        acc.bajajRevenue += onRoad;
        acc.bajajUnits += 1;
      }
      return acc;
    }, {
      netProfit: 0, evNetProfit: 0, bajajNetProfit: 0,
      evRevenue: 0, bajajRevenue: 0, evUnits: 0, bajajUnits: 0,
      totalRevenue: 0, totalLoan: 0, totalPaid: 0,
      tds: 0, pendingDues: 0, dseComm: 0
    });

    const netAfterExpense = stats.netProfit - totalExpenses;

    // Chronological Monthly Financials (ALWAYS All-Time across months so single-month filters still show the full multi-month graph)
    const [allChallansForTrend, allAgreementsForTrend, allExpensesForTrend] = isAllTime
      ? [challans, agreements, expenses]
      : await Promise.all([
        Challan.find({}, 'customer details.challanDate createdAt').lean(),
        Agreement.find({}, 'customerId agreementType model.onRoadPrice dse.finalNetProfit createdAt').lean(),
        Expense.find({}, 'month year amount').lean(),
      ]);

    const allChallanDateByCust = {};
    allChallansForTrend.forEach(c => {
      const cid = (c.customer?._id || c.customer)?.toString();
      if (cid) {
        allChallanDateByCust[cid] = c.details?.challanDate ? new Date(c.details.challanDate) : new Date(c.createdAt);
      }
    });

    const monthlyMap = {};
    const ensureMonth = (ym, label) => {
      if (!monthlyMap[ym]) {
        monthlyMap[ym] = { monthKey: ym, name: label, revenue: 0, expenses: 0, profit: 0, units: 0, evProfit: 0, bajajProfit: 0 };
      }
    };

    allAgreementsForTrend.forEach(agg => {
      const cid = (agg.customerId?._id || agg.customerId)?.toString();
      const dt = (cid && allChallanDateByCust[cid]) || new Date(agg.createdAt);
      if (isNaN(dt.getTime())) return;
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      ensureMonth(ym, label);

      const rev = parseFloat(agg.model?.onRoadPrice) || 0;
      const prof = parseFloat(agg.dse?.finalNetProfit) || 0;
      monthlyMap[ym].revenue += rev;
      monthlyMap[ym].profit += prof;
      monthlyMap[ym].units += 1;
      if (agg.agreementType === 'TYPE2') monthlyMap[ym].evProfit += prof;
      else monthlyMap[ym].bajajProfit += prof;
    });

    allExpensesForTrend.forEach(exp => {
      const mNum = monthNameToNum[String(exp.month || '').trim().toLowerCase()];
      const yNum = Number(exp.year);
      if (!mNum || !yNum) return;
      const ym = `${yNum}-${String(mNum).padStart(2, '0')}`;
      const dt = new Date(yNum, mNum - 1, 1);
      const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      ensureMonth(ym, label);
      monthlyMap[ym].expenses += Number(exp.amount) || 0;
    });

    const financialMixedData = Object.values(monthlyMap).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

    // Model Breakdown (Units, Revenue, Profit) with clean Brand tag ('EV' | 'BAJAJ')
    const modelMap = {};
    agreements.forEach(agg => {
      const name = String(agg.model?.name || 'Unknown').trim().toUpperCase();
      const brand = agg.agreementType === 'TYPE2' ? 'EV' : 'BAJAJ';
      const key = `${brand}::${name}`;
      if (!modelMap[key]) modelMap[key] = { name, brand, value: 0, revenue: 0, profit: 0 };
      modelMap[key].value += 1;
      modelMap[key].revenue += parseFloat(agg.model?.onRoadPrice) || 0;
      modelMap[key].profit += parseFloat(agg.dse?.finalNetProfit) || 0;
    });
    const modelDistribution = Object.values(modelMap).sort((a, b) => b.value - a.value);
    const evModelDistribution = modelDistribution.filter(m => m.brand === 'EV');
    const bajajModelDistribution = modelDistribution.filter(m => m.brand === 'BAJAJ');

    // Financier Breakdown (Units, Loan, Profit)
    const financierMap = {};
    agreements.forEach(agg => {
      const fin = normalizeFinancierName(agg.loan?.bankName);
      if (!financierMap[fin]) financierMap[fin] = { name: fin, units: 0, loan: 0, profit: 0 };
      financierMap[fin].units += 1;
      financierMap[fin].loan += parseFloat(agg.loan?.amount) || 0;
      financierMap[fin].profit += parseFloat(agg.dse?.finalNetProfit) || 0;
    });
    const financierBreakdown = Object.values(financierMap).sort((a, b) => b.units - a.units);

    // Challan Make, Variant & DTO breakdown
    const dtoMap = {};
    const variantMap = {};
    challans.forEach(c => {
      const dtoRaw = String(c.details?.dto || 'PATNA').trim().toUpperCase();
      const dto = dtoRaw.length <= 1 ? 'OTHER' : dtoRaw;
      dtoMap[dto] = (dtoMap[dto] || 0) + 1;

      const v = normalizeVariantLabel(c.details?.variant);
      variantMap[v] = (variantMap[v] || 0) + 1;
    });

    // Recent Sales Transactions (with real Customer names & Challan dates)
    const recentSales = [...agreements]
      .sort((a, b) => {
        const ca = (a.customerId?._id || a.customerId)?.toString();
        const cb = (b.customerId?._id || b.customerId)?.toString();
        const da = (ca && challanMapByCust[ca]?.challanDate) || new Date(a.createdAt);
        const db = (cb && challanMapByCust[cb]?.challanDate) || new Date(b.createdAt);
        return db.getTime() - da.getTime();
      })
      .slice(0, 12)
      .map(agg => {
        const cid = (agg.customerId?._id || agg.customerId)?.toString();
        const ch = cid ? challanMapByCust[cid] : null;
        const p = agg.customerId?.personal;
        const customerName = p ? `${p.firstName || ''} ${p.lastName || ''}`.trim() : 'Customer';
        const onRoad = parseFloat(agg.model?.onRoadPrice) || 0;
        const profit = parseFloat(agg.dse?.finalNetProfit) || 0;
        const dues = parseFloat(agg.payment?.netDues) || 0;
        return {
          id: agg.agreementId || agg._id.toString().slice(-6).toUpperCase(),
          customer: customerName,
          model: agg.model?.name || ch?.model || '-',
          financier: normalizeFinancierName(agg.loan?.bankName),
          date: (ch?.challanDate || new Date(agg.createdAt)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }),
          rawAmount: onRoad,
          rawProfit: profit,
          rawDues: dues,
          status: dues <= 0 ? 'Paid' : 'Pending',
        };
      });

    // DSE Performance
    const dseMap = {};
    agreements.forEach(agg => {
      const name = String(agg.dse?.name || '').trim().toUpperCase() || 'SHOWROOM / DIRECT';
      if (!dseMap[name]) dseMap[name] = { name, closed: 0, revenue: 0, profit: 0 };
      dseMap[name].closed += 1;
      dseMap[name].revenue += parseFloat(agg.model?.onRoadPrice) || 0;
      dseMap[name].profit += parseFloat(agg.dse?.finalNetProfit) || 0;
    });
    const dsePerformance = Object.values(dseMap).sort((a, b) => b.closed - a.closed);

    // Broker Leaderboard
    const brokerStats = {};
    agreements.forEach(agg => {
      const raw = String(agg.broker?.name || '').trim().toUpperCase();
      const name = (!raw || raw === 'NA' || raw === 'N/A') ? 'DIRECT' : raw;
      brokerStats[name] = (brokerStats[name] || 0) + 1;
    });
    const brokerData = Object.entries(brokerStats)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Pipeline Funnel
    const pendingChallan = allCustomers.filter(c => !c.pipeline?.challan).length;
    const pendingAgreement = allCustomers.filter(c => c.pipeline?.challan && !c.pipeline?.agreement).length;
    const completedPipeline = allCustomers.filter(c => c.pipeline?.agreement).length;

    const funnelData = [
      { name: 'Customers', value: allCustomers.length },
      { name: 'Challans', value: allChallansCount },
      { name: 'Agreements', value: allAgreementsCount },
    ];

    // Live Rajhans (EV) Physical Stock vs Bajaj Catalog Summary (Strictly Separated)
    const evStockMap = {};
    const bajajCatalogMap = {};
    allVehicleModelsList.forEach(m => {
      if (!m.name) return;
      if (resolveModelBrand(m) === 'BAJAJ') {
        const clean = m.name.trim().toUpperCase();
        bajajCatalogMap[clean] = { name: clean, challanCount: 0, soldCount: 0, revenue: 0, profit: 0 };
      } else {
        evStockMap[m.name] = { name: m.name, count: 0, sold: 0 };
      }
    });

    let totalAvailable = 0;
    let soldStockCount = 0;
    allVehicleStocksList.forEach(st => {
      if (st.modelId && resolveModelBrand(st.modelId) === 'BAJAJ') return;
      const mName = st.modelId?.name || 'Other';
      if (!evStockMap[mName]) evStockMap[mName] = { name: mName, count: 0, sold: 0 };
      if (st.status === 'Available') {
        evStockMap[mName].count += 1;
        totalAvailable += 1;
      } else if (st.status === 'Sold') {
        evStockMap[mName].sold += 1;
        soldStockCount += 1;
      }
    });

    challans.forEach(c => {
      if (String(c.details?.make || '').toUpperCase() !== 'BAJAJ') return;
      const mName = String(c.details?.model || 'BAJAJ').trim().toUpperCase();
      if (!bajajCatalogMap[mName]) bajajCatalogMap[mName] = { name: mName, challanCount: 0, soldCount: 0, revenue: 0, profit: 0 };
      bajajCatalogMap[mName].challanCount += 1;
    });
    bajajModelDistribution.forEach(bm => {
      if (!bajajCatalogMap[bm.name]) bajajCatalogMap[bm.name] = { name: bm.name, challanCount: 0, soldCount: 0, revenue: 0, profit: 0 };
      bajajCatalogMap[bm.name].soldCount = bm.value;
      bajajCatalogMap[bm.name].revenue = bm.revenue;
      bajajCatalogMap[bm.name].profit = bm.profit;
    });

    const availablePerModel = Object.values(evStockMap).sort((a, b) => b.count - a.count || b.sold - a.sold);
    const bajajCatalogSummary = Object.values(bajajCatalogMap).sort((a, b) => b.challanCount - a.challanCount || b.soldCount - a.soldCount);

    // Recent Floor Activity
    const [recentLeads, recentBookings, recentAgreements, recentExps] = await Promise.all([
      Customer.find().sort({ createdAt: -1 }).limit(4).lean(),
      Challan.find().sort({ createdAt: -1 }).limit(4).populate('customer').lean(),
      Agreement.find().sort({ createdAt: -1 }).limit(4).populate('customerId').lean(),
      Expense.find().sort({ createdAt: -1 }).limit(4).lean(),
    ]);

    const recentActivity = [
      ...recentLeads.map(l => ({
        text: `Customer: ${l.personal?.firstName || ''} ${l.personal?.lastName || ''}`.trim(),
        time: l.createdAt,
        type: 'info'
      })),
      ...recentBookings.map(b => ({
        text: `Challan #${b.details?.challanNo || ''}: ${b.customer?.personal?.firstName || 'Customer'} (${b.details?.model || ''})`,
        time: b.createdAt,
        type: 'warning'
      })),
      ...recentAgreements.map(a => ({
        text: `Agreement #${a.agreementId || ''}: ${a.customerId?.personal?.firstName || 'Customer'} (${a.model?.name || ''})`,
        time: a.createdAt,
        type: 'success'
      })),
      ...recentExps.map(e => ({
        text: `Expense (${e.category}): ₹${Number(e.amount || 0).toLocaleString('en-IN')}`,
        time: e.createdAt,
        type: 'expense'
      }))
    ]
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 10)
      .map(act => ({
        ...act,
        time: new Date(act.time).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      }));

    res.json({
      summary: {
        netProfit: stats.netProfit,
        evNetProfit: stats.evNetProfit,
        bajajNetProfit: stats.bajajNetProfit,
        evRevenue: stats.evRevenue,
        bajajRevenue: stats.bajajRevenue,
        evUnits: stats.evUnits,
        bajajUnits: stats.bajajUnits,
        totalRevenue: stats.totalRevenue,
        totalLoan: stats.totalLoan,
        totalPaid: stats.totalPaid,
        pendingDues: stats.pendingDues,
        tds: stats.tds,
        dseComm: stats.dseComm,
        totalExpenses,
        expenseCount: expenses.length,
        netAfterExpense,
        agreementsCount: agreements.length,
        challansCount: challans.length,
        pendingChallan,
        pendingAgreement,
        completedPipeline,
      },
      financialMixedData,
      expenseByCategory,
      financierBreakdown,
      modelDistribution,
      evModelDistribution,
      bajajModelDistribution,
      dtoBreakdown: Object.entries(dtoMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      variantBreakdown: Object.entries(variantMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      recentSales,
      dsePerformance,
      recentActivity,
      funnelData,
      brokerData,
      availablePerModel,
      bajajCatalogSummary,
      totalAvailable,
      totalSoldStock: soldStockCount,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Dues & Collections Routes ---

app.get('/api/dues/fix-balances', verifyToken, async (req, res) => {
  try {
    const agreements = await Agreement.find({});
    for (let agg of agreements) {
      const collections = await Collection.find({ agreementId: agg._id });
      const totalCollected = collections.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const initialDues = parseFloat(agg.payment.dues) || 0;
      const newNetDues = Math.max(0, initialDues - totalCollected);

      await Agreement.findByIdAndUpdate(agg._id, {
        $set: { 'payment.netDues': newNetDues.toString() }
      });
    }
    res.json({ message: 'All balances recalculated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/dues', verifyToken, async (req, res) => {
  try {
    const agreements = await Agreement.find({
      'payment.netDues': { $exists: true, $nin: ['', null, '0', '0.00'] }
    }).populate('customerId').sort({ createdAt: -1 });

    const pendingDues = agreements.filter(d => (parseFloat(d.payment?.netDues) || 0) > 0);

    const formattedDues = pendingDues.map(d => {
      const downPayment = parseFloat(d.payment?.downPayment) || 0;
      const initialDues = parseFloat(d.payment?.dues) || 0;
      const paidAtAgreement = parseFloat(d.payment?.paidAmount) || 0;
      const balance = parseFloat(d.payment?.netDues) || 0;
      const collectedLater = Math.max(0, initialDues - balance);
      const totalPaidTowardsDown = paidAtAgreement + collectedLater;
      return {
        id: d.agreementId || d._id,
        mongodbId: d._id,
        customer: d.customerId
          ? `${d.customerId.personal?.firstName || ''} ${d.customerId.personal?.lastName || ''}`.trim()
          : 'Unknown Customer',
        phone: d.customerId?.personal?.mobile || d.customerId?.personal?.phone || 'N/A',
        model: d.model?.name || 'N/A',
        agreementType: d.agreementType || 'NORMAL',
        totalAmount: parseFloat(d.model?.onRoadPrice) || downPayment || 0,
        downPayment,
        initialDues,
        paidAmount: totalPaidTowardsDown,
        balance
      };
    });

    res.json(formattedDues);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dues/collect', verifyToken, async (req, res) => {
  try {
    const { agreementId, amount, method, date } = req.body;
    const payAmount = Number(amount);
    if (!agreementId || isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Please enter a valid payment amount greater than 0.' });
    }

    const agreement = await Agreement.findById(agreementId).populate('customerId');
    if (!agreement) return res.status(404).json({ message: 'Agreement not found' });

    const currentBalance = parseFloat(agreement.payment?.netDues) || 0;
    if (payAmount > currentBalance + 0.01) {
      return res.status(400).json({ message: `Payment (₹${payAmount}) cannot exceed pending balance (₹${currentBalance}).` });
    }

    // 1. Calculate Ledger Running Balance
    const lastEntry = await Ledger.findOne().sort({ date: -1, createdAt: -1 });
    const previousBalance = lastEntry ? lastEntry.balance : 0;
    const newBalance = previousBalance + payAmount;

    const customerName = agreement.customerId
      ? `${agreement.customerId.personal?.firstName || ''} ${agreement.customerId.personal?.lastName || ''}`.trim()
      : 'Customer';

    // 2. Create Ledger Entry (includes required transactionPurpose)
    const ledgerEntry = await Ledger.create({
      date: date ? new Date(date) : new Date(),
      description: `Dues collection from Agreement #${agreement.agreementId || agreement._id}`,
      category: 'Collection',
      type: 'Credit',
      transactionPurpose: 'Payment Received',
      amount: payAmount,
      balance: newBalance,
      partyName: customerName || 'Customer',
      paymentMethod: method || 'Cash'
    });

    // 3. Create Collection Entry
    const collection = await Collection.create({
      agreementId: agreement._id,
      customerId: agreement.customerId?._id || agreement.customerId,
      amount: payAmount,
      method: method || 'Cash',
      date: date ? new Date(date) : new Date(),
      ledgerId: ledgerEntry._id
    });

    // 4. Update Agreement Balance (only netDues)
    const newDues = Math.max(0, currentBalance - payAmount).toFixed(2);

    await Agreement.findByIdAndUpdate(agreementId, {
      $set: {
        'payment.netDues': newDues
      }
    });

    res.json({ message: 'Payment recorded successfully', newDues: Number(newDues), collectionId: collection._id });
  } catch (error) {
    console.error('Dues Collect Error:', error);
    res.status(500).json({ message: error.message || 'Failed to record dues payment' });
  }
});

app.delete('/api/dues/history/:id', verifyToken, async (req, res) => {
  try {
    const collectionId = req.params.id;
    const collection = await Collection.findById(collectionId);

    if (!collection) {
      return res.status(404).json({ message: 'Collection not found' });
    }

    const agreement = await Agreement.findById(collection.agreementId);
    if (agreement) {
      // Revert Agreement Balance (only netDues)
      const newDues = ((parseFloat(agreement.payment?.netDues) || 0) + collection.amount).toFixed(2);

      await Agreement.findByIdAndUpdate(agreement._id, {
        $set: {
          'payment.netDues': newDues
        }
      });
    }

    // Delete associated Ledger Entry if exists
    if (collection.ledgerId) {
      await Ledger.findByIdAndDelete(collection.ledgerId);
    }

    // Delete Collection
    await Collection.findByIdAndDelete(collectionId);

    res.json({ message: 'Payment deleted and balance reverted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/dues/history', verifyToken, async (req, res) => {
  try {
    const showAll = req.query.limit === 'all';
    const query = Collection.find().sort({ date: -1, createdAt: -1 }).populate('customerId').populate('agreementId', 'agreementId model.name');
    if (!showAll) query.limit(25);
    const history = await query;

    const formattedHistory = history.map(h => ({
      id: h._id,
      agreementNo: h.agreementId?.agreementId || '-',
      model: h.agreementId?.model?.name || '',
      customer: h.customerId
        ? `${h.customerId.personal?.firstName || ''} ${h.customerId.personal?.lastName || ''}`.trim()
        : 'Unknown Customer',
      date: h.date ? new Date(h.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-',
      rawDate: h.date,
      amount: h.amount,
      method: h.method
    }));

    res.json(formattedHistory);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Employee Routes ---

// --- Helpers for ShivanshApp User <-> Employee & Enquiry Integration ---
const PAST_EMPLOYEE_STATUSES = new Set(['Suspended', 'Terminated', 'Left']);
const normalizePhoneLast10 = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};
const normalizeFullName = (raw) => String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
const matchEmployeeToAppUser = (emp, appUsers) => {
  if (!Array.isArray(appUsers) || appUsers.length === 0) return null;
  if (emp?.professional?.appUserId) {
    const byId = appUsers.find((u) => Number(u.id) === Number(emp.professional.appUserId));
    if (byId) return byId;
  }
  const empPhone = normalizePhoneLast10(emp?.personal?.phone);
  if (empPhone && empPhone.length >= 10) {
    const byPhone = appUsers.find((u) => normalizePhoneLast10(u.mobile) === empPhone);
    if (byPhone) return byPhone;
  }
  const empName = normalizeFullName(`${emp?.personal?.firstName || ''} ${emp?.personal?.lastName || ''}`);
  if (empName) {
    const byName = appUsers.find((u) => normalizeFullName(u.name) === empName);
    if (byName) return byName;
  }
  return null;
};
const formatISTTimeLabel = (isoStr) => {
  if (!isoStr) return '--:--';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '--:--';
  return new Date(d.getTime() + IST_OFFSET_MS).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  });
};
const computeWorkHoursLabel = (checkInIso, checkOutIso) => {
  if (!checkInIso || !checkOutIso) return checkInIso ? 'In Field' : '--';
  const diffMs = new Date(checkOutIso).getTime() - new Date(checkInIso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return '--';
  const mins = Math.round(diffMs / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};
const getNextAppDocId = async (appDb, collectionName) => {
  const top = await appDb.collection(collectionName).find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).toArray();
  return Number(top[0]?.id || 0) + 1;
};

app.get('/api/employees', verifyToken, async (req, res) => {
  try {
    const employees = await Employee.find().sort({ 'professional.joinDate': -1 }).lean();
    res.json(employees);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Unified Staff Attendance Summary (backed by ShivanshApp MongoDB)
app.get('/api/employees/attendance-summary', verifyToken, async (req, res) => {
  try {
    const todayIST = getISTDateStr();
    const requestedMonth = /^\d{4}-\d{2}$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : todayIST.slice(0, 7);

    const [y, m] = requestedMonth.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const isCurrentMonth = requestedMonth === todayIST.slice(0, 7);
    const isFutureMonth = requestedMonth > todayIST.slice(0, 7);
    const elapsedDays = isFutureMonth ? 0 : isCurrentMonth ? Math.min(daysInMonth, Number(todayIST.slice(8, 10))) : daysInMonth;

    const [employees, appDb] = await Promise.all([
      Employee.find().sort({ 'professional.joinDate': -1 }).lean(),
      connectAppDB(),
    ]);

    let appUsers = [];
    let appAttendance = [];
    if (appDb) {
      [appUsers, appAttendance] = await Promise.all([
        appDb.collection('users').find({}, { projection: { _id: 0, pin_hash: 0 } }).toArray(),
        appDb.collection('attendance').find({}, { projection: { _id: 0 } }).sort({ attendance_date: -1, check_in_at: -1 }).toArray(),
      ]);
    }

    const attByUserId = new Map();
    for (const rec of appAttendance) {
      const uid = Number(rec.user_id);
      if (!attByUserId.has(uid)) attByUserId.set(uid, []);
      attByUserId.get(uid).push(rec);
    }

    const matchedAppIds = new Set();
    const byEmployeeId = {};
    let activeLinkedCount = 0;
    let presentTodayLinked = 0;
    let totalMonthPresentLinked = 0;

    for (const emp of employees) {
      const empId = String(emp._id);
      const isPast = PAST_EMPLOYEE_STATUSES.has(emp.professional?.status);
      const appUser = matchEmployeeToAppUser(emp, appUsers);
      const userRecords = appUser ? (attByUserId.get(Number(appUser.id)) || []) : [];
      if (appUser) matchedAppIds.add(Number(appUser.id));

      const todayRec = userRecords.find((r) => r.attendance_date === todayIST) || null;
      const monthRecords = userRecords.filter((r) => String(r.attendance_date || '').startsWith(requestedMonth));
      const monthDayNumbers = [...new Set(monthRecords.map((r) => Number(String(r.attendance_date).slice(8, 10))).filter((n) => n >= 1 && n <= 31))].sort((a, b) => a - b);

      // Build last 14 days grid up to todayIST
      const recent14 = [];
      const recMap = new Map(userRecords.map((r) => [r.attendance_date, r]));
      for (let i = 13; i >= 0; i--) {
        const dStr = addDaysToDateStr(todayIST, -i);
        const rec = recMap.get(dStr);
        recent14.push({
          date: dStr,
          status: rec ? (rec.status === 'checked_out' ? 'checked_out' : 'present') : 'absent',
        });
      }

      const monthRate = elapsedDays > 0 && appUser
        ? Math.min(100, Math.round((monthDayNumbers.length / elapsedDays) * 100))
        : 0;

      if (!isPast && appUser) {
        activeLinkedCount += 1;
        if (todayRec) presentTodayLinked += 1;
        totalMonthPresentLinked += monthDayNumbers.length;
      }

      byEmployeeId[empId] = {
        employeeId: empId,
        appLinked: Boolean(appUser),
        appUser: appUser
          ? {
              id: appUser.id,
              name: appUser.name,
              mobile: appUser.mobile,
              role: appUser.role,
              employee_code: appUser.employee_code,
              is_active: Boolean(appUser.is_active),
              device_name: appUser.device_name || null,
            }
          : null,
        todayRecord: todayRec
          ? {
              ...todayRec,
              checkInTime: formatISTTimeLabel(todayRec.check_in_at),
              checkOutTime: todayRec.check_out_at ? formatISTTimeLabel(todayRec.check_out_at) : null,
            }
          : null,
        month: requestedMonth,
        monthPresentDays: monthDayNumbers.length,
        monthDayNumbers,
        elapsedDays,
        monthRate,
        totalPresentDays: userRecords.length,
        recent14,
      };
    }

    // Also calculate raw App field staff metrics (for all active staff in shivanshApp, including not-yet-registered in Desktop)
    const activeAppStaff = appUsers.filter((u) => u.is_active && u.role !== 'admin');
    const appTodayStaffIds = new Set(
      appAttendance.filter((a) => a.attendance_date === todayIST).map((a) => Number(a.user_id))
    );
    const presentTodayAllAppStaff = activeAppStaff.filter((u) => appTodayStaffIds.has(Number(u.id))).length;
    const unlinkedAppUsers = appUsers
      .filter((u) => u.role !== 'admin' && !matchedAppIds.has(Number(u.id)))
      .map((u) => {
        const recs = attByUserId.get(Number(u.id)) || [];
        return {
          id: u.id,
          name: u.name,
          mobile: u.mobile,
          employee_code: u.employee_code,
          is_active: Boolean(u.is_active),
          todayPresent: recs.some((r) => r.attendance_date === todayIST),
          monthPresentDays: recs.filter((r) => String(r.attendance_date || '').startsWith(requestedMonth)).length,
        };
      });

    const todayRate = activeLinkedCount > 0
      ? Math.round((presentTodayLinked / activeLinkedCount) * 100)
      : activeAppStaff.length > 0
      ? Math.round((presentTodayAllAppStaff / activeAppStaff.length) * 100)
      : 0;

    const monthRateAvg = activeLinkedCount > 0 && elapsedDays > 0
      ? Math.min(100, Math.round((totalMonthPresentLinked / (activeLinkedCount * elapsedDays)) * 100))
      : 0;

    res.json({
      connected: Boolean(appDb),
      todayIST,
      month: requestedMonth,
      elapsedDays,
      summary: {
        activeLinkedCount,
        presentTodayLinked,
        activeAppStaffCount: activeAppStaff.length,
        presentTodayAllAppStaff,
        todayRate,
        monthRateAvg,
      },
      byEmployeeId,
      unlinkedAppUsers,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Single Employee Detailed Attendance History (from ShivanshApp MongoDB)
app.get('/api/employees/:id/attendance', verifyToken, async (req, res) => {
  try {
    const emp = await Employee.findById(req.params.id).lean();
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const todayIST = getISTDateStr();
    const requestedMonth = /^\d{4}-\d{2}$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : todayIST.slice(0, 7);

    const [y, m] = requestedMonth.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const isCurrentMonth = requestedMonth === todayIST.slice(0, 7);
    const isFutureMonth = requestedMonth > todayIST.slice(0, 7);
    const elapsedDays = isFutureMonth ? 0 : isCurrentMonth ? Math.min(daysInMonth, Number(todayIST.slice(8, 10))) : daysInMonth;

    const appDb = await connectAppDB();
    if (!appDb) {
      return res.json({
        connected: false,
        appLinked: false,
        month: requestedMonth,
        todayIST,
        summary: { presentDays: 0, checkedOutDays: 0, absentDays: elapsedDays, avgHours: '0.0', attendanceRate: 0, elapsedDays, daysInMonth },
        presentDayNumbers: [],
        records: [],
      });
    }

    const appUsers = await appDb.collection('users').find({}, { projection: { _id: 0, pin_hash: 0 } }).toArray();
    const appUser = matchEmployeeToAppUser(emp, appUsers);
    if (!appUser) {
      return res.json({
        connected: true,
        appLinked: false,
        month: requestedMonth,
        todayIST,
        summary: { presentDays: 0, checkedOutDays: 0, absentDays: elapsedDays, avgHours: '0.0', attendanceRate: 0, elapsedDays, daysInMonth },
        presentDayNumbers: [],
        records: [],
      });
    }

    const allUserRecords = await appDb
      .collection('attendance')
      .find({ user_id: Number(appUser.id) }, { projection: { _id: 0 } })
      .sort({ attendance_date: -1 })
      .toArray();

    const monthRecordsRaw = allUserRecords.filter((r) => String(r.attendance_date || '').startsWith(requestedMonth));
    const presentDayNumbers = [...new Set(monthRecordsRaw.map((r) => Number(String(r.attendance_date).slice(8, 10))).filter((n) => n >= 1 && n <= 31))].sort((a, b) => a - b);

    let totalHoursSum = 0;
    let totalHoursCount = 0;
    let checkedOutDays = 0;

    const records = monthRecordsRaw.map((r) => {
      if (r.check_out_at) {
        checkedOutDays += 1;
        const hrs = (new Date(r.check_out_at).getTime() - new Date(r.check_in_at).getTime()) / 3600000;
        if (Number.isFinite(hrs) && hrs > 0) {
          totalHoursSum += hrs;
          totalHoursCount += 1;
        }
      }
      return {
        id: r.id,
        attendanceDate: r.attendance_date,
        status: r.status === 'checked_out' ? 'Checked Out' : 'Present',
        rawStatus: r.status,
        hubName: r.hub_name || 'Main Hub',
        checkInAt: r.check_in_at,
        checkOutAt: r.check_out_at,
        checkInTime: formatISTTimeLabel(r.check_in_at),
        checkOutTime: r.check_out_at ? formatISTTimeLabel(r.check_out_at) : 'Active',
        hours: computeWorkHoursLabel(r.check_in_at, r.check_out_at),
        distanceMeters: r.check_in_distance_m ?? null,
        notes: r.notes || '',
      };
    });

    const presentDays = presentDayNumbers.length;
    const absentDays = Math.max(0, elapsedDays - presentDays);
    const avgHours = totalHoursCount > 0 ? (totalHoursSum / totalHoursCount).toFixed(1) : (presentDays > 0 ? 'In Field' : '0.0');
    const attendanceRate = elapsedDays > 0 ? Math.min(100, Math.round((presentDays / elapsedDays) * 100)) : 0;

    // Last 28 days timeline grid for profile dashboard card
    const recMap = new Map(allUserRecords.map((r) => [r.attendance_date, r]));
    const recent28 = [];
    for (let i = 27; i >= 0; i--) {
      const dStr = addDaysToDateStr(todayIST, -i);
      const rec = recMap.get(dStr);
      recent28.push({
        date: dStr,
        status: rec ? (rec.status === 'checked_out' ? 'checked_out' : 'present') : 'absent',
      });
    }

    res.json({
      connected: true,
      appLinked: true,
      appUser: {
        id: appUser.id,
        name: appUser.name,
        mobile: appUser.mobile,
        employee_code: appUser.employee_code,
        role: appUser.role,
        is_active: Boolean(appUser.is_active),
        device_name: appUser.device_name || null,
        id_proof_type: appUser.id_proof_type || null,
        id_proof_number: appUser.id_proof_number || null,
      },
      month: requestedMonth,
      todayIST,
      summary: {
        presentDays,
        checkedOutDays,
        absentDays,
        avgHours,
        attendanceRate,
        elapsedDays,
        daysInMonth,
        totalAllTimeDays: allUserRecords.length,
      },
      presentDayNumbers,
      recent28,
      records,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/employees', verifyToken, async (req, res) => {
  try {
    const { personal, professional, financial } = req.body;

    // Auto-generate non-colliding Employee ID for current year
    const year = new Date().getFullYear();
    const prefix = `EMP-${year}-`;
    const existingEmps = await Employee.find({ 'professional.employeeId': { $regex: `^${prefix}` } }, 'professional.employeeId').lean();
    const maxSeq = existingEmps.reduce((max, e) => {
      const num = parseInt(String(e.professional?.employeeId || '').replace(prefix, ''), 10);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);
    const employeeId = `${prefix}${(maxSeq + 1).toString().padStart(3, '0')}`;

    const newEmployee = await Employee.create({
      personal,
      professional: { ...professional, employeeId },
      financial
    });

    res.status(201).json(newEmployee);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/employees/:id', verifyToken, async (req, res) => {
  try {
    const { personal, professional, financial } = req.body;
    const existing = await Employee.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Employee not found' });

    const nextStatus = professional?.status || existing.professional?.status;
    const statusChanged = nextStatus !== existing.professional?.status;
    const mergedProfessional = {
      ...(existing.professional?.toObject ? existing.professional.toObject() : existing.professional),
      ...professional,
      employeeId: existing.professional?.employeeId || professional?.employeeId,
    };

    if (statusChanged) {
      mergedProfessional.statusChangedAt = new Date();
      if (nextStatus === 'Terminated') mergedProfessional.terminatedAt = new Date();
      if (nextStatus === 'Suspended') mergedProfessional.suspendedAt = new Date();
    }

    const updatedEmployee = await Employee.findByIdAndUpdate(
      req.params.id,
      {
        personal: { ...(existing.personal?.toObject ? existing.personal.toObject() : existing.personal), ...personal },
        professional: mergedProfessional,
        financial: { ...(existing.financial?.toObject ? existing.financial.toObject() : existing.financial), ...financial },
      },
      { new: true, runValidators: true }
    );
    res.json(updatedEmployee);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Suspend, Terminate, Leave, or Reactivate Employee ID
app.patch('/api/employees/:id/status', verifyToken, async (req, res) => {
  try {
    const { status, reason = '', syncAppAccess = true } = req.body || {};
    const allowed = ['Active', 'On Leave', 'Probation', 'Suspended', 'Terminated', 'Left'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const existing = await Employee.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Employee not found' });

    const now = new Date();
    const updateSet = {
      'professional.status': status,
      'professional.statusReason': String(reason || '').trim(),
      'professional.statusChangedAt': now,
    };
    if (status === 'Terminated') updateSet['professional.terminatedAt'] = now;
    if (status === 'Suspended') updateSet['professional.suspendedAt'] = now;
    if (status === 'Active') {
      updateSet['professional.suspendedAt'] = null;
      updateSet['professional.terminatedAt'] = null;
    }

    const updated = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: updateSet },
      { new: true, runValidators: true }
    );

    // Optionally sync App access for linked ShivanshApp staff member
    if (syncAppAccess) {
      try {
        const appDb = await connectAppDB();
        if (appDb) {
          const appUsers = await appDb.collection('users').find({}, { projection: { id: 1, name: 1, mobile: 1, role: 1 } }).toArray();
          const matchedUser = matchEmployeeToAppUser(updated, appUsers);
          if (matchedUser && matchedUser.role !== 'admin') {
            const isInactive = PAST_EMPLOYEE_STATUSES.has(status);
            await appDb.collection('users').updateOne(
              { id: matchedUser.id },
              { $set: { is_active: isInactive ? 0 : 1, updated_at: now.toISOString() } }
            );
          }
        }
      } catch (appSyncErr) {
        console.warn('ShivanshApp status sync warning:', appSyncErr.message);
      }
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/employees/:id', verifyToken, async (req, res) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) return res.status(404).json({ message: 'Employee not found' });

    // Also cleanup any salary records
    await SalaryRecord.deleteMany({ employeeId: req.params.id });

    res.json({ message: 'Employee and their payroll history deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Process Payroll (Monthly Salary Record)
app.post('/api/employees/:id/payroll', verifyToken, async (req, res) => {
  try {
    const { month, year, baseSalary, allowance, incentives, tax, otherAmount, remark, totalPayable, payableDays, totalDaysInMonth, selectedDates } = req.body;

    // Check if duplicate for the same month/year
    const existing = await SalaryRecord.findOne({ employeeId: req.params.id, month, year });
    if (existing) return res.status(400).json({ message: 'Payroll for this month/year already processed.' });

    const record = await SalaryRecord.create({
      employeeId: req.params.id,
      month,
      year,
      baseSalary,
      allowance,
      incentives,
      tax,
      otherAmount,
      remark,
      totalPayable,
      payableDays,
      totalDaysInMonth,
      selectedDates,
      status: 'Paid'
    });

    // Auto-generate Expense Entry for Payroll (avoid colliding EXP-XXX IDs)
    const emp = await Employee.findById(req.params.id);
    const empName = emp ? `${emp.personal.firstName} ${emp.personal.lastName}` : 'Staff';

    const existingExpenses = await Expense.find({ id: { $regex: /^EXP-\d+$/ } }, 'id').lean();
    const maxExpNum = existingExpenses.reduce((max, ex) => {
      const n = parseInt(String(ex.id || '').replace('EXP-', ''), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const expenseId = `EXP-${(maxExpNum + 1).toString().padStart(3, '0')}`;

    await Expense.create({
      id: expenseId,
      category: 'Salary',
      description: `Staff Payroll: ${empName} (${month} ${year})`,
      amount: totalPayable,
      date: new Date().getDate(),
      month,
      year,
      status: 'Processed',
      type: 'Payroll'
    });

    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete Salary Record (Void Payroll)
app.delete('/api/employees/:id/payroll/:recordId', verifyToken, async (req, res) => {
  try {
    const record = await SalaryRecord.findById(req.params.recordId);
    if (!record) return res.status(404).json({ message: 'Salary record not found' });

    // 1. Find and Delete associated Expense
    const emp = await Employee.findById(req.params.id);
    if (emp) {
      const empName = `${emp.personal.firstName} ${emp.personal.lastName}`;
      const description = `Staff Payroll: ${empName} (${record.month} ${record.year})`;
      await Expense.findOneAndDelete({
        category: 'Salary',
        type: 'Payroll',
        description,
        month: record.month,
        year: record.year
      });
    }

    // 2. Delete the Salary Record
    await SalaryRecord.findByIdAndDelete(req.params.recordId);

    res.json({ message: 'Payroll record voided and expense removed.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/employees/:id/payroll', verifyToken, async (req, res) => {
  try {
    const history = await SalaryRecord.find({ employeeId: req.params.id }).sort({ year: -1, createdAt: -1 });
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- ENQUIRIES ROUTES (Backed by ShivanshApp MongoDB: enquiries, followups, users) ---
const normalizeEnquiryForDesktop = (doc, userMap, fuListMap, todayIST) => {
  const staff = userMap.get(Number(doc.staff_id));
  const followups = (fuListMap.get(Number(doc.id)) || []).map((f) => {
    const fuStaff = userMap.get(Number(f.staff_id));
    return {
      id: f.id,
      enquiryId: f.enquiry_id,
      staffId: f.staff_id,
      staffName: fuStaff?.name || staff?.name || 'Staff',
      scheduledDate: f.scheduled_date,
      nextFollowupDate: f.next_followup_date,
      remark: f.remark,
      outcomeType: f.outcome_type,
      createdAt: f.created_at,
    };
  });

  const nextFu = doc.next_followup_date || null;
  const daysUntil = nextFu ? diffDaysStr(nextFu, todayIST) : null;
  const isOverdue = doc.status === 'Open' && nextFu !== null && nextFu < todayIST;
  const isDueToday = doc.status === 'Open' && nextFu === todayIST;

  // Map chronological followups to Follow Up-1..6 & Message-1..6 for UI/export compatibility
  const chronologicalFu = [...followups].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  const fuFlat = {};
  for (let i = 0; i < 6; i++) {
    const fu = chronologicalFu[i];
    fuFlat[`Follow Up-${i + 1}`] = fu ? (fu.createdAt || fu.scheduledDate || '') : '';
    fuFlat[`Message-${i + 1}`] = fu ? fu.remark : '';
  }

  const salesmanName = staff?.name || 'Unassigned';
  const modelLabel = [doc.manufacturer, doc.model_type].filter(Boolean).join(' ') || 'Vehicle';

  return {
    id: doc.id,
    _id: doc._id,
    staffId: doc.staff_id,
    name: doc.name || 'Unknown',
    phone: doc.phone || '',
    address: doc.address || '',
    location: doc.location || '',
    pincode: doc.pincode || '',
    latitude: doc.latitude ?? null,
    longitude: doc.longitude ?? null,
    incomeSource: doc.income_source || '',
    manufacturer: doc.manufacturer || '',
    modelType: doc.model_type || '',
    enquiryType: doc.enquiry_type || 'Warm',
    status: doc.status || 'Open',
    remarks: doc.remarks || '',
    nextFollowupDate: nextFu,
    lastFollowupAt: doc.last_followup_at || null,
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
    salesman: salesmanName,
    salesmanMobile: staff?.mobile || '',
    salesmanCode: staff?.employee_code || '',
    followupCount: followups.length,
    latestRemark: chronologicalFu.length ? chronologicalFu[chronologicalFu.length - 1].remark : (doc.remarks || ''),
    followups: [...followups].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
    daysUntil,
    isOverdue,
    isDueToday,
    // Legacy/UI compatible aliases
    Name: doc.name || 'Unknown',
    Phone: doc.phone || '',
    Village: doc.address || '',
    Location: doc.location || '',
    Pincode: doc.pincode || '',
    'Income Source': doc.income_source || '',
    Model: doc.manufacturer || modelLabel,
    'Model Type': doc.model_type || '',
    'Model Detail': modelLabel,
    'Model Nature': doc.enquiry_type || 'Warm',
    Salesman: salesmanName,
    'Date Recorded': doc.created_at,
    'Expected Date': nextFu,
    Message: doc.remarks || '',
    ...fuFlat,
  };
};

app.get('/api/enquiries', verifyToken, async (req, res) => {
  try {
    const appDb = await connectAppDB();
    if (!appDb) {
      return res.status(503).json({ message: 'ShivanshApp database not connected', enquiries: [] });
    }

    const todayIST = getISTDateStr();
    const rawType = String(req.query.type || req.query.status || 'Open').trim();
    const normalizedType = rawType.toLowerCase();

    let filter = {};
    if (normalizedType === 'closed' || normalizedType === 'closed_enquiries' || normalizedType === 'archived') {
      filter.status = { $in: ['Closed', 'Converted'] };
    } else if (normalizedType === 'converted') {
      filter.status = 'Converted';
    } else if (normalizedType === 'closed_only') {
      filter.status = 'Closed';
    } else if (normalizedType === 'announcements' || normalizedType === 'due') {
      const reminderCutoff = addDaysToDateStr(todayIST, 3);
      filter = {
        status: 'Open',
        next_followup_date: { $ne: null, $lte: reminderCutoff },
      };
    } else if (normalizedType === 'all') {
      filter = {};
    } else {
      // Default: 'Open' / 'Enquiries'
      filter.status = 'Open';
    }

    const [enqDocs, users, fuDocs] = await Promise.all([
      appDb.collection('enquiries').find(filter).sort({ created_at: -1, id: -1 }).toArray(),
      appDb.collection('users').find({}, { projection: { _id: 0, pin_hash: 0 } }).toArray(),
      appDb.collection('followups').find({}, { projection: { _id: 0 } }).sort({ created_at: 1, id: 1 }).toArray(),
    ]);

    const userMap = new Map(users.map((u) => [Number(u.id), u]));
    const fuListMap = new Map();
    for (const f of fuDocs) {
      const key = Number(f.enquiry_id);
      if (!fuListMap.has(key)) fuListMap.set(key, []);
      fuListMap.get(key).push(f);
    }

    const enquiries = enqDocs.map((doc) => normalizeEnquiryForDesktop(doc, userMap, fuListMap, todayIST));

    if (normalizedType === 'announcements' || normalizedType === 'due') {
      const dueList = enquiries.map((e) => ({
        ...e,
        'Customer Name': e.name,
        Date: e.nextFollowupDate || todayIST,
      }));
      return res.json({ enquiries: dueList, total: dueList.length, todayIST, source: 'shivanshauto-mongodb' });
    }

    res.json({ enquiries, total: enquiries.length, todayIST, source: 'shivanshauto-mongodb' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Close / Convert / Reopen an enquiry in ShivanshApp MongoDB
const updateEnquiryStatusHandler = async (req, res) => {
  try {
    const appDb = await connectAppDB();
    if (!appDb) return res.status(503).json({ message: 'ShivanshApp database not connected' });

    const paramVal = String(req.params.id || '').trim();
    const { status = 'Closed', remark = '', nextFollowupDate = null } = req.body || {};
    const validStatuses = ['Open', 'Converted', 'Closed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Allowed: ${validStatuses.join(', ')}` });
    }

    const query = /^\d+$/.test(paramVal) && paramVal.length < 10
      ? { id: Number(paramVal) }
      : { $or: [{ id: Number(paramVal) || -1 }, { phone: paramVal }] };

    const existing = await appDb.collection('enquiries').findOne(query);
    if (!existing) return res.status(404).json({ message: 'Enquiry not found' });

    const now = new Date().toISOString();
    const todayIST = getISTDateStr();
    const nextDate = status === 'Open' ? (nextFollowupDate || existing.next_followup_date || addDaysToDateStr(todayIST, 2)) : null;

    await appDb.collection('enquiries').updateOne(
      { id: existing.id },
      {
        $set: {
          status,
          next_followup_date: nextDate,
          last_followup_at: now,
          updated_at: now,
        },
      }
    );

    const logRemark = String(remark || '').trim() || (status === 'Open' ? 'Reopened from Desktop Admin' : `Marked ${status} from Desktop Admin`);
    const fuId = await getNextAppDocId(appDb, 'followups');
    await appDb.collection('followups').insertOne({
      id: fuId,
      enquiry_id: existing.id,
      staff_id: existing.staff_id || 1,
      scheduled_date: existing.next_followup_date || todayIST,
      next_followup_date: nextDate,
      remark: logRemark,
      outcome_type: status === 'Open' ? (existing.enquiry_type || 'Warm') : status,
      created_at: now,
    });

    res.json({ success: true, id: existing.id, status, message: `Enquiry marked as ${status}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

app.put('/api/enquiries/:id/status', verifyToken, updateEnquiryStatusHandler);
app.put('/api/enquiries/:id/close', verifyToken, (req, res, next) => {
  req.body = { status: req.body?.status || 'Closed', ...(req.body || {}) };
  return updateEnquiryStatusHandler(req, res, next);
});

app.post('/api/enquiries/:id/followups', verifyToken, async (req, res) => {
  try {
    const appDb = await connectAppDB();
    if (!appDb) return res.status(503).json({ message: 'ShivanshApp database not connected' });

    const { remark, nextFollowupDate, outcomeType } = req.body || {};
    const cleanRemark = String(remark || '').trim();
    if (!cleanRemark) return res.status(400).json({ message: 'Remark is required' });

    const enquiry = await appDb.collection('enquiries').findOne({ id: Number(req.params.id) });
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });

    const normOutcome = ['Hot', 'Warm', 'Cold', 'Converted', 'Closed'].includes(outcomeType)
      ? outcomeType
      : (enquiry.enquiry_type || 'Warm');
    const isClosing = normOutcome === 'Converted' || normOutcome === 'Closed';
    const todayIST = getISTDateStr();
    const cleanNextDate = isClosing ? null : (nextFollowupDate || addDaysToDateStr(todayIST, 3));

    const now = new Date().toISOString();
    const fuId = await getNextAppDocId(appDb, 'followups');

    const fuDoc = {
      id: fuId,
      enquiry_id: enquiry.id,
      staff_id: enquiry.staff_id || 1,
      scheduled_date: enquiry.next_followup_date || todayIST,
      next_followup_date: cleanNextDate,
      remark: cleanRemark,
      outcome_type: normOutcome,
      created_at: now,
    };

    const nextStatus = isClosing ? normOutcome : 'Open';
    const nextEnqType = ['Hot', 'Warm', 'Cold'].includes(normOutcome) ? normOutcome : enquiry.enquiry_type;

    await Promise.all([
      appDb.collection('followups').insertOne({ ...fuDoc }),
      appDb.collection('enquiries').updateOne(
        { id: enquiry.id },
        {
          $set: {
            enquiry_type: nextEnqType,
            status: nextStatus,
            next_followup_date: cleanNextDate,
            last_followup_at: now,
            updated_at: now,
          },
        }
      ),
    ]);

    res.status(201).json({ success: true, followup: fuDoc, status: nextStatus, enquiryType: nextEnqType });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Serve React frontend (production/local fallback) ---
app.use(express.static(frontendPath));

// 9. EXPENSE ROUTES
app.get('/api/expenses', verifyToken, async (req, res) => {
  try {
    const { month, year } = req.query;
    const filter = {};
    if (month) filter.month = month;
    if (year) filter.year = Number(year);

    // Self-Healing: Backfill missing payroll expenses for the filtered period
    if (month && year) {
      const salaries = await SalaryRecord.find({ month, year: Number(year) });
      for (const sal of salaries) {
        // Check if expense exists for this specific salary record
        const emp = await Employee.findById(sal.employeeId);
        const empName = emp ? `${emp.personal.firstName} ${emp.personal.lastName}` : 'Staff';
        const description = `Staff Payroll: ${empName} (${month} ${year})`;

        const existingExpense = await Expense.findOne({
          category: 'Salary',
          type: 'Payroll',
          description,
          month,
          year: Number(year)
        });

        if (!existingExpense) {
          const count = await Expense.countDocuments();
          await Expense.create({
            id: `EXP-${(count + 1).toString().padStart(3, '0')}`,
            category: 'Salary',
            description,
            amount: sal.totalPayable,
            date: 1, // Use 1st of month for historical backfills 
            month,
            year: Number(year),
            status: 'Processed',
            type: 'Payroll'
          });
        }
      }
    }

    const expenses = await Expense.find(filter).sort({ createdAt: -1 });
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/expenses', verifyToken, async (req, res) => {
  try {
    const { category, description, amount, date, month, year } = req.body;

    const count = await Expense.countDocuments();
    const expenseId = `EXP-${(count + 1).toString().padStart(3, '0')}`;

    const newExpense = await Expense.create({
      id: expenseId,
      category,
      description,
      amount: Number(amount),
      date: Number(date) || new Date().getDate(),
      month,
      year,
      status: 'Paid',
      type: 'Manual'
    });

    res.status(201).json(newExpense);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/expenses/:id', verifyToken, async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Expense not found' });

    if (expense.type === 'Payroll') {
      return res.status(403).json({ message: 'Automated payroll expenses cannot be deleted manually.' });
    }

    await Expense.findByIdAndDelete(req.params.id);
    res.json({ message: 'Expense deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- PARTY ROUTES ---
app.get('/api/parties', verifyToken, async (req, res) => {
  try {
    const parties = await Party.find().sort({ name: 1 });
    res.json(parties);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/parties', verifyToken, async (req, res) => {
  try {
    const party = new Party(req.body);
    await party.save();
    res.status(201).json(party);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// --- LEDGER ROUTES ---
app.get('/api/ledger', verifyToken, async (req, res) => {
  try {
    const ledger = await Ledger.find().populate('partyId').sort({ date: -1, createdAt: -1 });
    res.json(ledger);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/ledger', verifyToken, async (req, res) => {
  try {
    const { date, description, category, type, transactionPurpose, amount, partyId, partyName, paymentMethod } = req.body;

    // Calculate running balance based on the most recent entry
    const lastEntry = await Ledger.findOne().sort({ date: -1, createdAt: -1 });
    let previousBalance = lastEntry ? lastEntry.balance : 0;

    let newBalance = previousBalance;
    if (type === 'Credit') newBalance += Number(amount);
    if (type === 'Debit') newBalance -= Number(amount);

    const entry = await Ledger.create({
      date,
      description,
      category: category || 'General',
      type,
      transactionPurpose,
      amount: Number(amount),
      balance: newBalance,
      partyId: partyId || null,
      partyName: partyName || '',
      paymentMethod: paymentMethod || 'Cash'
    });

    const populatedEntry = await Ledger.findById(entry._id).populate('partyId');
    res.status(201).json(populatedEntry);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/ledger/:id', verifyToken, async (req, res) => {
  try {
    await Ledger.findByIdAndDelete(req.params.id);
    res.json({ message: 'Ledger entry deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// SPARE STOCK ROUTES
// ==========================================

// --- SPARE CATEGORIES ---
app.get('/api/spare-categories', verifyToken, async (req, res) => {
  try {
    const categories = await SpareCategory.find().sort({ name: 1 }).lean();
    const categoriesWithCount = await Promise.all(categories.map(async (cat) => {
      const count = await SpareStock.countDocuments({ categoryId: cat._id, status: 'Available' });
      return { ...cat, stockCount: count };
    }));
    res.json(categoriesWithCount);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/spare-categories', verifyToken, async (req, res) => {
  try {
    const category = new SpareCategory(req.body);
    await category.save();
    res.status(201).json(category);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/spare-categories/:id', verifyToken, async (req, res) => {
  try {
    const updated = await SpareCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/spare-categories/:id', verifyToken, async (req, res) => {
  try {
    const stockCount = await SpareStock.countDocuments({ categoryId: req.params.id });
    if (stockCount > 0) {
      return res.status(400).json({ message: `Cannot delete category. ${stockCount} items still in stock.` });
    }
    await SpareCategory.findByIdAndDelete(req.params.id);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- SPARE STOCKS ---
app.get('/api/spare-stocks/:categoryId', verifyToken, async (req, res) => {
  try {
    const stocks = await SpareStock.find({ categoryId: req.params.categoryId }).sort({ createdAt: -1 });
    res.json(stocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/spare-stocks', verifyToken, async (req, res) => {
  try {
    const stock = new SpareStock(req.body);
    await stock.save();
    res.status(201).json(stock);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/spare-stocks/:id', verifyToken, async (req, res) => {
  try {
    const updated = await SpareStock.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/spare-stocks/:id', verifyToken, async (req, res) => {
  try {
    await SpareStock.findByIdAndDelete(req.params.id);
    res.json({ message: 'Spare stock deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Restock: Add quantity to an existing spare item
app.patch('/api/spare-stocks/:id/restock', verifyToken, async (req, res) => {
  try {
    const { qty } = req.body;
    if (!qty || qty <= 0) return res.status(400).json({ error: 'Quantity must be greater than 0' });

    const stock = await SpareStock.findById(req.params.id);
    if (!stock) return res.status(404).json({ error: 'Stock item not found' });

    stock.qty = (stock.qty || 0) + Number(qty);
    stock.status = 'Available';
    await stock.save();

    res.json(stock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual Stock Out: Mark item as out of stock manually (for tangible items like grease)
app.patch('/api/spare-stocks/:id/manual-stock-out', verifyToken, async (req, res) => {
  try {
    const stock = await SpareStock.findById(req.params.id);
    if (!stock) return res.status(404).json({ error: 'Stock item not found' });

    stock.qty = 0;
    stock.status = 'Out of Stock';
    await stock.save();

    res.json(stock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- SPARE BILLS ---
app.get('/api/spare-bills', verifyToken, async (req, res) => {
  try {
    const bills = await SpareBill.find().sort({ createdAt: -1 });
    res.json(bills);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/spare-bills', verifyToken, async (req, res) => {
  try {
    const { customerName, customerPhone, items, paymentMethod, totalAmount, labourCharge, labourRemark, labourList, createdAt } = req.body;

    if (!customerName || !items || items.length === 0 || !totalAmount) {
      return res.status(400).json({ error: 'Missing required bill fields' });
    }

    const bill = new SpareBill({
      customerName,
      customerPhone,
      items,
      totalAmount,
      labourCharge: Number(labourCharge) || 0,
      labourRemark: labourRemark || '',
      labourList: labourList || [],
      paymentMethod: paymentMethod || 'Cash',
      createdAt: createdAt ? new Date(createdAt) : Date.now()
    });
    await bill.save();

    // Decrement stock for each item
    for (const item of items) {
      await SpareStock.findByIdAndUpdate(item.stockId, {
        $inc: { qty: -item.qty }
      });
    }

    res.status(201).json(bill);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/spare-bills/:id', verifyToken, async (req, res) => {
  try {
    const bill = await SpareBill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    // Restore stock for each item
    for (const item of bill.items) {
      await SpareStock.findByIdAndUpdate(item.stockId, {
        $inc: { qty: item.qty }
      });
    }

    await SpareBill.findByIdAndDelete(req.params.id);
    res.json({ message: 'Bill deleted and stock restored' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- SPARE ANALYTICS ---
app.get('/api/spare-analytics', verifyToken, async (req, res) => {
  try {
    const { period, month } = req.query;
    let billQuery = {};
    const now = new Date();

    if (period === 'this_month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      billQuery.createdAt = { $gte: start };
    } else if (period === 'last_month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      billQuery.createdAt = { $gte: start, $lte: end };
    } else if (period === 'custom' && month) {
      const [year, m] = month.split('-');
      const start = new Date(year, parseInt(m) - 1, 1);
      const end = new Date(year, parseInt(m), 0, 23, 59, 59, 999);
      billQuery.createdAt = { $gte: start, $lte: end };
    }

    const bills = await SpareBill.find(billQuery).sort({ createdAt: -1 });
    const stocks = await SpareStock.find();
    const categories = await SpareCategory.find();

    // Total revenue from all bills
    const totalRevenue = bills.reduce((sum, b) => sum + b.totalAmount, 0);
    const totalLabourRevenue = bills.reduce((sum, b) => {
      const legacyLabour = b.labourCharge || 0;
      const listLabour = (b.labourList || []).reduce((s, l) => s + (l.amount || 0), 0);
      return sum + legacyLabour + listLabour;
    }, 0);

    // Cost calculation: for each bill item, find the stock's purchaseRate
    const stockMap = {};
    stocks.forEach(s => { stockMap[s._id.toString()] = s; });

    let totalCost = 0;
    let totalItemsSold = 0;
    bills.forEach(b => {
      b.items.forEach(item => {
        const stock = stockMap[item.stockId?.toString()];
        const purchaseRate = stock ? stock.purchaseRate : 0;
        totalCost += purchaseRate * item.qty;
        totalItemsSold += item.qty;
      });
    });

    const totalProfit = totalRevenue - totalCost;

    // Monthly revenue & profit (last 6 months)
    const monthlyData = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyData[key] = { name: key, revenue: 0, cost: 0, profit: 0, bills: 0 };
    }

    bills.forEach(b => {
      const d = new Date(b.createdAt);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyData[key]) {
        monthlyData[key].revenue += b.totalAmount;
        monthlyData[key].bills += 1;
        b.items.forEach(item => {
          const stock = stockMap[item.stockId?.toString()];
          const purchaseRate = stock ? stock.purchaseRate : 0;
          monthlyData[key].cost += purchaseRate * item.qty;
        });
        monthlyData[key].profit = monthlyData[key].revenue - monthlyData[key].cost;
      }
    });

    // Payment method distribution
    const paymentDist = {};
    bills.forEach(b => {
      paymentDist[b.paymentMethod] = (paymentDist[b.paymentMethod] || 0) + 1;
    });

    // Top selling items
    const itemSales = {};
    bills.forEach(b => {
      b.items.forEach(item => {
        if (!itemSales[item.name]) {
          itemSales[item.name] = { name: item.name, qtySold: 0, revenue: 0 };
        }
        itemSales[item.name].qtySold += item.qty;
        itemSales[item.name].revenue += item.qty * item.sellingPrice;
      });
    });
    const topItems = Object.values(itemSales).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

    // Category distribution
    const categoryMap = {};
    categories.forEach(c => { categoryMap[c._id.toString()] = c.name; });
    const categoryDist = {};
    stocks.forEach(s => {
      const catName = categoryMap[s.categoryId?.toString()] || 'Uncategorized';
      if (!categoryDist[catName]) categoryDist[catName] = { name: catName, value: 0, stockValue: 0 };
      categoryDist[catName].value += s.qty;
      categoryDist[catName].stockValue += s.qty * s.purchaseRate;
    });

    // Stock value (inventory worth)
    const totalStockValue = stocks.reduce((sum, s) => sum + (s.qty * s.purchaseRate), 0);
    const totalStockQty = stocks.reduce((sum, s) => sum + s.qty, 0);
    const outOfStockCount = stocks.filter(s => s.qty === 0 || s.status === 'Out of Stock').length;

    // Recent bills (last 10)
    const recentBills = bills.slice(0, 10).map(b => ({
      id: b._id.toString().slice(-6).toUpperCase(),
      customer: b.customerName,
      phone: b.customerPhone || '',
      items: b.items.map(i => `${i.qty}x ${i.name}`).join(', '),
      total: b.totalAmount,
      payment: b.paymentMethod,
      date: new Date(b.createdAt).toLocaleDateString()
    }));

    // Top customers
    const customerSpend = {};
    bills.forEach(b => {
      if (!customerSpend[b.customerName]) customerSpend[b.customerName] = { name: b.customerName, total: 0, count: 0 };
      customerSpend[b.customerName].total += b.totalAmount;
      customerSpend[b.customerName].count += 1;
    });
    const topCustomers = Object.values(customerSpend).sort((a, b) => b.total - a.total).slice(0, 5);

    res.json({
      kpis: {
        totalRevenue,
        totalCost,
        totalProfit,
        totalLabourRevenue,
        totalBills: bills.length,
        totalItemsSold,
        totalStockValue,
        totalStockQty,
        outOfStockCount
      },
      monthlyData: Object.values(monthlyData),
      paymentDistribution: Object.entries(paymentDist).map(([name, value]) => ({ name, value })),
      topItems,
      categoryDistribution: Object.values(categoryDist),
      recentBills,
      topCustomers
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Catch-all: serve index.html for all non-API routes (React Router support)
// Fixed for Express 5: using app.use instead of app.get('*') to avoid PathError
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(frontendPath, 'index.html'), err => {
    if (err) res.status(404).send('Frontend not built or missing.');
  });
});



// Start server only when run directly (not as a serverless function)

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`🚀 Server on port ${PORT}`));
}

// Global Error Handler for debugging Serverless environment
app.use((err, req, res, next) => {
  console.error("Express Error:", err);
  res.status(500).json({
    error: 'Global Error Handler',
    message: err.message || 'Unknown Error',
    stack: err.stack
  });
});

module.exports = app;
