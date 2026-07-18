export interface ContractorStage {
  stage: 'Planning' | 'Procurement' | 'Construction' | 'Completion';
  contractorName: string;
  company: string;
  contact: string;
  status: 'Not Started' | 'In Progress' | 'Complete';
  fundConsumed?: number;
  notes?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Project {
  id: string;
  name: string;
  constituency: string;
  province: string;
  sector: string;
  budget: number;
  spent: number;
  pct: number;
  status: 'planned' | 'ongoing' | 'stalled' | 'complete';
  mp: string;
  lastUpdated?: string;
  contractors?: ContractorStage[];
}

export interface Report {
  id: string;
  constituency: string;
  type: string;
  proj: string;
  amount: string;
  contact: string;
  email?: string;
  lat?: number;
  lng?: number;
  desc: string;
  date: string;
  status: 'Received' | 'Under review' | 'Escalated to ACC' | 'Closed';
  acc: boolean;
}

export interface ProjectRequest {
  id: string;
  submitterName: string;
  submitterContact: string;
  email?: string;
  constituency: string;
  sector: string;
  name: string;
  cost: string;
  beneficiaries: string;
  lat?: number;
  lng?: number;
  desc: string;
  date: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Under Review';
}

export interface ConstituencyAdmin {
  constituency: string;
  name: string;
  email: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  color: string;
  detailLabel: string;
  detail: string;
  note: string;
}

export interface CitizenAccount {
  email: string;
  name: string;
  wallet: string;
  plan: 'monthly' | 'yearly';
  amount: number;
  verified: boolean;
  premium: boolean;
  createdAt: string;
}

export interface SystemUser {
  username: string;
  role: 'Admin' | 'Officer' | 'ACC' | 'Constituency Admin';
  name: string;
  constituency?: string;
  email?: string;
}
