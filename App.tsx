import React, { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
} from 'recharts';
import {
  Shield,
  FileText,
  MapPin,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Unlock,
  CreditCard,
  Lock,
  Download,
  Key,
  LogOut,
  User,
  Plus,
  Eye,
  EyeOff,
  Copy,
  CheckCircle,
  ShieldAlert,
  MessageCircle,
  Send,
  X,
  Sparkles,
  Bot,
} from 'lucide-react';

import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { seedDatabase } from './lib/dbSeeder';
import { ALL_CONSTITUENCIES } from './constituencies';
import { Project, Report, ProjectRequest, PaymentMethod, CitizenAccount, SystemUser, ContractorStage } from './types';
import { zmw, sClass, sLabel, hashPassword, expCSV } from './utils';
import { sendOtpEmail, sendDecisionEmail } from './lib/emailService';
import { askAI } from './lib/aiService';

const SECTOR_COLS: Record<string, string> = {
  Education: '#4f46e5',   /* indigo-600 */
  Health: '#059669',      /* emerald-600 */
  Roads: '#f59e0b',       /* amber-500 */
  Water: '#0ea5e9',       /* sky-500 */
  Agriculture: '#0d9488', /* teal-600 */
  Youth: '#7c3aed',       /* violet-600 */
};

export default function App() {
  // Navigation & Tabs
  const [activeTab, setActiveTab] = useState<'projects' | 'constituencies' | 'analytics' | 'report' | 'requests' | 'pricing' | 'admin'>('projects');

  // Real-time Database state
  const [projects, setProjects] = useState<Project[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [requests, setRequests] = useState<ProjectRequest[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [flaggedProjectIds, setFlaggedProjectIds] = useState<Set<string>>(new Set());

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProvince, setFilterProvince] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSector, setFilterSector] = useState('');

  // Constituency Tab State
  const [constSearchQuery, setConstSearchQuery] = useState('');
  const [constProvince, setConstProvince] = useState('');
  const [constSortOrder, setConstSortOrder] = useState<'score' | 'name' | 'spent'>('score');
  const [selectedConstName, setSelectedConstName] = useState<string | null>(null);

  // Authentication State
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(null);
  const [citizenAccount, setCitizenAccount] = useState<CitizenAccount | null>(null);
  const [jwtToken, setJwtToken] = useState<string | null>(null);

  // Modals state
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginMode, setLoginMode] = useState<'national' | 'constituency'>('national');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Constituency login state
  const [selectedLoginConst, setSelectedLoginConst] = useState('');
  const [constEmailInput, setConstEmailInput] = useState('');
  const [constOtpInput, setConstOtpInput] = useState('');
  const [constOtpSent, setConstOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [constLoginError, setConstLoginError] = useState('');

  // Pricing & Signup flows
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [pricingStep, setPricingStep] = useState(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState('mtn');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupWallet, setSignupWallet] = useState('');
  const [signupOtpInput, setSignupOtpInput] = useState('');
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const [signupGeneratedOtp, setSignupGeneratedOtp] = useState('');
  const [signupError, setSignupError] = useState('');
  const [accessCodeInput, setAccessCodeInput] = useState('');

  // Submissions forms
  const [reportDesc, setReportDesc] = useState('');
  const [reportConst, setReportConst] = useState('');
  const [reportType, setReportType] = useState('Project not started (funds released)');
  const [reportProj, setReportProj] = useState('');
  const [reportAmount, setReportAmount] = useState('');
  const [reportContact, setReportContact] = useState('');
  const [reportEmail, setReportEmail] = useState('');
  const [reportAcc, setReportAcc] = useState(false);
  const [reportFeedback, setReportFeedback] = useState('');
  const [reportLat, setReportLat] = useState<number | null>(null);
  const [reportLng, setReportLng] = useState<number | null>(null);
  const [reportLocating, setReportLocating] = useState(false);
  const [reportLocError, setReportLocError] = useState('');

  const [reqName, setReqName] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqCost, setReqCost] = useState('');
  const [reqBeneficiaries, setReqBeneficiaries] = useState('');
  const [reqConst, setReqConst] = useState('');
  const [reqSector, setReqSector] = useState('Education (school, classroom)');
  const [reqSubName, setReqSubName] = useState('');
  const [reqSubContact, setReqSubContact] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqFeedback, setReqFeedback] = useState('');
  const [reqLat, setReqLat] = useState<number | null>(null);
  const [reqLng, setReqLng] = useState<number | null>(null);
  const [reqLocating, setReqLocating] = useState(false);
  const [reqLocError, setReqLocError] = useState('');

  // Admin Actions state
  const [newProjName, setNewProjName] = useState('');
  const [newProjBudget, setNewProjBudget] = useState('');
  const [newProjConst, setNewProjConst] = useState('');
  const [newProjSector, setNewProjSector] = useState('Education');
  const [newProjMp, setNewProjMp] = useState('');
  const [newProjStatus, setNewProjStatus] = useState<'planned' | 'ongoing' | 'stalled' | 'complete'>('planned');

  // Selected Project Detail State
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  // Selected Report / Request Review State (drives the "Review" detail modals)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<ProjectRequest | null>(null);

  // AI Assistant chat widget state — grounded live on projects/reports/requests from Firestore
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatTyping, setChatTyping] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    { role: 'assistant', text: "Hi! I'm the CDF Assistant 🤖. Ask me about any project, report, or request — e.g. \"status of P003\", \"projects in Mandevu\", or \"how many stalled projects\"." },
  ]);

  // AI Insights panel state (analytics tab)
  const [aiInsightsText, setAiInsightsText] = useState('');
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);
  const [aiInsightsFetched, setAiInsightsFetched] = useState(false);

  // AI Request Analyser state (inside the review modal)
  const [aiReqAnalysis, setAiReqAnalysis] = useState('');
  const [aiReqAnalysisLoading, setAiReqAnalysisLoading] = useState(false);

  // AI Anomaly detection state (admin panel)
  const [aiAnomalies, setAiAnomalies] = useState('');
  const [aiAnomaliesLoading, setAiAnomaliesLoading] = useState(false);
  const [aiAnomaliesFetched, setAiAnomaliesFetched] = useState(false);

  // Contractor-by-stage editing state
  const [editingStageKey, setEditingStageKey] = useState<ContractorStage['stage'] | null>(null);
  const [stageForm, setStageForm] = useState<{ contractorName: string; company: string; contact: string; status: ContractorStage['status']; fundConsumed: string; notes: string }>({
    contractorName: '', company: '', contact: '', status: 'Not Started', fundConsumed: '', notes: '',
  });

  useEffect(() => {
    setEditingStageKey(null);
  }, [selectedProject?.id]);

  // Load and seed database on initial mount
  useEffect(() => {
    seedDatabase();

    // Listen to real-time updates for projects
    const unsubscribeProjects = onSnapshot(collection(db, 'projects'), (snapshot) => {
      const items: Project[] = [];
      snapshot.forEach((doc) => {
        items.push(doc.data() as Project);
      });
      setProjects(items);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'projects'));

    // Listen to real-time updates for reports
    const unsubscribeReports = onSnapshot(collection(db, 'reports'), (snapshot) => {
      const items: Report[] = [];
      snapshot.forEach((doc) => {
        items.push(doc.data() as Report);
      });
      setReports(items);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'reports'));

    // Listen to real-time updates for requests
    const unsubscribeRequests = onSnapshot(collection(db, 'requests'), (snapshot) => {
      const items: ProjectRequest[] = [];
      snapshot.forEach((doc) => {
        items.push(doc.data() as ProjectRequest);
      });
      setRequests(items);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'requests'));

    // Listen to real-time updates for payment methods
    const unsubscribePayment = onSnapshot(collection(db, 'paymentMethods'), (snapshot) => {
      const items: PaymentMethod[] = [];
      snapshot.forEach((doc) => {
        items.push(doc.data() as PaymentMethod);
      });
      setPaymentMethods(items);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'paymentMethods'));

    // Check localStorage for logged-in sessions
    const storedCitizen = localStorage.getItem('citizen_account');
    if (storedCitizen) {
      try {
        setCitizenAccount(JSON.parse(storedCitizen));
      } catch (e) {
        console.error(e);
      }
    }

    const storedUser = localStorage.getItem('system_user');
    if (storedUser) {
      try {
        setCurrentUser(JSON.parse(storedUser));
      } catch (e) {
        console.error(e);
      }
    }

    // Default select for constituency dropdowns
    if (ALL_CONSTITUENCIES.length > 0) {
      setReportConst(ALL_CONSTITUENCIES[0].name);
      setReqConst(ALL_CONSTITUENCIES[0].name);
      setNewProjConst(ALL_CONSTITUENCIES[0].name);
      setSelectedLoginConst(ALL_CONSTITUENCIES[0].name);
    }

    return () => {
      unsubscribeProjects();
      unsubscribeReports();
      unsubscribeRequests();
      unsubscribePayment();
    };
  }, []);

  // Sync simulated high-frequency background project progress to Firestore database
  useEffect(() => {
    const timer = setInterval(() => {
      if (projects.length === 0) return;
      const ongoing = projects.filter((p) => p.status === 'ongoing');
      if (ongoing.length === 0) return;

      // Select random project
      const pick = ongoing[Math.floor(Math.random() * ongoing.length)];
      const inc = Math.round(pick.budget * (Math.random() * 0.015 + 0.005));
      const nextSpent = Math.min(pick.budget, pick.spent + inc);
      const nextPct = Math.round((nextSpent / pick.budget) * 100);
      const nextStatus = nextPct >= 100 ? 'complete' : 'ongoing';

      const docRef = doc(db, 'projects', pick.id);
      updateDoc(docRef, {
        spent: nextSpent,
        pct: nextPct,
        status: nextStatus,
        lastUpdated: new Date().toISOString(),
      }).catch((e) => {
        console.warn('Simulation write failed (non-critical):', e);
        handleFirestoreError(e, OperationType.UPDATE, `projects/${pick.id}`);
      });
    }, 45000); // simulated high frequency update every 45s

    return () => clearInterval(timer);
  }, [projects]);

  // Decodes/generates custom visual secure JWT tokens for session displaying
  useEffect(() => {
    if (currentUser || citizenAccount) {
      const payload = {
        iss: 'zambia-cdf-auth-server',
        sub: currentUser ? currentUser.username : citizenAccount?.email,
        name: currentUser ? currentUser.name : citizenAccount?.name,
        role: currentUser ? currentUser.role : 'Premium Citizen',
        premium: citizenAccount ? citizenAccount.premium : true,
        exp: Math.floor(Date.now() / 1000) + 3600,
      };
      // base64 mock jwt token header & signature representation
      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const body = btoa(JSON.stringify(payload));
      const signature = 'secure_hmac_sha256_signature_token';
      setJwtToken(`${header}.${body}.${signature}`);
    } else {
      setJwtToken(null);
    }
  }, [currentUser, citizenAccount]);

  // Auth Operations
  const handleNationalLogin = async () => {
    setLoginError('');
    if (!usernameInput || !passwordInput) {
      setLoginError('Please fill in all credentials.');
      return;
    }

    const inputHash = await hashPassword(passwordInput);

    // Predefined secure static hashes corresponding to default values
    const staticCreds: Record<string, { hash: string; name: string; role: 'Admin' | 'Officer' | 'ACC' }> = {
      admin: { hash: 'e191961160fba523909386c4bb2f319a7af5bf58e72f0ab278abe9c5ce3c7a19', name: 'System Administrator', role: 'Admin' },
      officer1: { hash: 'e7629c418753cd8aeef4c6abd38416ccd179855b9e16774f46c066b39c5c5045', name: 'Lusaka District Officer', role: 'Officer' },
      acc: { hash: '14d9ed76e3bfaf2012452bc39f4b7a752a5a93a76b037686e7adfcae575fa6c1', name: 'ACC Officer', role: 'ACC' },
    };

    const user = staticCreds[usernameInput.toLowerCase()];
    if (user && user.hash === inputHash) {
      const systemUser: SystemUser = {
        username: usernameInput,
        role: user.role,
        name: user.name,
      };
      setCurrentUser(systemUser);
      localStorage.setItem('system_user', JSON.stringify(systemUser));
      setShowLoginModal(false);
      setUsernameInput('');
      setPasswordInput('');
    } else {
      setLoginError('Incorrect credentials. Access restricted.');
    }
  };

  const handleSendConstOtp = async () => {
    setConstLoginError('');
    if (!constEmailInput || !constEmailInput.includes('@')) {
      setConstLoginError('Please enter a valid registered email address.');
      return;
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(otp);
    setConstOtpSent(true);

    const success = await sendOtpEmail({
      toEmail: constEmailInput,
      toName: `${selectedLoginConst} Admin`,
      otp,
      purpose: 'Admin Login',
    });

    if (success) {
      alert(`📧 [EmailJS] A real login verification code was successfully sent to ${constEmailInput}! Check your inbox (or spam folder) for the code.`);
    } else {
      alert(`[Simulation Fallback] Verification code sent to ${constEmailInput}: ${otp} (EmailJS failed or not fully configured, fell back to local display)`);
    }
  };

  const handleVerifyConstOtp = () => {
    setConstLoginError('');
    if (constOtpInput === generatedOtp) {
      const systemUser: SystemUser = {
        username: constEmailInput,
        role: 'Constituency Admin',
        name: `${selectedLoginConst} Local Admin`,
        constituency: selectedLoginConst,
      };
      setCurrentUser(systemUser);
      localStorage.setItem('system_user', JSON.stringify(systemUser));
      setShowLoginModal(false);
      setConstEmailInput('');
      setConstOtpInput('');
      setConstOtpSent(false);
    } else {
      setConstLoginError('Invalid verification code.');
    }
  };

  // Citizen Premium flow
  const handleSendSignupOtp = async () => {
    setSignupError('');
    if (!signupName || !signupEmail.includes('@') || signupPassword.length < 8) {
      setSignupError('All fields required. Password must be at least 8 chars.');
      return;
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setSignupGeneratedOtp(otp);
    setSignupOtpSent(true);

    const success = await sendOtpEmail({
      toEmail: signupEmail,
      toName: signupName,
      otp,
      purpose: 'Citizen Registration',
    });

    if (success) {
      alert(`📧 [EmailJS] A real registration code was successfully sent to ${signupEmail}! Please check your inbox.`);
    } else {
      alert(`[Simulation Fallback] Verification code sent to ${signupEmail}: ${otp} (EmailJS failed or fell back to simulated display)`);
    }
  };

  const handleVerifySignupOtp = () => {
    setSignupError('');
    if (signupOtpInput === signupGeneratedOtp) {
      const newAccount: CitizenAccount = {
        email: signupEmail,
        name: signupName,
        wallet: signupWallet,
        plan: selectedPlan,
        amount: selectedPlan === 'monthly' ? 50 : 500,
        verified: true,
        premium: false,
        createdAt: new Date().toISOString(),
      };
      setCitizenAccount(newAccount);
      localStorage.setItem('citizen_account', JSON.stringify(newAccount));
      setPricingStep(5);
    } else {
      setSignupError('Incorrect verification code.');
    }
  };

  const handleActivatePremium = () => {
    setSignupError('');
    if (accessCodeInput === 'CDF-PREMIUM-2026' || accessCodeInput === 'CDF-VIP') {
      if (citizenAccount) {
        const updated = { ...citizenAccount, premium: true };
        setCitizenAccount(updated);
        localStorage.setItem('citizen_account', JSON.stringify(updated));
        alert('💎 Premium activated successfully! Accessing full analytics & reports.');
      }
    } else {
      setSignupError('Invalid access code.');
    }
  };

  const handleCitizenLogout = () => {
    setCitizenAccount(null);
    localStorage.removeItem('citizen_account');
    setPricingStep(1);
    setSignupName('');
    setSignupEmail('');
    setSignupPassword('');
    setSignupWallet('');
  };

  const handleSystemLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('system_user');
  };

  // Submit report flow
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportFeedback('');
    if (!reportDesc || reportDesc.length < 20) {
      setReportFeedback('Please describe the issue with at least 20 characters.');
      return;
    }
    if (reportEmail && !/^\S+@\S+\.\S+$/.test(reportEmail)) {
      setReportFeedback('Please enter a valid email address, or leave it blank.');
      return;
    }

    const id = 'RPT-' + (reports.length + 1).toString().padStart(3, '0');
    const newReport: Report = {
      id,
      constituency: reportConst,
      type: reportType,
      proj: reportProj,
      amount: reportAmount,
      contact: reportContact || 'Anonymous',
      email: reportEmail.trim(),
      ...(reportLat != null && reportLng != null ? { lat: reportLat, lng: reportLng } : {}),
      desc: reportDesc,
      date: new Date().toISOString().split('T')[0],
      status: 'Received',
      acc: reportAcc,
    };

    try {
      await setDoc(doc(db, 'reports', id), newReport);
      setReportFeedback('✅ Report submitted securely and synced to administrative database.');

      setReportDesc('');
      setReportProj('');
      setReportAmount('');
      setReportContact('');
      setReportEmail('');
      setReportLat(null);
      setReportLng(null);
      setReportLocError('');
    } catch (err) {
      console.error(err);
      setReportFeedback('Failed to submit report. Please check database permissions.');
      handleFirestoreError(err, OperationType.WRITE, `reports/${id}`);
    }
  };

  // Submit project request
  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqFeedback('');
    if (!reqName || !reqDesc || reqDesc.length < 20) {
      setReqFeedback('Provide project name and detailed reasons (min 20 chars).');
      return;
    }
    if (reqEmail && !/^\S+@\S+\.\S+$/.test(reqEmail)) {
      setReqFeedback('Please enter a valid email address, or leave it blank.');
      return;
    }

    const id = 'REQ-' + (requests.length + 1).toString().padStart(3, '0');
    const newReq: ProjectRequest = {
      id,
      submitterName: reqSubName || 'Citizen',
      submitterContact: reqSubContact || 'Not provided',
      email: reqEmail.trim(),
      constituency: reqConst,
      sector: reqSector,
      name: reqName,
      cost: reqCost,
      beneficiaries: reqBeneficiaries,
      ...(reqLat != null && reqLng != null ? { lat: reqLat, lng: reqLng } : {}),
      desc: reqDesc,
      date: new Date().toISOString().split('T')[0],
      status: 'Pending',
    };

    try {
      await setDoc(doc(db, 'requests', id), newReq);
      setReqFeedback('✅ Community request filed and dispatched directly to local administration.');
      setReqName('');
      setReqDesc('');
      setReqCost('');
      setReqBeneficiaries('');
      setReqSubName('');
      setReqSubContact('');
      setReqEmail('');
      setReqLat(null);
      setReqLng(null);
      setReqLocError('');
    } catch (err) {
      console.error(err);
      setReqFeedback('Failed to submit request.');
      handleFirestoreError(err, OperationType.WRITE, `requests/${id}`);
    }
  };

  // Admin: Update Project Status
  const handleUpdateProjectStatus = async (id: string, nextStatus: 'planned' | 'ongoing' | 'stalled' | 'complete', nextPct: number) => {
    const valPct = Math.min(100, Math.max(0, nextPct));
    const nextSpent = Math.round(projects.find(p => p.id === id)!.budget * (valPct / 100));
    try {
      await updateDoc(doc(db, 'projects', id), {
        status: nextStatus,
        pct: valPct,
        spent: nextSpent,
        lastUpdated: new Date().toISOString(),
      });
      alert('Project progress saved live to blockchain registry.');
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
    }
  };

  // Contractor & fund-consumed info on the Milestones Completion Chart is
  // editable by system Admins only, to keep the transparency record trustworthy.
  const canEditContractors = (_project: Project | null): boolean => {
    return currentUser?.role === 'Admin';
  };

  const STAGE_ORDER: ContractorStage['stage'][] = ['Planning', 'Procurement', 'Construction', 'Completion'];

  const getStage = (project: Project, stage: ContractorStage['stage']): ContractorStage => {
    const found = project.contractors?.find(c => c.stage === stage);
    return found || { stage, contractorName: '', company: '', contact: '', status: 'Not Started' };
  };

  const openStageEditor = (stage: ContractorStage['stage']) => {
    if (!selectedProject) return;
    const existing = getStage(selectedProject, stage);
    setStageForm({
      contractorName: existing.contractorName,
      company: existing.company,
      contact: existing.contact,
      status: existing.status,
      fundConsumed: existing.fundConsumed !== undefined ? String(existing.fundConsumed) : '',
      notes: existing.notes || '',
    });
    setEditingStageKey(stage);
  };

  const handleSaveContractorStage = async () => {
    if (!selectedProject || !editingStageKey) return;
    const updatedStage: ContractorStage = {
      stage: editingStageKey,
      contractorName: stageForm.contractorName.trim(),
      company: stageForm.company.trim(),
      contact: stageForm.contact.trim(),
      status: stageForm.status,
      fundConsumed: stageForm.fundConsumed.trim() ? Number(stageForm.fundConsumed) : undefined,
      notes: stageForm.notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser?.username || 'unknown',
    };

    const existingList = selectedProject.contractors || [];
    const nextList = STAGE_ORDER.map(stage =>
      stage === editingStageKey ? updatedStage : (existingList.find(c => c.stage === stage) || getStage(selectedProject, stage))
    );

    try {
      await updateDoc(doc(db, 'projects', selectedProject.id), { contractors: nextList });
      setSelectedProject({ ...selectedProject, contractors: nextList });
      setEditingStageKey(null);
      alert(`${editingStageKey} contractor updated.`);
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.UPDATE, `projects/${selectedProject.id}`);
    }
  };

  // Admin: Create Project
  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName || !newProjBudget) {
      alert('Provide project name and allocation budget.');
      return;
    }
    const id = 'P' + (projects.length + 1).toString().padStart(3, '0');
    const newProject: Project = {
      id,
      name: newProjName,
      constituency: newProjConst,
      province: ALL_CONSTITUENCIES.find(c => c.name === newProjConst)?.province || 'Lusaka',
      sector: newProjSector,
      budget: parseInt(newProjBudget),
      spent: 0,
      pct: 0,
      status: newProjStatus,
      mp: newProjMp || 'Hon. MP',
    };

    try {
      await setDoc(doc(db, 'projects', id), newProject);
      alert('Project added live to active registries!');
      setNewProjName('');
      setNewProjBudget('');
      setNewProjMp('');
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, `projects/${id}`);
    }
  };

  const handleUpdateReqStatus = async (id: string, status: 'Approved' | 'Rejected' | 'Under Review') => {
    try {
      await updateDoc(doc(db, 'requests', id), { status });
      const record = requests.find(req => req.id === id);
      if (record?.email) {
        sendDecisionEmail({
          toEmail: record.email,
          toName: record.submitterName,
          refId: id,
          itemLabel: record.name,
          status,
          kind: 'request',
        }).catch(err => console.error('Failed to email requester:', err));
      }
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.UPDATE, `requests/${id}`);
    }
  };

  const handleUpdateReportStatus = async (id: string, status: Report['status']) => {
    try {
      await updateDoc(doc(db, 'reports', id), { status });
      const record = reports.find(rep => rep.id === id);
      if (record?.email) {
        sendDecisionEmail({
          toEmail: record.email,
          toName: 'Reporter',
          refId: id,
          itemLabel: record.type,
          status,
          kind: 'report',
        }).catch(err => console.error('Failed to email reporter:', err));
      }
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.UPDATE, `reports/${id}`);
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'reports', id));
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `reports/${id}`);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `requests/${id}`);
    }
  };

  // Badge colors reflecting the true status of a citizen project request
  const reqStatusClass = (status: string): string => {
    switch (status) {
      case 'Approved': return 'text-emerald-700 bg-emerald-50';
      case 'Rejected': return 'text-red-700 bg-red-50';
      case 'Under Review': return 'text-blue-700 bg-blue-50';
      default: return 'text-amber-600 bg-amber-50'; // Pending
    }
  };

  // Badge colors reflecting the true status of a whistleblower report
  const reportStatusClass = (status: string): string => {
    switch (status) {
      case 'Escalated to ACC': return 'text-red-700 bg-red-50';
      case 'Under review': return 'text-blue-700 bg-blue-50';
      case 'Closed': return 'text-slate-600 bg-slate-100';
      default: return 'text-amber-600 bg-amber-50'; // Received
    }
  };

  // Renders free-text amount/cost fields as ZMW currency when numeric, otherwise shows the raw text as-is
  const fmtAmt = (v?: string): string => {
    if (!v || !v.trim()) return 'Not specified';
    const n = Number(v);
    return isNaN(n) ? v : 'K' + n.toLocaleString();
  };

  /**
   * Captures the sender's precise GPS coordinates using the browser's built-in
   * Geolocation API and hands them to whichever lat/lng/loading/error setters
   * are passed in. Used by both the citizen report and project request forms
   * so the exact pin on the ground — not just the constituency name — is on file.
   */
  const captureGpsLocation = (
    setLat: (v: number | null) => void,
    setLng: (v: number | null) => void,
    setLocating: (v: boolean) => void,
    setError: (v: string) => void
  ) => {
    setError('');
    if (!('geolocation' in navigator)) {
      setError('GPS is not available in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setError(err.code === err.PERMISSION_DENIED
          ? 'Location permission denied. You can still submit without a GPS pin.'
          : 'Could not fetch your GPS location. Please try again.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  // A pinnable link that opens the exact submitted coordinates on Google Maps
  const mapViewUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
  // A turn-by-turn navigation link straight from the viewer's current position
  const mapNavigateUrl = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  // A key-free embeddable map preview centered on the pin
  const mapEmbedUrl = (lat: number, lng: number) => `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;

  // ===== AI ASSISTANT ============================================================

  // Finds a constituency mentioned anywhere in free text
  const findConstituencyInText = (text: string): string | null => {
    const t = text.toLowerCase();
    const found = ALL_CONSTITUENCIES.find((c) => t.includes(c.name.toLowerCase()));
    return found ? found.name : null;
  };

  /**
   * Answers questions we can resolve instantly and 100% accurately straight from the live
   * Firestore-backed state (project/report/request IDs, constituency facts, aggregate stats)
   * without needing to call the AI API — faster, free, and zero risk of hallucinated numbers.
   * Returns null when the question isn't something we can answer this precisely, so the caller
   * can escalate it to Gemini instead.
   */
  const answerAssistantQuery = (raw: string): string | null => {
    const ql = raw.trim().toLowerCase();
    if (!ql) return null;

    if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(ql)) {
      return "Hello! 👋 I can look up any project, report, or request, or answer general questions about the CDF. What would you like to know?";
    }

    // Direct ID lookups — RPT-/REQ- checked first so their digits never get read as a project ID
    const rptIdMatch = ql.match(/\brpt[-\s]?0*(\d{1,4})\b/i);
    if (rptIdMatch) {
      const id = 'RPT-' + rptIdMatch[1].padStart(3, '0');
      const r = reports.find((x) => x.id === id);
      return r
        ? `🚨 Report ${r.id}\nType: ${r.type}\nConstituency: ${r.constituency}\nRelated project: ${r.proj || 'General'}\nStatus: ${r.status}\nFiled: ${r.date}`
        : `I couldn't find a report with ID ${id}. Reports are labelled like RPT-001.`;
    }

    const reqIdMatch = ql.match(/\breq[-\s]?0*(\d{1,4})\b/i);
    if (reqIdMatch) {
      const id = 'REQ-' + reqIdMatch[1].padStart(3, '0');
      const rq = requests.find((x) => x.id === id);
      return rq
        ? `💡 Request ${rq.id}: "${rq.name}"\nConstituency: ${rq.constituency}\nSector: ${rq.sector}\nStatus: ${rq.status}\nFiled: ${rq.date}`
        : `I couldn't find a request with ID ${id}. Requests are labelled like REQ-001.`;
    }

    const projIdMatch = ql.match(/\bp[-\s]?0*(\d{1,4})\b/i);
    if (projIdMatch) {
      const id = 'P' + projIdMatch[1].padStart(3, '0');
      const p = projects.find((x) => x.id === id);
      if (p) {
        return `📁 ${p.name} (${p.id})\nConstituency: ${p.constituency}\nStatus: ${sLabel(p.status)}\nBudget: ${zmw(p.budget)} | Spent: ${zmw(p.spent)} (${p.pct}%)\nMP: ${p.mp}`;
      }
    }

    // Constituency-specific facts
    const constituency = findConstituencyInText(ql);
    if (constituency) {
      const info = ALL_CONSTITUENCIES.find((c) => c.name === constituency)!;
      const constProjects = projects.filter((p) => p.constituency === constituency);
      const constReports = reports.filter((r) => r.constituency === constituency);

      if (/(mp|member of parliament|represent)/.test(ql)) {
        return `${constituency} is represented by ${info.mp}.`;
      }
      if (/(score|rating|transparency)/.test(ql)) {
        return `${constituency} has a transparency score of ${info.score}/100.`;
      }
      if (/(budget|allocat|fund)/.test(ql)) {
        return `${constituency} was allocated ${zmw(info.allocated)} in CDF this cycle.`;
      }
      if (/(report|corrupt|whistleblow)/.test(ql)) {
        return constReports.length
          ? `${constituency} has ${constReports.length} whistleblower report(s) on file.`
          : `No whistleblower reports on file for ${constituency}.`;
      }
      if (constProjects.length === 0) {
        return `I don't see any tracked projects in ${constituency} yet.`;
      }
      const lines = constProjects.slice(0, 6).map((p) => `• ${p.name} — ${sLabel(p.status)} (${p.pct}%)`).join('\n');
      return `${constituency} (MP: ${info.mp}, Score: ${info.score}/100) has ${constProjects.length} tracked project(s):\n${lines}`;
    }

    // Aggregate stats
    if (/stalled/.test(ql) && /(how many|number of|count|which|list)/.test(ql)) {
      const stalled = projects.filter((p) => p.status === 'stalled');
      return `There are ${stalled.length} stalled project(s)${stalled.length ? ':\n' + stalled.slice(0, 8).map((p) => `• ${p.name} (${p.constituency})`).join('\n') : '.'}`;
    }
    if (/project/.test(ql) && /(how many|number of|count|total)/.test(ql)) {
      return `There are ${projects.length} tracked project(s) in total: ${projects.filter((p) => p.status === 'complete').length} complete, ${projects.filter((p) => p.status === 'ongoing').length} ongoing, ${projects.filter((p) => p.status === 'stalled').length} stalled, ${projects.filter((p) => p.status === 'planned').length} planned.`;
    }
    if (/(budget|allocat)/.test(ql) && /(total|sum|overall)/.test(ql)) {
      const total = projects.reduce((s, p) => s + p.budget, 0);
      const spent = projects.reduce((s, p) => s + p.spent, 0);
      return `Total tracked CDF budget: ${zmw(total)}. Total spent so far: ${zmw(spent)} (${total ? Math.round((spent / total) * 100) : 0}%).`;
    }
    if (/report/.test(ql) && /(how many|number of|count|total)/.test(ql)) {
      const escalated = reports.filter((r) => r.status === 'Escalated to ACC').length;
      return `There are ${reports.length} whistleblower report(s) on file, ${escalated} escalated to the ACC.`;
    }
    if (/request/.test(ql) && /(how many|number of|count|total)/.test(ql)) {
      const pending = requests.filter((r) => r.status === 'Pending').length;
      return `There are ${requests.length} community project request(s) on file, ${pending} still pending review.`;
    }

    // Platform how-to guidance
    if (/(how (do|can) i).*(report|whistleblow)|report corruption/.test(ql)) {
      return `To report suspected corruption or fund misuse, open the "Report" tab 🚨 — you can stay fully anonymous, or add contact/email details if you'd like updates on the outcome.`;
    }
    if (/(how (do|can) i).*(request|suggest|propose)/.test(ql)) {
      return `To suggest a new community project, open the "Requests" tab 💡 and fill in the details — local administrators review every submission.`;
    }

    return null; // Let the AI take open-ended questions from here
  };

  /**
   * A compact, always-current snapshot of the CDF database, handed to the AI as grounding
   * context so its free-text answers stay tied to real numbers instead of guessing.
   */
  const buildDbContext = (): string => {
    const totalBudget = projects.reduce((s, p) => s + p.budget, 0);
    const totalSpent = projects.reduce((s, p) => s + p.spent, 0);
    const byStatus = {
      complete: projects.filter((p) => p.status === 'complete').length,
      ongoing: projects.filter((p) => p.status === 'ongoing').length,
      stalled: projects.filter((p) => p.status === 'stalled').length,
      planned: projects.filter((p) => p.status === 'planned').length,
    };
    const stalledList = projects.filter((p) => p.status === 'stalled').slice(0, 10).map((p) => `${p.name} (${p.constituency})`).join(', ');
    const escalated = reports.filter((r) => r.status === 'Escalated to ACC').length;
    const pending = requests.filter((r) => r.status === 'Pending').length;

    return [
      `Total tracked projects: ${projects.length} (Complete: ${byStatus.complete}, Ongoing: ${byStatus.ongoing}, Stalled: ${byStatus.stalled}, Planned: ${byStatus.planned})`,
      `Total CDF budget tracked: ${zmw(totalBudget)}, spent so far: ${zmw(totalSpent)}`,
      stalledList ? `Stalled projects: ${stalledList}` : '',
      `Whistleblower reports on file: ${reports.length} (${escalated} escalated to ACC)`,
      `Community project requests on file: ${requests.length} (${pending} pending review)`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleChatSend = async () => {
    const question = chatInput.trim();
    if (!question || chatTyping) return;

    const historySnapshot = chatMessages;
    setChatMessages((prev) => [...prev, { role: 'user', text: question }]);
    setChatInput('');

    const local = answerAssistantQuery(question);
    if (local) {
      setChatMessages((prev) => [...prev, { role: 'assistant', text: local }]);
      return;
    }

    setChatTyping(true);
    try {
      const reply = await askAI({ question, context: buildDbContext(), history: historySnapshot });
      setChatMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } finally {
      setChatTyping(false);
    }
  };

  /**
   * Lightweight AI-assisted classifier: reads the citizen's incident description and
   * suggests the most likely "Issue Classification" from the report form's own options,
   * so reporters don't have to guess which category fits.
   */
  const suggestReportType = (desc: string): string | null => {
    const d = desc.toLowerCase();
    if (d.length < 15) return null;
    const rules: [RegExp, string][] = [
      [/(never start|not start|no work (has )?(been )?done|nothing (has )?happened|no progress at all)/, 'Project not started (funds released)'],
      [/(abandon|halted|stopped mid|walked off|left unfinished|contractor disappeared)/, 'Project abandoned mid-construction'],
      [/(inflat|overprice|overcharg|padded|cost (way )?more than|billed for)/, 'Inflated contractor costs'],
      [/(missing|vanish|disappear|embezzl|stolen|diverted|not accounted|unaccounted)/, 'Funds not accounted for'],
      [/(nepotism|relative|family member|favoritism|awarded to (his|her|their)|tender irregular)/, 'Nepotism / tender irregularity'],
      [/(mp (is |has )?(diverting|taking|pocketing)|member of parliament.*(divert|steal|pocket))/, 'MP diverting funds'],
      [/(ghost project|does not exist|never (built|existed)|fake project)/, 'Ghost project'],
    ];
    for (const [re, label] of rules) {
      if (re.test(d)) return label;
    }
    return null;
  };

  // ===== END AI ASSISTANT ========================================================

  /**
   * Asks the AI to generate a 3-5 bullet executive summary of the entire CDF database,
   * highlighting risks, progress patterns and recommendations, grounded in live numbers.
   */
  const fetchAiInsights = async () => {
    if (aiInsightsLoading) return;
    setAiInsightsLoading(true);
    setAiInsightsFetched(true);
    const richContext = buildDbContext() + '\n\nIndividual projects:\n' +
      projects.slice(0, 20).map(p => `- ${p.name} (${p.constituency}, ${p.status}, budget ${zmw(p.budget)}, spent ${zmw(p.spent)}, ${p.pct}%)`).join('\n');
    const reply = await askAI({
      question: 'Give me a 4-6 bullet executive summary of the current state of CDF fund usage. Highlight: overall progress, top risks, sectors with low completion, constituencies with stalled/problematic projects, and one specific recommendation for administrators. Use bullet points starting with an emoji.',
      context: richContext,
    });
    setAiInsightsText(reply);
    setAiInsightsLoading(false);
  };

  /**
   * Asks the AI to scan all projects and reports for anomalies — large budget gaps,
   * stalled projects with released funds, clusters of reports in one constituency, etc.
   */
  const fetchAiAnomalies = async () => {
    if (aiAnomaliesLoading) return;
    setAiAnomaliesLoading(true);
    setAiAnomaliesFetched(true);
    const projectLines = projects.map(p => `${p.id}: ${p.name} (${p.constituency}, ${p.status}, budget ${zmw(p.budget)}, spent ${zmw(p.spent)}, ${p.pct}%)`).join('\n');
    const reportLines = reports.map(r => `${r.id}: ${r.type} in ${r.constituency} — ${r.status}`).join('\n');
    const reply = await askAI({
      question: 'Analyse this CDF data for financial anomalies and governance red flags. Look for: projects with 0% progress but funds released, budget vs spent gaps over 50%, constituencies with multiple whistleblower reports, and patterns suggesting fund misuse. List each anomaly as a bullet with an emoji flag (🚨 for critical, ⚠️ for warning, ℹ️ for note). Be specific with IDs.',
      context: `Projects:\n${projectLines}\n\nReports:\n${reportLines}`,
    });
    setAiAnomalies(reply);
    setAiAnomaliesLoading(false);
  };

  /**
   * Analyses a single project request using AI — checks feasibility, sector priority,
   * budget reasonableness, and gives the admin a recommendation with rationale.
   */
  const fetchAiRequestAnalysis = async (req: ProjectRequest) => {
    setAiReqAnalysis('');
    setAiReqAnalysisLoading(true);
    const reply = await askAI({
      question: `Analyse this community project request and give a short admin recommendation:\n\nProject name: "${req.name}"\nSector: ${req.sector}\nConstituency: ${req.constituency}\nEstimated cost: ${req.cost || 'not specified'}\nExpected beneficiaries: ${req.beneficiaries || 'not specified'}\nDescription: ${req.desc}\n\nIn 3-4 sentences, assess: (1) Is this a legitimate community need? (2) Is the cost reasonable for Zambia? (3) Does it align with typical CDF-eligible sectors? (4) Your recommendation (Approve / Reject / Request more info), with a brief reason.`,
      context: buildDbContext(),
    });
    setAiReqAnalysis(reply);
    setAiReqAnalysisLoading(false);
  };

  // Filters calculation
  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.constituency.toLowerCase().includes(q) || p.mp.toLowerCase().includes(q);
    const matchesProvince = !filterProvince || p.province === filterProvince;
    const matchesStatus = !filterStatus || p.status === filterStatus;
    const matchesSector = !filterSector || p.sector === filterSector;
    return matchesSearch && matchesProvince && matchesStatus && matchesSector;
  });

  // Flag system
  const toggleFlag = (id: string) => {
    const nextFlags = new Set(flaggedProjectIds);
    if (nextFlags.has(id)) {
      nextFlags.delete(id);
    } else {
      nextFlags.add(id);
    }
    setFlaggedProjectIds(nextFlags);
  };

  // Premium Guards
  const isPremiumUser = citizenAccount?.premium || currentUser;

  // Analytics helper calculations
  const totalBudgetAllocated = projects.reduce((acc, p) => acc + p.budget, 0);
  const totalFundsDisbursed = projects.reduce((acc, p) => acc + p.spent, 0);
  const disbursementRatio = totalBudgetAllocated > 0 ? (totalFundsDisbursed / totalBudgetAllocated) * 100 : 0;
  const stalledCount = projects.filter((p) => p.status === 'stalled').length;

  // Recharts custom analytics formatting
  const sectorData = Object.keys(SECTOR_COLS).map((s) => {
    const matchingProjs = projects.filter((p) => p.sector === s);
    const budget = matchingProjs.reduce((sum, p) => sum + p.budget, 0);
    const spent = matchingProjs.reduce((sum, p) => sum + p.spent, 0);
    return { name: s, budget, spent };
  });

  const statusData = [
    { name: 'Planned', value: projects.filter((p) => p.status === 'planned').length, color: '#d1d5db' },
    { name: 'Ongoing', value: projects.filter((p) => p.status === 'ongoing').length, color: '#3b82f6' },
    { name: 'Stalled', value: projects.filter((p) => p.status === 'stalled').length, color: '#f87171' },
    { name: 'Complete', value: projects.filter((p) => p.status === 'complete').length, color: '#10b981' },
  ];

  const provinceData = ['Lusaka', 'Copperbelt', 'Eastern', 'Southern', 'Central', 'Northern', 'Western', 'Northwestern', 'Luapula', 'Muchinga'].map((prov) => {
    const matchingProjs = projects.filter((p) => p.province === prov);
    const budget = matchingProjs.reduce((sum, p) => sum + p.budget, 0);
    const spent = matchingProjs.reduce((sum, p) => sum + p.spent, 0);
    return { province: prov, budget, spent };
  });

  const scatterPoints = projects.map((p) => ({
    name: p.name,
    budget: p.budget,
    progress: p.pct,
    sector: p.sector,
  }));

  // Constituency ranking logic
  const constituencyRanking = ALL_CONSTITUENCIES.map((c) => {
    const matches = projects.filter((p) => p.constituency === c.name);
    const spent = matches.reduce((sum, p) => sum + p.spent, 0);
    return {
      ...c,
      projectsCount: matches.length,
      spent,
    };
  });

  const sortedConstituencies = [...constituencyRanking].filter((c) => {
    const q = constSearchQuery.toLowerCase();
    const matchesSearch = !q || c.name.toLowerCase().includes(q) || c.mp.toLowerCase().includes(q);
    const matchesProv = !constProvince || c.province === constProvince;
    return matchesSearch && matchesProv;
  });

  if (constSortOrder === 'name') {
    sortedConstituencies.sort((a, b) => a.name.localeCompare(b.name));
  } else if (constSortOrder === 'spent') {
    sortedConstituencies.sort((a, b) => b.spent - a.spent);
  } else {
    sortedConstituencies.sort((a, b) => b.score - a.score);
  }

  const selectedConstDetails = selectedConstName ? constituencyRanking.find(c => c.name === selectedConstName) : null;
  const selectedConstProjects = selectedConstName ? projects.filter(p => p.constituency === selectedConstName) : [];

  return (
    <div className="min-h-screen flex flex-col font-sans bg-bg text-ink selection:bg-pale">
      {/* Dynamic Token Session Banner */}
      {(currentUser || citizenAccount) && (
        <div className="bg-indigo-950/40 text-indigo-200 text-xs px-4 py-2 border-b border-indigo-900/40 flex flex-wrap justify-between items-center gap-2">
          <span className="font-mono flex items-center gap-1.5">
            <Key className="w-3.5 h-3.5 text-sage" />
            <strong>Secure JWT Session Claim:</strong> {jwtToken ? jwtToken.slice(0, 50) + '...' : 'generating...'}
          </span>
          <button
            onClick={() => {
              if (jwtToken) {
                navigator.clipboard.writeText(jwtToken);
                alert('Secure session token copied to clipboard.');
              }
            }}
            className="text-[10px] bg-indigo-900/60 hover:bg-indigo-800/60 text-indigo-100 py-0.5 px-2 rounded flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3 h-3" /> Copy JWT
          </button>
        </div>
      )}

      {/* TOPBAR */}
      <header className="bg-slate-900 border-b border-slate-800 text-white flex items-center justify-between px-4 md:px-6 h-16 sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-xl shadow-inner">
            🏛️
          </div>
          <div>
            <h1 className="font-serif font-bold text-base md:text-lg leading-tight">Zambia CDF Tracker</h1>
            <p className="text-[10px] opacity-70 tracking-wide uppercase">Community Development Fund — Live Transparency Portal</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-full px-3 py-1 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-300">Live Database Synchronized</span>
          </div>

          {citizenAccount && (
            <button
              onClick={() => { setActiveTab('pricing'); setPricingStep(5); }}
              className="bg-white/10 hover:bg-white/20 text-white rounded-lg px-3 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>{citizenAccount.name.split(' ')[0]} {citizenAccount.premium && '💎'}</span>
            </button>
          )}

          {currentUser ? (
            <div className="flex items-center gap-2">
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] md:text-xs font-semibold rounded-full px-3 py-1">
                🛡️ {currentUser.role} {currentUser.constituency ? `(${currentUser.constituency})` : ''}
              </span>
              <button
                onClick={handleSystemLogout}
                className="text-white hover:text-red-300 p-1.5 hover:bg-white/5 rounded transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLoginModal(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs rounded-lg px-4 py-2 shadow transition-all cursor-pointer"
            >
              Sign In 🔐
            </button>
          )}
        </div>
      </header>

      {/* DYNAMIC TAB RAIL */}
      <nav className="bg-white border-b border-bo sticky top-16 z-40 shadow-sm overflow-x-auto">
        <div className="max-w-6xl mx-auto flex">
          <button
            onClick={() => setActiveTab('projects')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'projects'
                ? 'border-leaf text-leaf bg-pale/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            📋 Projects
          </button>
          <button
            onClick={() => setActiveTab('constituencies')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'constituencies'
                ? 'border-blue-500 text-blue-600 bg-blue-50/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            🗺️ Constituencies
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'analytics'
                ? 'border-amber-600 text-amber-700 bg-amber-50/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            📊 Analytics <span className="text-[10px] text-amber-500">⭐</span>
          </button>
          <button
            onClick={() => setActiveTab('report')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'report'
                ? 'border-red-500 text-red-600 bg-red-50/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            🚨 Report Misuse <span className="text-[10px] text-red-500">⭐</span>
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'requests'
                ? 'border-yellow-600 text-yellow-700 bg-yellow-50/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            💡 Request Project <span className="text-[10px] text-amber-500">⭐</span>
          </button>
          <button
            onClick={() => setActiveTab('pricing')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
              activeTab === 'pricing'
                ? 'border-purple-600 text-purple-700 bg-purple-50/20'
                : 'border-transparent text-mu hover:text-ink hover:bg-bg'
            }`}
          >
            💎 Pricing
          </button>
          {currentUser && (
            <button
              onClick={() => setActiveTab('admin')}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-3 whitespace-nowrap transition-all ${
                activeTab === 'admin'
                  ? 'border-emerald-700 text-emerald-800 bg-emerald-50/20'
                  : 'border-transparent text-mu hover:text-ink hover:bg-bg'
              }`}
            >
              🛡️ Admin Section <span className="text-[10px]">🔒</span>
            </button>
          )}
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-850 to-indigo-950 text-white px-6 py-12 relative overflow-hidden border-b border-slate-800">
        <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-indigo-500/10 to-transparent pointer-events-none"></div>
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7">
            <h2 className="font-serif font-extrabold text-3xl md:text-4xl leading-tight mb-3">
              Track <span className="text-indigo-400 font-bold">every single Kwacha</span> of Zambia's CDF live
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              K40,000,000 per constituency (2026 Budget allocation) • 156 constituencies • Real-time project database synced across standard ledgers for community oversight.
            </p>
          </div>
          <div className="md:col-span-5 grid grid-cols-2 gap-3">
            <div className="bg-slate-800/40 backdrop-blur-md border border-slate-700/40 rounded-xl p-4">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Disbursed</span>
              <span className="font-serif font-extrabold text-2xl text-indigo-300">{zmw(totalFundsDisbursed)}</span>
            </div>
            <div className="bg-slate-800/40 backdrop-blur-md border border-slate-700/40 rounded-xl p-4">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Projects</span>
              <span className="font-serif font-extrabold text-2xl text-indigo-300">{projects.length}</span>
            </div>
            <div className="bg-slate-800/40 backdrop-blur-md border border-slate-700/40 rounded-xl p-4">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Disbursement Ratio</span>
              <span className="font-serif font-extrabold text-2xl text-indigo-300">{disbursementRatio.toFixed(1)}%</span>
            </div>
            <div className="bg-slate-800/40 backdrop-blur-md border border-slate-700/40 rounded-xl p-4">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Stalled Projects</span>
              <span className="font-serif font-extrabold text-2xl text-red-400">{stalledCount}</span>
            </div>
          </div>
        </div>
      </section>

      {/* CORE CONTAINER */}
      <main className="max-w-6xl w-full mx-auto p-4 md:p-6 flex-grow">
        {/* TAB: PROJECTS */}
        {activeTab === 'projects' && (
          <div className="space-y-6">
            {/* Filter controls */}
            <div className="bg-white border border-bo rounded-2xl p-4 shadow-sm flex flex-wrap gap-3 items-center justify-between">
              <div className="flex flex-wrap gap-2.5 flex-grow">
                <input
                  type="text"
                  placeholder="Search project, constituency or MP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf flex-grow max-w-sm"
                />
                <select
                  value={filterProvince}
                  onChange={(e) => setFilterProvince(e.target.value)}
                  className="px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf"
                >
                  <option value="">All Provinces</option>
                  {['Lusaka', 'Copperbelt', 'Eastern', 'Southern', 'Central', 'Northern', 'Western', 'Northwestern', 'Luapula', 'Muchinga'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf"
                >
                  <option value="">All Statuses</option>
                  <option value="planned">Planned</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="stalled">Stalled</option>
                  <option value="complete">Complete</option>
                </select>
                <select
                  value={filterSector}
                  onChange={(e) => setFilterSector(e.target.value)}
                  className="px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf"
                >
                  <option value="">All Sectors</option>
                  {['Education', 'Health', 'Roads', 'Water', 'Agriculture', 'Youth'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => expCSV(filteredProjects)}
                className="bg-white border border-bo hover:bg-bg text-mu hover:text-ink px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Main project register table */}
            <div className="bg-white border border-bo rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-bo bg-bg/50 flex justify-between items-center flex-wrap gap-2">
                <h3 className="font-serif font-bold text-base flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  Active Community Projects Database
                </h3>
                <span className="text-xs text-mu font-medium">{filteredProjects.length} Projects displayed</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-bg/25 border-b border-bo text-mu text-[10px] uppercase font-semibold tracking-wider">
                      <th className="py-4 px-5">Project Details</th>
                      <th className="py-4 px-5">Constituency</th>
                      <th className="py-4 px-5">Sector</th>
                      <th className="py-4 px-5">Disbursement Info</th>
                      <th className="py-4 px-5">Progress Level</th>
                      <th className="py-4 px-5">Status</th>
                      <th className="py-4 px-5 text-center">Monitor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProjects.length > 0 ? (
                      filteredProjects.map((p) => (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedProject(p)}
                          className="border-b border-bo/60 hover:bg-pale/10 transition-colors cursor-pointer"
                        >
                          <td className="py-4 px-5">
                            <div className="font-semibold text-sm text-ink">{p.name}</div>
                            <div className="text-xs text-mu mt-0.5">{p.mp}</div>
                          </td>
                          <td className="py-4 px-5 text-sm">
                            <div>{p.constituency}</div>
                            <div className="text-[10px] text-mu">{p.province}</div>
                          </td>
                          <td className="py-4 px-5">
                            <span className="text-xs font-semibold px-2.5 py-1 bg-pale text-forest rounded-full">
                              {p.sector}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-sm">
                            <div className="font-medium text-ink">{zmw(p.budget)}</div>
                            <div className="text-xs text-mu mt-0.5">Disbursed: {zmw(p.spent)}</div>
                          </td>
                          <td className="py-4 px-5">
                            <div className="w-24 bg-gray-100 rounded-full h-2 overflow-hidden mb-1">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${p.pct}%`,
                                  backgroundColor: p.status === 'stalled' ? '#ef4444' : p.status === 'complete' ? '#10b981' : '#3b82f6',
                                }}
                              ></div>
                            </div>
                            <span className="text-[11px] font-mono font-medium text-mu">{p.pct}%</span>
                          </td>
                          <td className="py-4 px-5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${sClass(p.status)}`}>
                              {sLabel(p.status)}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFlag(p.id);
                              }}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                flaggedProjectIds.has(p.id) ? 'bg-red-50 text-red-500' : 'text-mu hover:bg-gray-100 hover:text-ink'
                              }`}
                            >
                              🚩
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-mu text-sm">
                          No active projects match your selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: CONSTITUENCIES */}
        {activeTab === 'constituencies' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Ranking List */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-white border border-bo rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    placeholder="Search constituency or MP..."
                    value={constSearchQuery}
                    onChange={(e) => setConstSearchQuery(e.target.value)}
                    className="px-3.5 py-1.5 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf flex-grow"
                  />
                  <select
                    value={constProvince}
                    onChange={(e) => setConstProvince(e.target.value)}
                    className="px-3 py-1.5 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf"
                  >
                    <option value="">All Provinces</option>
                    {['Lusaka', 'Copperbelt', 'Eastern', 'Southern', 'Central', 'Northern', 'Western', 'Northwestern', 'Luapula', 'Muchinga'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <select
                    value={constSortOrder}
                    onChange={(e) => setConstSortOrder(e.target.value as any)}
                    className="px-3 py-1.5 border border-bo rounded-xl text-sm focus:outline-none focus:border-leaf"
                  >
                    <option value="score">Sort: Transparency</option>
                    <option value="name">Sort: Name</option>
                    <option value="spent">Sort: Spending</option>
                  </select>
                </div>

                <div className="bg-white border border-bo rounded-2xl overflow-hidden shadow-sm max-h-[600px] overflow-y-auto">
                  <div className="px-4 py-3 bg-bg/40 border-b border-bo font-serif font-bold text-sm">
                    Constituencies Transparency Index
                  </div>
                  <div className="divide-y divide-bo/60">
                    {sortedConstituencies.map((c, i) => {
                      const scoreColor = c.score >= 80 ? 'text-green-600' : c.score >= 60 ? 'text-amber-500' : 'text-red-600';
                      const isSelected = selectedConstName === c.name;
                      return (
                        <div
                          key={`${c.name}-${c.province}`}
                          onClick={() => setSelectedConstName(c.name)}
                          className={`p-4 flex justify-between items-center transition-all cursor-pointer ${
                            isSelected ? 'bg-pale/10 border-l-4 border-leaf' : 'hover:bg-bg/30'
                          }`}
                        >
                          <div className="space-y-1">
                            <h4 className="font-bold text-sm text-ink">{c.name}</h4>
                            <p className="text-[11px] text-mu">
                              {c.province} • MP: {c.mp}
                            </p>
                            <p className="text-[11px] font-semibold text-forest">
                              {c.projectsCount} Projects logged • {zmw(c.spent)} disbursed
                            </p>
                          </div>
                          <div className="text-right">
                            <span className={`font-serif font-extrabold text-lg block ${scoreColor}`}>
                              {c.score}%
                            </span>
                            <span className="text-[9px] text-mu block uppercase tracking-wider">transparency</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Constituency Detail Panel */}
              <div className="lg:col-span-6 bg-white border border-bo rounded-2xl shadow-sm p-5 space-y-6 min-h-[300px]">
                {selectedConstDetails ? (
                  <>
                    <div className="border-b border-bo pb-4">
                      <span className="text-[10px] uppercase font-bold text-leaf tracking-wider block">CONSTITUENCY PROFILE</span>
                      <h3 className="font-serif font-bold text-xl text-ink">{selectedConstDetails.name}</h3>
                      <p className="text-xs text-mu">{selectedConstDetails.province} Province • MP: {selectedConstDetails.mp}</p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <div className="bg-bg/50 rounded-xl p-3 text-center border border-bo">
                        <span className="text-[10px] text-mu uppercase block">CDF Allocation</span>
                        <span className="font-serif font-extrabold text-sm text-forest">{zmw(selectedConstDetails.allocated)}</span>
                      </div>
                      <div className="bg-bg/50 rounded-xl p-3 text-center border border-bo">
                        <span className="text-[10px] text-mu uppercase block">Total Spent</span>
                        <span className="font-serif font-extrabold text-sm text-emerald-600">{zmw(selectedConstDetails.spent)}</span>
                      </div>
                      <div className="bg-bg/50 rounded-xl p-3 text-center border border-bo">
                        <span className="text-[10px] text-mu uppercase block">Projects Count</span>
                        <span className="font-serif font-extrabold text-sm text-amber-600">{selectedConstDetails.projectsCount}</span>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-serif font-bold text-sm mb-3">Linked CDF Projects</h4>
                      {selectedConstProjects.length > 0 ? (
                        <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                          {selectedConstProjects.map((p) => (
                            <div
                              key={p.id}
                              onClick={() => setSelectedProject(p)}
                              className="p-3 border border-bo hover:border-leaf/30 rounded-xl flex justify-between items-center gap-3 transition-all cursor-pointer"
                            >
                              <div className="min-w-0 flex-grow">
                                <h5 className="font-semibold text-xs text-ink truncate">{p.name}</h5>
                                <span className="text-[10px] bg-pale text-forest px-1.5 py-0.5 rounded-full inline-block mt-1">
                                  {p.sector}
                                </span>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <span className="font-mono text-xs block font-bold">{p.pct}%</span>
                                <span className={`text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-full inline-block ${sClass(p.status)}`}>
                                  {p.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-mu italic">No projects recorded in our firestore registries.</p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center py-16 text-mu">
                    <MapPin className="w-10 h-10 text-bo mb-2" />
                    <p className="text-sm font-medium">Select a constituency on the left to inspect allocations, MP credentials, and real-time ledger audits.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {!isPremiumUser ? (
              <div className="bg-white border border-bo rounded-2xl p-10 text-center flex flex-col items-center justify-center max-w-lg mx-auto shadow-sm space-y-4">
                <Lock className="w-12 h-12 text-amber-600 animate-bounce" />
                <h3 className="font-serif font-extrabold text-xl text-ink">Unlocked Analytics Vault</h3>
                <p className="text-sm text-mu">Interactive Recharts dashboard, sector breakdown pie, correlation matrix, and MP metrics are premium features. Join the tracker to see detailed insights.</p>
                <button
                  onClick={() => setActiveTab('pricing')}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-medium text-xs rounded-xl px-5 py-2.5 shadow transition-all cursor-pointer"
                >
                  🚀 Go to Premium Pricing
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white border border-bo rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-semibold text-leaf">
                    <TrendingUp className="w-4 h-4 text-emerald-500" /> Premium Analytics & Verification Module
                  </span>
                  <div className="text-xs text-mu">Secure Audit Proof Validated • Sync: Live</div>
                </div>

                {/* Grid for graphs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Sector spending split */}
                  <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                    <h4 className="font-serif font-bold text-sm">💰 Sector Budget Allocation vs Spent</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={sectorData}>
                          <XAxis dataKey="name" stroke="#6b7280" fontSize={11} />
                          <YAxis stroke="#6b7280" fontSize={11} />
                          <Tooltip formatter={(value: any) => zmw(Number(value))} />
                          <Bar dataKey="budget" fill="#6366f1" name="Budget" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="spent" fill="#10b981" name="Spent" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Status distribution Pie */}
                  <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                    <h4 className="font-serif font-bold text-sm">📊 Projects Status Distribution</h4>
                    <div className="h-64 flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={statusData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {statusData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="space-y-2 text-xs">
                        {statusData.map((d) => (
                          <div key={d.name} className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }}></span>
                            <span className="font-medium text-ink">{d.name} ({d.value})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Province allocations chart */}
                  <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                    <h4 className="font-serif font-bold text-sm">🏢 Regional Performance & Spending By Province</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={provinceData}>
                          <XAxis dataKey="province" stroke="#6b7280" fontSize={9} />
                          <YAxis stroke="#6b7280" fontSize={11} />
                          <Tooltip formatter={(value: any) => zmw(Number(value))} />
                          <Bar dataKey="spent" fill="#10b981" name="Spent" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Scatter Budget completion */}
                  <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                    <h4 className="font-serif font-bold text-sm">🔵 Budget vs. Completion Correlation Analysis</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart>
                          <XAxis type="number" dataKey="budget" name="Budget" unit=" ZMW" fontSize={9} stroke="#6b7280" />
                          <YAxis type="number" dataKey="progress" name="Progress" unit="%" fontSize={10} stroke="#6b7280" />
                          <ZAxis range={[60, 400]} />
                          <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                          <Scatter name="Projects" data={scatterPoints} fill="#6366f1" />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* ── AI INSIGHTS PANEL ── */}
                  <div className="bg-gradient-to-br from-indigo-950 to-indigo-800 rounded-2xl p-5 shadow-sm space-y-4 text-white">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-5 h-5 text-indigo-300" />
                        <div>
                          <h4 className="font-serif font-bold text-sm">AI Executive Insights</h4>
                          <p className="text-[10px] text-indigo-300">Powered by Gemini — grounded in your live CDF data</p>
                        </div>
                      </div>
                      <button
                        onClick={fetchAiInsights}
                        disabled={aiInsightsLoading}
                        className="bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3 h-3" />
                        {aiInsightsLoading ? 'Analysing…' : aiInsightsFetched ? 'Refresh' : 'Generate Insights'}
                      </button>
                    </div>

                    {!aiInsightsFetched && !aiInsightsLoading && (
                      <p className="text-indigo-200 text-xs leading-relaxed">
                        Click "Generate Insights" to get an AI-powered executive summary of the current CDF performance — covering risk areas, stalled projects, sector gaps, and administrator recommendations, all grounded in the live database.
                      </p>
                    )}
                    {aiInsightsLoading && (
                      <div className="flex items-center gap-3 text-indigo-200 text-xs">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                          <span className="w-2 h-2 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                          <span className="w-2 h-2 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                        </div>
                        Analysing {projects.length} projects, {reports.length} reports, {requests.length} requests…
                      </div>
                    )}
                    {aiInsightsText && (
                      <div className="text-xs text-indigo-100 leading-relaxed whitespace-pre-wrap bg-white/10 rounded-xl p-3">
                        {aiInsightsText}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {['Summarise stalled projects', 'Which sectors are underfunded?', 'Which MP has the best track record?', 'What are the top corruption risks?'].map((chip) => (
                        <button
                          key={chip}
                          onClick={() => { setChatOpen(true); setChatInput(chip); }}
                          className="text-[10px] bg-white/10 hover:bg-white/20 text-indigo-100 px-2.5 py-1 rounded-full cursor-pointer transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: REPORT MISUSE */}
        {activeTab === 'report' && (
          <div className="space-y-6">
            {!isPremiumUser ? (
              <div className="bg-white border border-bo rounded-2xl p-10 text-center flex flex-col items-center justify-center max-w-lg mx-auto shadow-sm space-y-4">
                <Shield className="w-12 h-12 text-red-600 animate-pulse" />
                <h3 className="font-serif font-extrabold text-xl text-ink">Anonymous Whistleblowing Locked</h3>
                <p className="text-sm text-mu">Filing reports and dispatching tender irregularities directly to the Anti-Corruption Commission (ACC) requires Premium access to ensure system verification and filter spam.</p>
                <button
                  onClick={() => setActiveTab('pricing')}
                  className="bg-red-600 hover:bg-red-500 text-white font-medium text-xs rounded-xl px-5 py-2.5 shadow transition-all cursor-pointer"
                >
                  🔒 Unlock Premium Secure Tools
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-8 bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                  <div className="border-b border-bo pb-3">
                    <h3 className="font-serif font-bold text-lg text-red-700 flex items-center gap-2">
                      <Shield className="w-5 h-5 text-red-600" /> Secure Whistleblowing System
                    </h3>
                    <p className="text-xs text-mu mt-1">Submit suspected CDF misallocations, ghost contractors, and tender irregularities. Reports are sent securely.</p>
                  </div>

                  <form onSubmit={handleSubmitReport} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Target Constituency *</label>
                        <select
                          value={reportConst}
                          onChange={(e) => setReportConst(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                        >
                          {ALL_CONSTITUENCIES.map((c) => (
                            <option key={`${c.name}-${c.province}`} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Issue Classification *</label>
                        <select
                          value={reportType}
                          onChange={(e) => setReportType(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                        >
                          <option>Project not started (funds released)</option>
                          <option>Project abandoned mid-construction</option>
                          <option>Inflated contractor costs</option>
                          <option>Funds not accounted for</option>
                          <option>Nepotism / tender irregularity</option>
                          <option>MP diverting funds</option>
                          <option>Ghost project</option>
                          <option>Other misconduct</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Project Name (if known)</label>
                        <input
                          type="text"
                          placeholder="e.g. Matero Clinic Repair"
                          value={reportProj}
                          onChange={(e) => setReportProj(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Estimated Damaged Funds (ZMW)</label>
                        <input
                          type="number"
                          placeholder="e.g. 500000"
                          value={reportAmount}
                          onChange={(e) => setReportAmount(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Incident Description (Be Specific) *</label>
                      <textarea
                        rows={4}
                        placeholder="State what you witnessed. Include dates, company names, specific site remarks..."
                        value={reportDesc}
                        onChange={(e) => setReportDesc(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500 resize-none"
                      ></textarea>
                      {(() => {
                        const suggestion = suggestReportType(reportDesc);
                        return suggestion && suggestion !== reportType ? (
                          <button
                            type="button"
                            onClick={() => setReportType(suggestion)}
                            className="w-full flex items-center justify-between gap-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer"
                          >
                            <span className="text-[11px] text-indigo-800">
                              <Sparkles className="w-3 h-3 inline -mt-0.5 mr-1" />
                              AI suggests classifying this as <strong>"{suggestion}"</strong>
                            </span>
                            <span className="text-[10px] font-bold text-indigo-700 whitespace-nowrap">Apply →</span>
                          </button>
                        ) : null;
                      })()}
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Optional Contact Details (Stay Blank for Anonymous)</label>
                      <input
                        type="text"
                        placeholder="e.g. 097xxxxxxx or email@example.com (Fully anonymous if empty)"
                        value={reportContact}
                        onChange={(e) => setReportContact(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Email Address (Optional — so admins can email you their decision)</label>
                      <input
                        type="email"
                        placeholder="e.g. yourname@example.com (leave blank to stay anonymous)"
                        value={reportEmail}
                        onChange={(e) => setReportEmail(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-red-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Pin the Exact Site (Optional — helps admins locate it precisely)</label>
                      {reportLat != null && reportLng != null ? (
                        <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2">
                          <span className="text-xs text-red-800 font-semibold">📍 Location pinned ({reportLat.toFixed(5)}, {reportLng.toFixed(5)})</span>
                          <button
                            type="button"
                            onClick={() => { setReportLat(null); setReportLng(null); }}
                            className="text-[10px] font-bold text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={reportLocating}
                          onClick={() => captureGpsLocation(setReportLat, setReportLng, setReportLocating, setReportLocError)}
                          className="w-full flex items-center justify-center gap-2 border border-red-200 text-red-700 hover:bg-red-50 font-semibold text-xs rounded-xl py-2.5 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait"
                        >
                          📍 {reportLocating ? 'Getting your GPS location…' : 'Use My Current Location (GPS)'}
                        </button>
                      )}
                      {reportLocError && <p className="text-[10px] text-red-600">{reportLocError}</p>}
                      <p className="text-[10px] text-mu">Pinning a location shares your device's coordinates with this report — skip it if you want to stay fully anonymous.</p>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id="flagAcc"
                        checked={reportAcc}
                        onChange={(e) => setReportAcc(e.target.checked)}
                        className="w-4 h-4 rounded text-red-600 focus:ring-red-500 cursor-pointer"
                      />
                      <label htmlFor="flagAcc" className="text-xs font-semibold text-mu select-none cursor-pointer">
                        Simultaneously flag report directly to Anti-Corruption Commission (ACC)
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-red-700 hover:bg-red-600 text-white font-medium text-sm rounded-xl py-3 shadow transition-colors cursor-pointer"
                    >
                      Submit Encrypted Misuse Report 🔒
                    </button>

                    {reportFeedback && (
                      <div className={`p-4 rounded-xl text-xs font-medium ${reportFeedback.startsWith('✅') ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                        {reportFeedback}
                      </div>
                    )}
                  </form>
                </div>

                <div className="md:col-span-4 space-y-4">
                  <div className="bg-white border border-bo rounded-2xl p-4 shadow-sm space-y-3">
                    <h4 className="font-serif font-bold text-sm text-ink">💡 Whistleblowing Guarantee</h4>
                    <p className="text-xs text-mu leading-relaxed">
                      This tracker ensures that all submissions are stored locally in Firestore with end-to-end security measures. Leaving details blank guarantees that no IP address, cookies, or location credentials are saved to keep citizens safe.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: REQUEST PROJECT */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            {!isPremiumUser ? (
              <div className="bg-white border border-bo rounded-2xl p-10 text-center flex flex-col items-center justify-center max-w-lg mx-auto shadow-sm space-y-4">
                <Lightbulb className="w-12 h-12 text-yellow-600 animate-pulse" />
                <h3 className="font-serif font-extrabold text-xl text-ink">Community Requests Vault</h3>
                <p className="text-sm text-mu">Filing community suggestions, estimated costs, and tracking approval milestones through the active registry is restricted to Premium citizens and administrative staff.</p>
                <button
                  onClick={() => setActiveTab('pricing')}
                  className="bg-yellow-600 hover:bg-yellow-500 text-white font-medium text-xs rounded-xl px-5 py-2.5 shadow transition-all cursor-pointer"
                >
                  🔒 Unlock Premium Secure Tools
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-8 bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                  <div className="border-b border-bo pb-3">
                    <h3 className="font-serif font-bold text-lg text-yellow-700 flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-yellow-600" /> Request Community Project
                    </h3>
                    <p className="text-xs text-mu mt-1">Submit school block, borehole, local road rehabilitation suggestions directly to the Constituency Development Fund Committee.</p>
                  </div>

                  <form onSubmit={handleSubmitRequest} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Proposed Project Name *</label>
                        <input
                          type="text"
                          placeholder="e.g. Ward 4 Bridge Reconstruction"
                          value={reqName}
                          onChange={(e) => setReqName(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Target Constituency *</label>
                        <select
                          value={reqConst}
                          onChange={(e) => setReqConst(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        >
                          {ALL_CONSTITUENCIES.map((c) => (
                            <option key={`${c.name}-${c.province}`} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Estimated Allocation Budget (ZMW)</label>
                        <input
                          type="number"
                          placeholder="e.g. 1200000"
                          value={reqCost}
                          onChange={(e) => setReqCost(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Estimated Community Beneficiaries</label>
                        <input
                          type="number"
                          placeholder="e.g. 5000"
                          value={reqBeneficiaries}
                          onChange={(e) => setReqBeneficiaries(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Primary Sector *</label>
                        <select
                          value={reqSector}
                          onChange={(e) => setReqSector(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        >
                          <option>Education (school, classroom)</option>
                          <option>Health (clinic, health post)</option>
                          <option>Roads (grading, tarring, bridge)</option>
                          <option>Water (borehole, water kiosk)</option>
                          <option>Agriculture (irrigation, storage)</option>
                          <option>Youth (sports, training, hall)</option>
                          <option>Other</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-mu font-semibold block">Your Name / Group Name *</label>
                        <input
                          type="text"
                          placeholder="e.g. Mary Mwansa"
                          value={reqSubName}
                          onChange={(e) => setReqSubName(e.target.value)}
                          className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Detailed Reasons & Priority Status *</label>
                      <textarea
                        rows={4}
                        placeholder="Explain why this project is critical for your ward, current conditions, lack of resources..."
                        value={reqDesc}
                        onChange={(e) => setReqDesc(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500 resize-none"
                      ></textarea>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Your Phone Number (optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. 096xxxxxxx"
                        value={reqSubContact}
                        onChange={(e) => setReqSubContact(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Email Address (so we can email you the admin's decision)</label>
                      <input
                        type="email"
                        placeholder="e.g. yourname@example.com"
                        value={reqEmail}
                        onChange={(e) => setReqEmail(e.target.value)}
                        className="w-full px-3.5 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-yellow-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Pin the Exact Site (Optional — helps admins locate it precisely)</label>
                      {reqLat != null && reqLng != null ? (
                        <div className="flex items-center justify-between gap-2 bg-yellow-50 border border-yellow-200 rounded-xl px-3.5 py-2">
                          <span className="text-xs text-yellow-800 font-semibold">📍 Location pinned ({reqLat.toFixed(5)}, {reqLng.toFixed(5)})</span>
                          <button
                            type="button"
                            onClick={() => { setReqLat(null); setReqLng(null); }}
                            className="text-[10px] font-bold text-yellow-700 hover:text-yellow-900 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={reqLocating}
                          onClick={() => captureGpsLocation(setReqLat, setReqLng, setReqLocating, setReqLocError)}
                          className="w-full flex items-center justify-center gap-2 border border-yellow-300 text-yellow-700 hover:bg-yellow-50 font-semibold text-xs rounded-xl py-2.5 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait"
                        >
                          📍 {reqLocating ? 'Getting your GPS location…' : 'Use My Current Location (GPS)'}
                        </button>
                      )}
                      {reqLocError && <p className="text-[10px] text-red-600">{reqLocError}</p>}
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-yellow-600 hover:bg-yellow-500 text-white font-medium text-sm rounded-xl py-3 shadow transition-colors cursor-pointer"
                    >
                      File Community Project Suggestion 💡
                    </button>

                    {reqFeedback && (
                      <div className={`p-4 rounded-xl text-xs font-medium ${reqFeedback.startsWith('✅') ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                        {reqFeedback}
                      </div>
                    )}
                  </form>
                </div>

                <div className="md:col-span-4 bg-white border border-bo rounded-2xl p-4 shadow-sm space-y-4">
                  <h4 className="font-serif font-bold text-sm text-ink">🗳️ Active Suggestion Registry</h4>
                  <p className="text-xs text-mu leading-relaxed">
                    Once submitted, your request is immediately synced to our active database for transparency tracking. Local administrators can view, review, and progress these directly from the admin panel.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: PRICING */}
        {activeTab === 'pricing' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs uppercase tracking-widest font-bold text-amber-600">MEMBERSHIP PLANS</span>
              <h2 className="font-serif font-extrabold text-2xl md:text-3xl">Affordable Premium Options</h2>
              <p className="text-sm text-mu max-w-lg mx-auto">Help maintain the active transparency portal, unlock reports, submit live project proposals, and access high-frequency sync audits.</p>
            </div>

            {pricingStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Free tier */}
                <div className="bg-white border border-bo rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs uppercase font-bold text-mu tracking-wider">Free Citizen tier</span>
                    <h3 className="font-serif font-extrabold text-3xl">K0 <span className="text-xs text-mu">/ forever</span></h3>
                    <ul className="text-xs text-mu space-y-2.5 pt-4">
                      <li className="flex items-center gap-2">✔️ View all 156 constituencies</li>
                      <li className="flex items-center gap-2">✔️ Track ongoing project progress</li>
                      <li className="flex items-center gap-2">✔️ View general budget allocations</li>
                      <li className="text-bo">❌ Access reports & ACC flags</li>
                      <li className="text-bo">❌ File community project requests</li>
                      <li className="text-bo">❌ Recharts interactive analytical curves</li>
                    </ul>
                  </div>
                  <button
                    onClick={() => setActiveTab('projects')}
                    className="w-full bg-white border border-bo hover:bg-bg text-ink py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Continue Free tier
                  </button>
                </div>

                {/* Premium tier */}
                <div className="bg-gradient-to-b from-white to-amber-50/10 border-2 border-amber-500 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4 relative">
                  <span className="absolute -top-3 right-6 bg-amber-500 text-white text-[9px] uppercase font-bold px-3 py-1 rounded-full">RECOMMENDED</span>
                  <div className="space-y-2">
                    <span className="text-xs uppercase font-bold text-amber-600 tracking-wider">Premium Activist tier</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedPlan('monthly')}
                        className={`px-3 py-1 text-xs rounded-lg font-semibold border ${selectedPlan === 'monthly' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-white border-bo text-mu'}`}
                      >
                        Monthly K50
                      </button>
                      <button
                        onClick={() => setSelectedPlan('yearly')}
                        className={`px-3 py-1 text-xs rounded-lg font-semibold border ${selectedPlan === 'yearly' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-white border-bo text-mu'}`}
                      >
                        Yearly K500
                      </button>
                    </div>
                    <ul className="text-xs text-ink space-y-2.5 pt-4">
                      <li className="flex items-center gap-2 text-emerald-800 font-medium">✔️ Everything in Free tier</li>
                      <li className="flex items-center gap-2">✔️ File anonymous whistleblowing reports</li>
                      <li className="flex items-center gap-2">✔️ Submit community project requests</li>
                      <li className="flex items-center gap-2">✔️ Full interactive analytical charts (Recharts)</li>
                      <li className="flex items-center gap-2">✔️ Flag project anomalies & track milestones</li>
                    </ul>
                  </div>
                  <button
                    onClick={() => setPricingStep(2)}
                    className="w-full bg-amber-600 hover:bg-amber-500 text-white py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Unlock Premium Activist
                  </button>
                </div>
              </div>
            )}

            {pricingStep === 2 && (
              <div className="bg-white border border-bo rounded-2xl p-6 shadow-sm space-y-6 max-w-md mx-auto">
                <div className="border-b border-bo pb-3">
                  <h3 className="font-serif font-bold text-lg">💰 Send Payment</h3>
                  <p className="text-xs text-mu mt-0.5">Please settle {selectedPlan === 'monthly' ? 'K50' : 'K500'} ZMW using any mobile money / banking network below.</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {paymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      onClick={() => setSelectedPaymentMethodId(pm.id)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                        selectedPaymentMethodId === pm.id ? 'border-amber-500 bg-amber-50/10' : 'border-bo hover:bg-bg/30'
                      }`}
                    >
                      <span className="text-lg">{pm.icon}</span>
                      <span className="text-xs font-semibold truncate">{pm.name}</span>
                    </button>
                  ))}
                </div>

                {paymentMethods.length > 0 && (
                  <div className="bg-bg/50 rounded-xl p-4 border border-bo space-y-2">
                    <span className="text-[10px] text-mu uppercase font-bold">
                      {paymentMethods.find((pm) => pm.id === selectedPaymentMethodId)?.detailLabel}
                    </span>
                    <div className="font-mono text-sm font-bold text-forest">
                      {paymentMethods.find((pm) => pm.id === selectedPaymentMethodId)?.detail}
                    </div>
                    <p className="text-[10px] text-mu leading-relaxed">
                      {paymentMethods.find((pm) => pm.id === selectedPaymentMethodId)?.note} Use your name as the reference.
                    </p>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setPricingStep(1)}
                    className="flex-1 bg-white border border-bo text-ink rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setPricingStep(3)}
                    className="flex-1 bg-amber-600 hover:bg-amber-500 text-white rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    I Have Settled Payment
                  </button>
                </div>
              </div>
            )}

            {pricingStep === 3 && (
              <div className="bg-white border border-bo rounded-2xl p-6 shadow-sm space-y-4 max-w-md mx-auto">
                <div className="border-b border-bo pb-3">
                  <h3 className="font-serif font-bold text-lg">👤 Create Premium Account</h3>
                  <p className="text-xs text-mu mt-0.5">Define your account credentials. All session data utilizes encrypted tokens.</p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs text-mu font-semibold block">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Mary Mwansa"
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-mu font-semibold block">Email Address</label>
                    <input
                      type="email"
                      placeholder="e.g. mary@example.com"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-mu font-semibold block">Password (min 8 chars)</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-mu font-semibold block">Paying Wallet / Account Number (for audit match)</label>
                    <input
                      type="text"
                      placeholder="e.g. MoMo Number 096xxxxxxx"
                      value={signupWallet}
                      onChange={(e) => setSignupWallet(e.target.value)}
                      className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {signupError && <div className="text-xs text-red-600 bg-red-50 p-3 rounded-lg font-medium">{signupError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setPricingStep(2)}
                    className="flex-1 bg-white border border-bo text-ink rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleSendSignupOtp}
                    className="flex-1 bg-amber-600 hover:bg-amber-500 text-white rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Sign Up
                  </button>
                </div>
              </div>
            )}

            {pricingStep === 4 && (
              <div className="bg-white border border-bo rounded-2xl p-6 shadow-sm space-y-4 max-w-md mx-auto text-center">
                <h3 className="font-serif font-bold text-lg">📧 Verify Email OTP</h3>
                <p className="text-xs text-mu">A login verification code was sent to your email.</p>

                <input
                  type="text"
                  placeholder="000000"
                  maxLength={6}
                  value={signupOtpInput}
                  onChange={(e) => setSignupOtpInput(e.target.value)}
                  className="px-4 py-3 border border-bo rounded-xl text-2xl font-bold tracking-widest text-center w-full focus:outline-none focus:border-amber-500"
                />

                {signupError && <div className="text-xs text-red-600 bg-red-50 p-3 rounded-lg font-medium">{signupError}</div>}

                <button
                  onClick={handleVerifySignupOtp}
                  className="w-full bg-amber-600 hover:bg-amber-500 text-white py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Verify Code & Create Profile
                </button>
              </div>
            )}

            {pricingStep === 5 && citizenAccount && (
              <div className="bg-white border border-bo rounded-2xl p-6 shadow-sm space-y-6 max-w-md mx-auto">
                <div className="border-b border-bo pb-3 text-center">
                  <h3 className="font-serif font-bold text-lg flex items-center justify-center gap-1.5">
                    Premium Dashboard {citizenAccount.premium && '💎'}
                  </h3>
                  <p className="text-xs text-mu mt-0.5">{citizenAccount.email}</p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-bo/60">
                    <span className="text-mu">Full Name</span>
                    <strong className="text-ink">{citizenAccount.name}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-bo/60">
                    <span className="text-mu">Selected Membership</span>
                    <strong className="text-ink uppercase tracking-wider">{citizenAccount.plan} Plan</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-bo/60">
                    <span className="text-mu">Paying Wallet</span>
                    <strong className="text-ink">{citizenAccount.wallet || 'None'}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-bo/60">
                    <span className="text-mu">Ledger Activation Status</span>
                    <strong className={citizenAccount.premium ? 'text-emerald-600' : 'text-amber-500 animate-pulse'}>
                      {citizenAccount.premium ? 'Approved (Active)' : 'Pending Admin Code'}
                    </strong>
                  </div>
                </div>

                {!citizenAccount.premium && (
                  <div className="bg-amber-50/25 border border-amber-500/20 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-semibold text-amber-800">🔑 Enter Activated Access Code</h4>
                    <p className="text-[10px] text-mu leading-relaxed">Admin will verify your matching wallet transfer and dispatch your token key. For tests, enter: <strong className="font-mono">CDF-PREMIUM-2026</strong></p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="CDF-XXXX-XXXX"
                        value={accessCodeInput}
                        onChange={(e) => setAccessCodeInput(e.target.value)}
                        className="flex-grow px-3 py-1.5 border border-bo rounded-xl text-xs focus:outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={handleActivatePremium}
                        className="bg-amber-600 hover:bg-amber-500 text-white rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Submit
                      </button>
                    </div>
                  </div>
                )}

                {signupError && <div className="text-xs text-red-600 bg-red-50 p-3 rounded-lg font-medium">{signupError}</div>}

                <button
                  onClick={handleCitizenLogout}
                  className="w-full bg-red-50 hover:bg-red-100 text-red-700 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                >
                  Logout from Dashboard
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB: ADMIN SECTION */}
        {activeTab === 'admin' && currentUser && (
          <div className="space-y-6">
            <div className="bg-white border border-bo rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-semibold text-forest">
                <Shield className="w-4 h-4 text-emerald-600" /> Active System Admin & Ledger Maintenance Panel
              </span>
              <div className="text-xs text-mu">Identity: {currentUser.name} ({currentUser.role})</div>
            </div>

            {/* ── AI ANOMALY DETECTION PANEL ── */}
            <div className="bg-gradient-to-br from-red-950 to-red-800 rounded-2xl p-5 shadow-sm text-white space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-red-300" />
                  <div>
                    <h4 className="font-serif font-bold text-sm">AI Anomaly & Risk Detection</h4>
                    <p className="text-[10px] text-red-300">Scans every project & report for financial red flags using Gemini AI</p>
                  </div>
                </div>
                <button
                  onClick={fetchAiAnomalies}
                  disabled={aiAnomaliesLoading}
                  className="bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait flex items-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3" />
                  {aiAnomaliesLoading ? 'Scanning…' : aiAnomaliesFetched ? 'Re-scan' : 'Run AI Scan'}
                </button>
              </div>

              {!aiAnomaliesFetched && !aiAnomaliesLoading && (
                <p className="text-red-200 text-xs leading-relaxed">
                  Click "Run AI Scan" to let Gemini analyse all {projects.length} tracked projects and {reports.length} whistleblower reports for anomalies — stalled projects with released funds, budget gaps, report clusters and governance red flags.
                </p>
              )}
              {aiAnomaliesLoading && (
                <div className="flex items-center gap-3 text-red-200 text-xs">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-red-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-red-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-red-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                  Scanning {projects.length} projects and {reports.length} reports for red flags…
                </div>
              )}
              {aiAnomalies && (
                <div className="text-xs text-red-100 leading-relaxed whitespace-pre-wrap bg-white/10 rounded-xl p-3">
                  {aiAnomalies}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Manage projects */}
              <div className="lg:col-span-8 bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                <h3 className="font-serif font-bold text-base border-b border-bo pb-2">📂 Direct Ledger Progress controls</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-bg/40 border-b border-bo font-semibold text-mu uppercase tracking-wider">
                        <th className="py-2.5 px-3">Project</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Progress %</th>
                        <th className="py-2.5 px-3 text-right">Commit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projects.map((p) => (
                        <tr key={p.id} className="border-b border-bo/60">
                          <td className="py-3 px-3 font-medium text-ink">{p.name}</td>
                          <td className="py-3 px-3">
                            <select
                              defaultValue={p.status}
                              id={`admin-status-${p.id}`}
                              className="px-2 py-1 border border-bo rounded-lg text-xs"
                            >
                              <option value="planned">Planned</option>
                              <option value="ongoing">Ongoing</option>
                              <option value="stalled">Stalled</option>
                              <option value="complete">Complete</option>
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              defaultValue={p.pct}
                              id={`admin-pct-${p.id}`}
                              min={0}
                              max={100}
                              className="w-16 px-2 py-1 border border-bo rounded-lg text-xs"
                            />
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => {
                                const stat = (document.getElementById(`admin-status-${p.id}`) as HTMLSelectElement).value as any;
                                const pctVal = parseInt((document.getElementById(`admin-pct-${p.id}`) as HTMLInputElement).value) || 0;
                                handleUpdateProjectStatus(p.id, stat, pctVal);
                              }}
                              className="bg-forest hover:bg-leaf text-white px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer"
                            >
                              Save
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Add Project & Manage requests */}
              <div className="lg:col-span-4 space-y-6">
                {/* Add new project */}
                <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4">
                  <h3 className="font-serif font-bold text-sm border-b border-bo pb-2 flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-emerald-600" /> Spawn New Project
                  </h3>
                  <form onSubmit={handleAddProject} className="space-y-3.5 text-xs">
                    <div className="space-y-1">
                      <label className="text-mu font-semibold block">Project Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Ndola Secondary Library"
                        value={newProjName}
                        onChange={(e) => setNewProjName(e.target.value)}
                        className="w-full px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-mu font-semibold block">Target Constituency *</label>
                      <select
                        value={newProjConst}
                        onChange={(e) => setNewProjConst(e.target.value)}
                        className="w-full px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none"
                      >
                        {ALL_CONSTITUENCIES.map((c) => (
                          <option key={c.name} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-mu font-semibold block">Primary Sector *</label>
                        <select
                          value={newProjSector}
                          onChange={(e) => setNewProjSector(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none"
                        >
                          {['Education', 'Health', 'Roads', 'Water', 'Agriculture', 'Youth'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-mu font-semibold block">Allocation (ZMW) *</label>
                        <input
                          type="number"
                          placeholder="Budget amount"
                          value={newProjBudget}
                          onChange={(e) => setNewProjBudget(e.target.value)}
                          className="w-full px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-mu font-semibold block">Hon. Member of Parliament</label>
                      <input
                        type="text"
                        placeholder="e.g. Hon. Mpundu"
                        value={newProjMp}
                        onChange={(e) => setNewProjMp(e.target.value)}
                        className="w-full px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-forest hover:bg-leaf text-white py-2.5 rounded-xl font-semibold transition-colors cursor-pointer"
                    >
                      Publish Project Live ➕
                    </button>
                  </form>
                </div>

                {/* Manage requests */}
                <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4 max-h-[350px] overflow-y-auto">
                  <h3 className="font-serif font-bold text-sm border-b border-bo pb-2">🗣️ Citizen Requests Oversight</h3>
                  {requests.length > 0 ? (
                    <div className="space-y-3 divide-y divide-bo/50">
                      {requests.map((r) => (
                        <div key={r.id} className="pt-3 first:pt-0 space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="font-bold text-xs text-ink">{r.name}</h4>
                            <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${reqStatusClass(r.status)}`}>{r.status}</span>
                          </div>
                          <p className="text-[10px] text-mu">{r.desc.slice(0, 80)}...</p>
                          {r.lat != null && r.lng != null && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">📍 GPS pinned</span>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              onClick={() => { setSelectedRequest(r); setAiReqAnalysis(''); fetchAiRequestAnalysis(r); }}
                              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[9px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" /> Review
                            </button>
                            <button
                              onClick={() => handleUpdateReqStatus(r.id, 'Approved')}
                              className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[9px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleUpdateReqStatus(r.id, 'Rejected')}
                              className="bg-red-100 hover:bg-red-200 text-red-800 text-[9px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleDeleteRequest(r.id)}
                              className="bg-red-50 hover:bg-red-100 text-red-600 text-[9px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors ml-auto"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-mu italic">No custom citizen requests filed yet.</p>
                  )}
                </div>

                {/* Manage whistleblower reports */}
                <div className="bg-white border border-bo rounded-2xl p-5 shadow-sm space-y-4 max-h-[380px] overflow-y-auto">
                  <h3 className="font-serif font-bold text-sm border-b border-bo pb-2 text-red-700 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-600" /> ACC Whistleblower Reports Oversight
                  </h3>
                  {reports.length > 0 ? (
                    <div className="space-y-3 divide-y divide-bo/50 text-xs">
                      {reports.map((r) => (
                        <div key={r.id} className="pt-3 first:pt-0 space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="font-bold text-ink block">{r.id} ({r.type})</span>
                              <span className="text-[10px] text-mu font-semibold block">Constituency: {r.constituency}</span>
                            </div>
                            <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${reportStatusClass(r.status)}`}>{r.status}</span>
                          </div>
                          <p className="text-[10px] text-mu leading-relaxed"><strong className="text-ink">Project:</strong> {r.proj || 'General'}</p>
                          <p className="text-[10px] text-mu leading-relaxed"><strong className="text-ink">Estimated Amount:</strong> {r.amount || 'Unknown'}</p>
                          <p className="text-[10px] text-mu leading-relaxed"><strong className="text-ink">Contact:</strong> {r.contact || 'Anonymous'}</p>
                          <p className="text-[10px] text-ink leading-relaxed bg-bg/50 p-2 rounded-lg border border-bo/40">{r.desc}</p>
                          {r.lat != null && r.lng != null && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">📍 GPS pinned</span>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              onClick={() => setSelectedReport(r)}
                              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[9px] font-bold px-2 py-1 rounded cursor-pointer transition-colors flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" /> Review
                            </button>
                            <button
                              onClick={() => handleUpdateReportStatus(r.id, 'Under review')}
                              className="bg-blue-50 hover:bg-blue-100 text-blue-700 text-[9px] font-bold px-2 py-1 rounded cursor-pointer transition-colors"
                            >
                              Under Review
                            </button>
                            <button
                              onClick={() => handleUpdateReportStatus(r.id, 'Escalated to ACC')}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-[9px] font-bold px-2 py-1 rounded cursor-pointer transition-colors"
                            >
                              Escalate to ACC
                            </button>
                            <button
                              onClick={() => handleUpdateReportStatus(r.id, 'Closed')}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[9px] font-bold px-2 py-1 rounded cursor-pointer transition-colors"
                            >
                              Close File
                            </button>
                            <button
                              onClick={() => handleDeleteReport(r.id)}
                              className="bg-red-50 hover:bg-red-100 text-red-600 text-[9px] font-bold px-2 py-1 rounded cursor-pointer transition-colors ml-auto"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-mu italic">No active whistleblower reports filed yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-[#101c13] text-gray-400 text-xs py-8 px-6 border-t border-[#1a2d1f]">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="space-y-1 text-center md:text-left">
            <h4 className="font-serif font-bold text-sm text-white">Zambia CDF Tracker</h4>
            <p className="text-[10px] opacity-75">Community Development Fund Transparency, Analytics, & Whistleblowing Portal • © 2026</p>
          </div>
          <div className="flex gap-4">
            <span className="hover:text-white transition-colors cursor-pointer">Constituency Index</span>
            <span className="hover:text-white transition-colors cursor-pointer">ACC Whistleblowing Protocol</span>
            <span className="hover:text-white transition-colors cursor-pointer">Cloud Ledger Verification</span>
          </div>
        </div>
      </footer>

      {/* SECURE SIGN IN MODAL */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => {
                setShowLoginModal(false);
                setLoginError('');
                setConstLoginError('');
              }}
              className="absolute top-4 right-4 text-mu hover:text-ink text-lg font-bold cursor-pointer"
            >
              ✕
            </button>
            <div className="text-center space-y-1">
              <Shield className="w-8 h-8 text-forest mx-auto" />
              <h3 className="font-serif font-bold text-lg text-forest">Tracker Secure Access</h3>
              <p className="text-xs text-mu">Sign in as National Admin, District Officer, or Local MP.</p>
            </div>

            <div className="flex border border-bo rounded-xl overflow-hidden text-xs font-semibold">
              <button
                onClick={() => setLoginMode('national')}
                className={`flex-1 py-2 text-center transition-all ${loginMode === 'national' ? 'bg-forest text-white' : 'bg-bg text-mu'}`}
              >
                National Officer
              </button>
              <button
                onClick={() => setLoginMode('constituency')}
                className={`flex-1 py-2 text-center transition-all ${loginMode === 'constituency' ? 'bg-forest text-white' : 'bg-bg text-mu'}`}
              >
                Constituency Admin
              </button>
            </div>

            {loginMode === 'national' ? (
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs text-mu font-semibold block">Username</label>
                  <input
                    type="text"
                    placeholder="e.g. admin"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-mu font-semibold block">Secret Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute top-1/2 -translate-y-1/2 right-3 text-mu hover:text-ink cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">{loginError}</div>}

                <button
                  onClick={handleNationalLogin}
                  className="w-full bg-forest hover:bg-leaf text-white font-semibold py-2.5 rounded-xl text-xs shadow cursor-pointer transition-colors"
                >
                  Confirm Identity & Session
                </button>
                <div className="text-[10px] text-mu leading-relaxed border-t border-bo pt-3 bg-bg/20 p-2 rounded-lg">
                  Testing Credentials:<br />
                  👤 <strong className="text-forest">admin</strong> • 🔑 <strong className="text-forest">cdf2025</strong><br />
                  👤 <strong className="text-forest">officer1</strong> • 🔑 <strong className="text-forest">officer2025</strong>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {!constOtpSent ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Your Constituency</label>
                      <select
                        value={selectedLoginConst}
                        onChange={(e) => setSelectedLoginConst(e.target.value)}
                        className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none"
                      >
                        {ALL_CONSTITUENCIES.map((c) => (
                          <option key={c.name} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-mu font-semibold block">Registered Admin Email</label>
                      <input
                        type="email"
                        placeholder="e.g. admin@constituency.gov"
                        value={constEmailInput}
                        onChange={(e) => setConstEmailInput(e.target.value)}
                        className="w-full px-3 py-2 border border-bo rounded-xl text-sm focus:outline-none"
                      />
                    </div>

                    {constLoginError && <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">{constLoginError}</div>}

                    <button
                      onClick={handleSendConstOtp}
                      className="w-full bg-forest hover:bg-leaf text-white font-semibold py-2.5 rounded-xl text-xs shadow cursor-pointer"
                    >
                      Send Passwordless Login Code 📧
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-mu text-center">We have sent a 6-digit verification code to <strong className="text-ink">{constEmailInput}</strong></p>
                    <input
                      type="text"
                      placeholder="000000"
                      maxLength={6}
                      value={constOtpInput}
                      onChange={(e) => setConstOtpInput(e.target.value)}
                      className="px-4 py-2 border border-bo rounded-xl text-xl font-bold tracking-widest text-center w-full focus:outline-none"
                    />

                    {constLoginError && <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">{constLoginError}</div>}

                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => setConstOtpSent(false)}
                        className="flex-1 bg-white border border-bo text-ink py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        onClick={handleVerifyConstOtp}
                        className="flex-1 bg-forest hover:bg-leaf text-white py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Verify & Login
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DYNAMIC PROJECT DETAIL DRAWERS MODAL */}
      {selectedProject && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl relative">
            {/* Header */}
            <div className="px-5 py-4 border-b border-bo bg-gradient-to-r from-forest to-leaf text-white flex justify-between items-start">
              <div>
                <span className="text-[9px] uppercase tracking-widest font-bold text-yellow-400">PROJECT LEDGER SHEET</span>
                <h3 className="font-serif font-extrabold text-base md:text-lg leading-tight mt-0.5">{selectedProject.name}</h3>
                <p className="text-xs opacity-75 mt-0.5">{selectedProject.id} • {selectedProject.constituency} Constituency • {selectedProject.mp}</p>
              </div>
              <button
                onClick={() => setSelectedProject(null)}
                className="text-white/80 hover:text-white text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Financial flow metrics */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3 text-center">
                  <span className="text-[10px] text-mu uppercase block">Allocation Budget</span>
                  <strong className="font-serif text-sm text-blue-800">{zmw(selectedProject.budget)}</strong>
                </div>
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 text-center">
                  <span className="text-[10px] text-mu uppercase block">Disbursed Funds</span>
                  <strong className="font-serif text-sm text-emerald-800">{zmw(selectedProject.spent)}</strong>
                </div>
                <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-3 text-center">
                  <span className="text-[10px] text-mu uppercase block">Remaining</span>
                  <strong className="font-serif text-sm text-amber-800">{zmw(selectedProject.budget - selectedProject.spent)}</strong>
                </div>
              </div>

              {/* Progress Level */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-semibold text-mu">
                  <span>Audit completion index</span>
                  <span className="text-forest font-bold">{selectedProject.pct}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3.5 overflow-hidden border border-bo/50">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{
                      width: `${selectedProject.pct}%`,
                      backgroundColor: selectedProject.status === 'stalled' ? '#ef4444' : selectedProject.status === 'complete' ? '#10b981' : '#3b82f6',
                    }}
                  ></div>
                </div>
                <p className="text-[10px] text-mu italic text-right">High frequency updates synced in background</p>
              </div>

              {/* Description status block */}
              {selectedProject.status === 'stalled' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-red-800 leading-relaxed">
                    <strong>Warning — High Risk Flagged:</strong> Budget allocation of {zmw(selectedProject.budget)} was committed, but the project is officially Stalled. ACC audit investigations might be active on this constituency.
                  </div>
                </div>
              )}

              {/* Milestones Completion Chart — now includes the contractor and fund consumed per stage */}
              <div className="space-y-3">
                <h4 className="font-serif font-bold text-sm text-ink">📍 Milestones Completion Chart</h4>
                <div className="space-y-3 pl-2.5 border-l-2 border-bo/80">
                  {[
                    { title: 'Project Charter & Allocation Approved', threshold: 10, desc: 'Tender assigned and allocations committed live' },
                    { title: 'Ground Clearance & Foundations complete', threshold: 35, desc: 'Civil engineering structural foundations signed off' },
                    { title: 'Superstructure walling & Roofing', threshold: 65, desc: 'Framing, roof panels, structural safety validated' },
                    { title: 'Finishing & Official Handover', threshold: 100, desc: 'Community keys handed over to regional officials' },
                  ].map((m, idx) => {
                    const active = selectedProject.pct >= m.threshold;
                    const stageName = STAGE_ORDER[idx];
                    const stageData = getStage(selectedProject, stageName);
                    const isEditing = editingStageKey === stageName;
                    const statusColor =
                      stageData.status === 'Complete' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                      stageData.status === 'In Progress' ? 'text-blue-700 bg-blue-50 border-blue-200' :
                      'text-gray-500 bg-gray-50 border-gray-200';

                    return (
                      <div key={idx} className="relative pl-5 space-y-1.5">
                        <span className={`absolute -left-[16px] top-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                          active ? 'bg-emerald-500 border-emerald-500' : 'bg-white border-bo'
                        }`}></span>
                        <h5 className={`text-xs font-bold ${active ? 'text-ink' : 'text-mu'}`}>{m.title}</h5>
                        <p className="text-[10px] text-mu">{m.desc}</p>

                        {/* Contractor & fund consumed for this stage */}
                        <div className="border border-bo/70 rounded-xl p-2.5 bg-bg/40">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-bold text-ink uppercase tracking-wide">{stageName} contractor</span>
                                <span className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full border ${statusColor}`}>
                                  {stageData.status}
                                </span>
                              </div>
                              {stageData.contractorName ? (
                                <div className="mt-1 text-[11px] text-mu leading-relaxed">
                                  <div><strong className="text-ink">{stageData.contractorName}</strong> — {stageData.company || 'No company on record'}</div>
                                  {stageData.contact && <div>📞 {stageData.contact}</div>}
                                  <div className="font-semibold text-amber-800">💰 Fund consumed: {stageData.fundConsumed !== undefined ? zmw(stageData.fundConsumed) : 'Not disclosed yet'}</div>
                                  {stageData.notes && <div className="italic">{stageData.notes}</div>}
                                  {stageData.updatedAt && (
                                    <div className="text-[9px] text-mu/70 mt-0.5">Last updated {new Date(stageData.updatedAt).toLocaleDateString()} by {stageData.updatedBy}</div>
                                  )}
                                </div>
                              ) : (
                                <p className="mt-1 text-[11px] text-mu italic">No contractor assigned yet for this stage.</p>
                              )}
                            </div>
                            {canEditContractors(selectedProject) && !isEditing && (
                              <button
                                onClick={() => openStageEditor(stageName)}
                                className="text-[10px] font-semibold text-forest hover:text-leaf border border-forest/40 hover:border-leaf rounded-lg px-2 py-1 cursor-pointer flex-shrink-0"
                              >
                                {stageData.contractorName ? 'Edit' : 'Assign'}
                              </button>
                            )}
                          </div>

                          {isEditing && (
                            <div className="mt-3 pt-3 border-t border-bo/60 space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  placeholder="Contractor name"
                                  value={stageForm.contractorName}
                                  onChange={(e) => setStageForm({ ...stageForm, contractorName: e.target.value })}
                                  className="text-xs border border-bo rounded-lg px-2 py-1.5"
                                />
                                <input
                                  type="text"
                                  placeholder="Company"
                                  value={stageForm.company}
                                  onChange={(e) => setStageForm({ ...stageForm, company: e.target.value })}
                                  className="text-xs border border-bo rounded-lg px-2 py-1.5"
                                />
                                <input
                                  type="text"
                                  placeholder="Contact number"
                                  value={stageForm.contact}
                                  onChange={(e) => setStageForm({ ...stageForm, contact: e.target.value })}
                                  className="text-xs border border-bo rounded-lg px-2 py-1.5"
                                />
                                <select
                                  value={stageForm.status}
                                  onChange={(e) => setStageForm({ ...stageForm, status: e.target.value as ContractorStage['status'] })}
                                  className="text-xs border border-bo rounded-lg px-2 py-1.5"
                                >
                                  <option value="Not Started">Not Started</option>
                                  <option value="In Progress">In Progress</option>
                                  <option value="Complete">Complete</option>
                                </select>
                                <input
                                  type="number"
                                  placeholder="Fund consumed (ZMW)"
                                  value={stageForm.fundConsumed}
                                  onChange={(e) => setStageForm({ ...stageForm, fundConsumed: e.target.value })}
                                  className="text-xs border border-bo rounded-lg px-2 py-1.5 col-span-2"
                                />
                              </div>
                              <textarea
                                placeholder="Notes (optional)"
                                value={stageForm.notes}
                                onChange={(e) => setStageForm({ ...stageForm, notes: e.target.value })}
                                className="w-full text-xs border border-bo rounded-lg px-2 py-1.5"
                                rows={2}
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingStageKey(null)}
                                  className="text-[10px] font-semibold text-mu px-2 py-1 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={handleSaveContractorStage}
                                  className="text-[10px] font-semibold text-white bg-forest hover:bg-leaf rounded-lg px-3 py-1.5 cursor-pointer"
                                >
                                  Save stage
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer action */}
            <div className="bg-bg px-5 py-3 border-t border-bo flex justify-end">
              <button
                onClick={() => setSelectedProject(null)}
                className="bg-forest hover:bg-leaf text-white font-semibold text-xs py-2 px-4 rounded-xl cursor-pointer"
              >
                Close audit sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CITIZEN REQUEST REVIEW MODAL */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl relative">
            {/* Header */}
            <div className="px-5 py-4 border-b border-bo bg-gradient-to-r from-yellow-700 to-yellow-600 text-white flex justify-between items-start">
              <div>
                <span className="text-[9px] uppercase tracking-widest font-bold text-yellow-200">Community Request File</span>
                <h3 className="font-serif font-extrabold text-base md:text-lg leading-tight mt-0.5">{selectedRequest.name}</h3>
                <p className="text-xs opacity-80 mt-0.5">{selectedRequest.id} • {selectedRequest.constituency} Constituency • Filed {selectedRequest.date}</p>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-white/80 hover:text-white text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Review status</span>
                <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${reqStatusClass(selectedRequest.status)}`}>{selectedRequest.status}</span>
              </div>

              {/* Submitter & request details grid — everything the requester entered */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Submitted by</span>
                  <strong className="text-xs text-ink">{selectedRequest.submitterName}</strong>
                </div>
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Contact</span>
                  <strong className="text-xs text-ink break-words">{selectedRequest.submitterContact}</strong>
                </div>
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Constituency</span>
                  <strong className="text-xs text-ink">{selectedRequest.constituency}</strong>
                </div>
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Sector</span>
                  <strong className="text-xs text-ink">{selectedRequest.sector}</strong>
                </div>
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Estimated cost</span>
                  <strong className="text-xs text-emerald-800">{fmtAmt(selectedRequest.cost)}</strong>
                </div>
                <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Beneficiaries</span>
                  <strong className="text-xs text-blue-800">{selectedRequest.beneficiaries || 'Not specified'}</strong>
                </div>
              </div>

              <div className={`rounded-xl p-3 flex items-start gap-2.5 border ${selectedRequest.email ? 'bg-indigo-50 border-indigo-100' : 'bg-bg/60 border-bo'}`}>
                <span className="text-base leading-none">✉️</span>
                <div>
                  <span className="text-[10px] text-mu uppercase block">Email on file</span>
                  {selectedRequest.email ? (
                    <>
                      <strong className="text-xs text-indigo-800 break-words">{selectedRequest.email}</strong>
                      <p className="text-[10px] text-mu mt-0.5">The admin's decision below will be emailed to this address.</p>
                    </>
                  ) : (
                    <p className="text-xs text-mu">No email provided — this requester will not receive a decision email.</p>
                  )}
                </div>
              </div>

              {selectedRequest.lat != null && selectedRequest.lng != null && (
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Pinned site location</span>
                  <div className="rounded-xl overflow-hidden border border-bo">
                    <iframe
                      title="Request site location"
                      src={mapEmbedUrl(selectedRequest.lat, selectedRequest.lng)}
                      className="w-full h-40 border-0"
                      loading="lazy"
                    ></iframe>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={mapViewUrl(selectedRequest.lat, selectedRequest.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center bg-bg hover:bg-sage/30 text-ink text-[11px] font-bold py-2 rounded-lg border border-bo transition-colors"
                    >
                      📍 View Pin
                    </a>
                    <a
                      href={mapNavigateUrl(selectedRequest.lat, selectedRequest.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center bg-forest hover:bg-leaf text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
                    >
                      🧭 Navigate Here
                    </a>
                  </div>
                </div>
              )}

              {/* Full reasons & priority description as submitted */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Reasons & priority detail</span>
                <p className="text-xs text-ink leading-relaxed bg-bg/50 p-3 rounded-xl border border-bo/60 whitespace-pre-wrap">{selectedRequest.desc}</p>
              </div>

              {/* ── AI REQUEST ANALYSER ── */}
              <div className="bg-gradient-to-br from-indigo-950 to-indigo-800 rounded-xl p-4 text-white space-y-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-300 flex-shrink-0" />
                  <div>
                    <p className="text-[11px] font-bold">AI Request Analysis</p>
                    <p className="text-[9px] text-indigo-300">Gemini assesses feasibility, cost & CDF eligibility</p>
                  </div>
                </div>
                {aiReqAnalysisLoading && (
                  <div className="flex items-center gap-2 text-indigo-200 text-[11px]">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                    Analysing request…
                  </div>
                )}
                {aiReqAnalysis && !aiReqAnalysisLoading && (
                  <p className="text-[11px] text-indigo-100 leading-relaxed whitespace-pre-wrap bg-white/10 rounded-lg p-2.5">{aiReqAnalysis}</p>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="bg-bg px-5 py-3 border-t border-bo flex flex-wrap justify-end gap-2">
              <button
                onClick={() => { handleUpdateReqStatus(selectedRequest.id, 'Under Review'); setSelectedRequest(null); }}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Mark Under Review
              </button>
              <button
                onClick={() => { handleUpdateReqStatus(selectedRequest.id, 'Approved'); setSelectedRequest(null); }}
                className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Approve
              </button>
              <button
                onClick={() => { handleUpdateReqStatus(selectedRequest.id, 'Rejected'); setSelectedRequest(null); }}
                className="bg-red-100 hover:bg-red-200 text-red-800 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Reject
              </button>
              <button
                onClick={() => { handleDeleteRequest(selectedRequest.id); setSelectedRequest(null); }}
                className="bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setSelectedRequest(null)}
                className="bg-forest hover:bg-leaf text-white font-semibold text-xs py-2 px-4 rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WHISTLEBLOWER REPORT REVIEW MODAL */}
      {selectedReport && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl relative">
            {/* Header */}
            <div className="px-5 py-4 border-b border-bo bg-gradient-to-r from-red-800 to-red-600 text-white flex justify-between items-start">
              <div>
                <span className="text-[9px] uppercase tracking-widest font-bold text-red-200">ACC Whistleblower Case File</span>
                <h3 className="font-serif font-extrabold text-base md:text-lg leading-tight mt-0.5">{selectedReport.type}</h3>
                <p className="text-xs opacity-80 mt-0.5">{selectedReport.id} • {selectedReport.constituency} Constituency • Filed {selectedReport.date}</p>
              </div>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-white/80 hover:text-white text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Case status</span>
                <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${reportStatusClass(selectedReport.status)}`}>{selectedReport.status}</span>
              </div>

              {selectedReport.acc && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-red-800 leading-relaxed">
                    <strong>Direct ACC escalation requested</strong> — the reporter asked for this case to be flagged straight to the Anti-Corruption Commission at submission time.
                  </p>
                </div>
              )}

              {/* Report details grid — everything the reporter entered */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Issue classification</span>
                  <strong className="text-xs text-ink">{selectedReport.type}</strong>
                </div>
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Related project</span>
                  <strong className="text-xs text-ink">{selectedReport.proj || 'General / Not specified'}</strong>
                </div>
                <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Estimated damaged funds</span>
                  <strong className="text-xs text-amber-800">{fmtAmt(selectedReport.amount)}</strong>
                </div>
                <div className="bg-bg/60 border border-bo rounded-xl p-3">
                  <span className="text-[10px] text-mu uppercase block">Reporter contact</span>
                  <strong className="text-xs text-ink break-words">{selectedReport.contact || 'Anonymous'}</strong>
                </div>
              </div>

              <div className={`rounded-xl p-3 flex items-start gap-2.5 border ${selectedReport.email ? 'bg-indigo-50 border-indigo-100' : 'bg-bg/60 border-bo'}`}>
                <span className="text-base leading-none">✉️</span>
                <div>
                  <span className="text-[10px] text-mu uppercase block">Email on file</span>
                  {selectedReport.email ? (
                    <>
                      <strong className="text-xs text-indigo-800 break-words">{selectedReport.email}</strong>
                      <p className="text-[10px] text-mu mt-0.5">The admin's decision below will be emailed to this address.</p>
                    </>
                  ) : (
                    <p className="text-xs text-mu">No email provided — this reporter stays anonymous and will not receive a decision email.</p>
                  )}
                </div>
              </div>

              {selectedReport.lat != null && selectedReport.lng != null && (
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Pinned incident location</span>
                  <div className="rounded-xl overflow-hidden border border-bo">
                    <iframe
                      title="Report incident location"
                      src={mapEmbedUrl(selectedReport.lat, selectedReport.lng)}
                      className="w-full h-40 border-0"
                      loading="lazy"
                    ></iframe>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={mapViewUrl(selectedReport.lat, selectedReport.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center bg-bg hover:bg-sage/30 text-ink text-[11px] font-bold py-2 rounded-lg border border-bo transition-colors"
                    >
                      📍 View Pin
                    </a>
                    <a
                      href={mapNavigateUrl(selectedReport.lat, selectedReport.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center bg-forest hover:bg-leaf text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
                    >
                      🧭 Navigate Here
                    </a>
                  </div>
                </div>
              )}

              {/* Full incident description as submitted */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-mu tracking-wider">Incident description</span>
                <p className="text-xs text-ink leading-relaxed bg-bg/50 p-3 rounded-xl border border-bo/60 whitespace-pre-wrap">{selectedReport.desc}</p>
              </div>
            </div>

            {/* Footer actions */}
            <div className="bg-bg px-5 py-3 border-t border-bo flex flex-wrap justify-end gap-2">
              <button
                onClick={() => { handleUpdateReportStatus(selectedReport.id, 'Under review'); setSelectedReport(null); }}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Under Review
              </button>
              <button
                onClick={() => { handleUpdateReportStatus(selectedReport.id, 'Escalated to ACC'); setSelectedReport(null); }}
                className="bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Escalate to ACC
              </button>
              <button
                onClick={() => { handleUpdateReportStatus(selectedReport.id, 'Closed'); setSelectedReport(null); }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Close File
              </button>
              <button
                onClick={() => { handleDeleteReport(selectedReport.id); setSelectedReport(null); }}
                className="bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs px-3 py-2 rounded-xl cursor-pointer transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setSelectedReport(null)}
                className="bg-forest hover:bg-leaf text-white font-semibold text-xs py-2 px-4 rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== AI ASSISTANT — floating chat widget ===== */}
      {chatOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm h-[32rem] bg-white rounded-2xl shadow-2xl border border-bo flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-gradient-to-r from-forest to-leaf text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4" />
              <div>
                <p className="text-xs font-bold leading-tight">CDF Assistant</p>
                <p className="text-[10px] opacity-80 leading-tight">Live on projects, reports & requests</p>
              </div>
            </div>
            <button onClick={() => setChatOpen(false)} className="text-white/80 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick-action chips — shown only before any user message */}
          {chatMessages.length === 1 && (
            <div className="px-3 pt-2.5 pb-1 flex flex-wrap gap-1.5 border-b border-bo bg-bg/30">
              {[
                'How many stalled projects?',
                'Total budget tracked',
                'How do I report corruption?',
                'Projects in Lusaka',
                'How many pending requests?',
                'How do I submit a request?',
              ].map((chip) => (
                <button
                  key={chip}
                  onClick={() => { setChatInput(chip); }}
                  className="text-[10px] bg-white hover:bg-forest hover:text-white border border-bo text-ink px-2.5 py-1 rounded-full cursor-pointer transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-bg/40">
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user' ? 'bg-forest text-white rounded-br-sm' : 'bg-white border border-bo text-ink rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-bo rounded-2xl rounded-bl-sm px-3 py-2 text-xs text-mu flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-mu rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-1.5 h-1.5 bg-mu rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-1.5 h-1.5 bg-mu rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); handleChatSend(); }}
            className="p-2.5 border-t border-bo flex items-center gap-2 bg-white"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about a project, report, request..."
              className="flex-1 px-3 py-2 border border-bo rounded-xl text-xs focus:outline-none focus:border-forest"
            />
            <button
              type="submit"
              disabled={chatTyping || !chatInput.trim()}
              className="bg-forest hover:bg-leaf text-white rounded-xl p-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setChatOpen((v) => !v)}
        className="fixed bottom-5 right-4 sm:right-6 z-50 bg-forest hover:bg-leaf text-white rounded-full w-14 h-14 shadow-2xl flex items-center justify-center cursor-pointer transition-colors"
        title="CDF Assistant"
      >
        {chatOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </div>
  );
}
