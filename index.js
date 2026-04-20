/**
 * PACT — Post Approval Commitments Tracker
 * MCAZ · Evaluation & Registration Division
 *
 * Stack: Node.js + Express. Uses Replit DB when available, falls back to a local
 * data.json file so it also runs on a plain Node host (laptop, on-prem server).
 *
 * Design: for the internal-prototype phase we persist the whole app state as a
 * single JSON document and let the frontend replace it on every mutation.
 * Multer handles evidence file uploads separately to avoid bloating the state.
 * Real auth (Azure AD / ADFS) is out of scope here — roles are identified by
 * the X-PACT-Role header set by the frontend role switcher.
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { nanoid } = require('nanoid');

// ---- DB ---------------------------------------------------------------
let db;
try {
  const Database = require('@replit/database');
  db = new Database();
  console.log('[pact] Using Replit Database');
} catch (_) {
  // @replit/database not installed — fall through to file shim
}
if (!db || !process.env.REPLIT_DB_URL) {
  const FILE = path.join(__dirname, 'data.json');
  const load = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {});
  const save = (obj) => fs.writeFileSync(FILE, JSON.stringify(obj, null, 2));
  db = {
    async get(k) { return load()[k]; },
    async set(k, v) { const d = load(); d[k] = v; save(d); },
    async delete(k) { const d = load(); delete d[k]; save(d); },
  };
  console.log('[pact] Using local JSON fallback (data.json)');
}

const STATE_KEY = 'pact:state:v1';

async function getState() {
  const raw = await db.get(STATE_KEY);
  if (!raw) return seedState();
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
}
async function setState(state) {
  state.meta = state.meta || {};
  state.meta.updatedAt = new Date().toISOString();
  await db.set(STATE_KEY, state);
}

function seedState() {
  const today = new Date();
  const plus = (d) => { const x = new Date(today); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
  const nowIso = () => new Date().toISOString();
  const commitments = [
    { id: 'CMT-0001', fileNumber: 'L728', manufacturer: 'Cipla Ltd', productName: 'Levosalbutamol Tartrate 45 mcg Inhaler', certificateType: 'Registration Certificate', commitmentText: 'Submit 24-month long-term stability data within 12 months of approval.', category: 'Stability', dueDate: plus(180), status: 'Open', assignedTo: 'GMP', source: 'Folder Upload', sourceFile: 'L728_RegCert.pdf', addedBy: 'K. Pindura', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0002', fileNumber: 'M252', manufacturer: 'Aurobindo Pharma', productName: 'Amoxicillin 500 mg Capsules', certificateType: 'Variation Approval', commitmentText: 'Implement approved change of API supplier within 6 months and submit Batch Manufacturing Records.', category: 'Manufacturing', dueDate: plus(45), status: 'In Progress', assignedTo: 'Both', source: 'ZimDis API', sourceFile: null, addedBy: 'System (ZimDis)', addedAt: nowIso(), notes: [{ at: nowIso(), by: 'Insp. Moyo', text: 'Site inspection scheduled for next month.' }], evidence: [] },
    { id: 'CMT-0003', fileNumber: 'K198', manufacturer: 'Varichem Pharmaceuticals', productName: 'Artemether/Lumefantrine 20/120 mg Tablets', certificateType: 'Registration Certificate', commitmentText: 'Establish and submit a local PSUR cycle aligned with WHO-PQ reporting.', category: 'Pharmacovigilance', dueDate: plus(-10), status: 'Overdue', assignedTo: 'PVCT', source: 'SharePoint', sourceFile: 'K198_RegCert.pdf', addedBy: 'K. Pindura', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0004', fileNumber: 'N045', manufacturer: 'Glenmark Pharmaceuticals', productName: 'Telmisartan 40 mg Tablets', certificateType: 'Registration Certificate', commitmentText: 'Revise patient information leaflet to include Shona + Ndebele translations within 9 months.', category: 'Labelling', dueDate: plus(120), status: 'Open', assignedTo: 'ERD', source: 'Folder Upload', sourceFile: 'N045_RegCert.pdf', addedBy: 'K. Pindura', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0005', fileNumber: 'P311', manufacturer: 'Hetero Labs', productName: 'Dolutegravir 50 mg Tablets', certificateType: 'Registration Certificate', commitmentText: 'Submit on-going stability protocol results annually for the first three years.', category: 'Stability', dueDate: plus(25), status: 'Open', assignedTo: 'GMP', source: 'ZimDis API', sourceFile: null, addedBy: 'System (ZimDis)', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0006', fileNumber: 'Q770', manufacturer: "Dr. Reddy's", productName: 'Metformin HCl 500 mg Tablets', certificateType: 'GMP Certificate', commitmentText: 'Close out NC-2024-17 (equipment qualification deviation) before next re-inspection.', category: 'Quality', dueDate: plus(-35), status: 'Overdue', assignedTo: 'GMP', source: 'Folder Upload', sourceFile: 'Q770_GMPCert.pdf', addedBy: 'Insp. Moyo', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0007', fileNumber: 'R512', manufacturer: 'Datlabs (Pvt) Ltd', productName: 'Paracetamol 500 mg Tablets', certificateType: 'Registration Certificate', commitmentText: 'Submit post-marketing PV signal report 6 months after market launch.', category: 'Pharmacovigilance', dueDate: plus(75), status: 'In Progress', assignedTo: 'PVCT', source: 'SharePoint', sourceFile: 'R512_RegCert.pdf', addedBy: 'Insp. Chikore', addedAt: nowIso(), notes: [], evidence: [] },
    { id: 'CMT-0008', fileNumber: 'S124', manufacturer: 'CAPS Holdings', productName: 'Ferrous Sulphate 200 mg Tablets', certificateType: 'Variation Approval', commitmentText: 'Submit process validation report for new packaging line within 4 months.', category: 'Manufacturing', dueDate: plus(12), status: 'Open', assignedTo: 'GMP', source: 'Folder Upload', sourceFile: 'S124_Variation.pdf', addedBy: 'K. Pindura', addedAt: nowIso(), notes: [], evidence: [] },
  ];
  return {
    meta: { version: 1, createdAt: nowIso(), updatedAt: nowIso() },
    settings: {
      alertDays: 30,
      emails: { GMP: 'gmp-inspectorate@mcaz.co.zw', PVCT: 'pvct@mcaz.co.zw', ERD: 'erd@mcaz.co.zw' },
      zimdis: { url: 'https://zimdis.mcaz.co.zw/api/v1', token: '' },
      sharepoint: { url: 'https://mcazco.sharepoint.com/sites/ERD', lib: 'Approved Dossiers' },
    },
    commitments,
    review: [],
    reports: [],
    evidence: [],
    outbox: [],
    activity: [{ at: nowIso(), who: 'System', text: 'PACT initialised with demo seed data.' }],
    lastSync: { zimdis: null, sharepoint: null },
  };
}

// ---- App --------------------------------------------------------------
const app = express();
app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Uploads for evidence files
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${nanoid(6)}-${safe}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } }); // 25 MB per file

// Identify caller by headers set by the frontend role switcher.
// In production, an upstream SSO proxy would set these — NOT the frontend.
function who(req) {
  return {
    role: req.header('X-PACT-Role') || 'ERD_ASSESSOR',
    name: req.header('X-PACT-Name') || 'Unknown',
    company: req.header('X-PACT-Company') || '',
  };
}

// ---- Routes -----------------------------------------------------------
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'PACT', time: new Date().toISOString() }));

app.get('/api/state', async (_req, res) => {
  try { res.json(await getState()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/state', async (req, res) => {
  try {
    if (!req.body || !Array.isArray(req.body.commitments)) {
      return res.status(400).json({ error: 'Invalid PACT state payload' });
    }
    await setState(req.body);
    res.json({ ok: true, updatedAt: req.body.meta?.updatedAt });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Evidence file upload — returns metadata the client stores against the commitment.
app.post('/api/evidence', upload.array('files', 10), (req, res) => {
  const w = who(req);
  const files = (req.files || []).map((f) => ({
    id: 'EV-' + nanoid(8),
    name: f.originalname,
    storedAs: f.filename,
    url: `/uploads/${f.filename}`,
    size: f.size,
    type: f.mimetype,
    at: new Date().toISOString(),
    by: w.name,
    role: w.role,
    company: w.company,
  }));
  res.json({ files });
});

// CSV export for inspectorate weekly reports.
app.get('/api/export.csv', async (_req, res) => {
  const state = await getState();
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const head = ['ID', 'FileNumber', 'Manufacturer', 'Product', 'CertificateType', 'Category', 'CommitmentText', 'DueDate', 'Status', 'AssignedTo', 'Source', 'SourceFile', 'AddedBy', 'AddedAt', 'EvidenceCount'];
  const rows = [head.map(esc).join(',')];
  (state.commitments || []).forEach((c) => rows.push([
    c.id, c.fileNumber, c.manufacturer, c.productName, c.certificateType, c.category,
    c.commitmentText, c.dueDate, c.status, c.assignedTo, c.source, c.sourceFile || '',
    c.addedBy, c.addedAt, (c.evidence || []).length,
  ].map(esc).join(',')));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="pact-register-${new Date().toISOString().slice(0,10)}.csv"`);
  res.send(rows.join('\n'));
});

// --- Harvest stubs — ready to be swapped for real integrations ---
const ZIMDIS_MOCK = [
  { fileNumber: 'T409', manufacturer: 'Natco Pharma', productName: 'Sofosbuvir 400 mg Tablets', certificateType: 'Registration Certificate', commitmentText: 'Submit bioequivalence follow-up data against WHO reference within 12 months.', category: 'Quality', assignedTo: 'Both' },
  { fileNumber: 'T410', manufacturer: 'Macleods Pharma', productName: 'Rifampicin/Isoniazid FDC 150/75 mg', certificateType: 'Registration Certificate', commitmentText: 'Quarterly batch release summary to be submitted to MCAZ ERD for first 2 years.', category: 'Manufacturing', assignedTo: 'GMP' },
];
const SP_MOCK = [
  { fileNumber: 'U221', manufacturer: 'Pharmanova', productName: 'Chlorpromazine 25 mg Tablets', certificateType: 'Variation Approval', commitmentText: 'Revise specification limits for related substances in line with USP-NF monograph update.', category: 'Quality', assignedTo: 'ERD' },
  { fileNumber: 'U222', manufacturer: 'Datlabs (Pvt) Ltd', productName: 'Multivitamin Syrup', certificateType: 'Registration Certificate', commitmentText: 'Submit 6-month accelerated + 12-month long-term stability on the commercial batches.', category: 'Stability', assignedTo: 'GMP' },
];

app.post('/api/harvest/zimdis', async (_req, res) => {
  // TODO: replace with real call to ZimDis /commitments?since=… using API token.
  res.json({ source: 'ZimDis API', rows: ZIMDIS_MOCK, fetchedAt: new Date().toISOString() });
});

app.post('/api/harvest/sharepoint', async (_req, res) => {
  // TODO: replace with Microsoft Graph call to the ERD document library.
  res.json({ source: 'SharePoint', rows: SP_MOCK, fetchedAt: new Date().toISOString() });
});

// ---- Start ------------------------------------------------------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[pact] Post Approval Commitments Tracker listening on :${PORT}`);
});
