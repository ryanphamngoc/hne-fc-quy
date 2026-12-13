export type FineType = { k: string; a: number };

export type Settings = {
  team: string;
  fee: number;
  opening: number;
  bankName: string;
  bankNo: string;
  bankHolder: string;
  bankBin?: string | null;
  categories: string[];
  fineTypes?: FineType[];
  /** Đã bật tự động ghi nhận chuyển khoản (SePay) */
  autoBank?: boolean;
};

export type PublicMember = { id: string; name: string; no: number | null; size?: string | null; active: boolean };
export type PublicDue = { m: string; q: string; amt: number; date: string; at?: string };
export type PublicFinePaid = { m: string; amt: number; date: string };
export type Expense = { id: string; date: string; cat: string; amt: number; note: string; bills?: string[] };

export type PublicSnapshot = {
  settings: Settings;
  members: PublicMember[];
  dues: PublicDue[];
  finesPaid: PublicFinePaid[];
  expenses: Expense[];
};

export type MeSnapshot = {
  member: PublicMember;
  dues: { q: string; amt: number; date: string }[];
  fines: { reason: string; amt: number; date: string; paid: boolean; paidDate: string | null }[];
};

/* Dữ liệu đầy đủ cho người điều hành (đọc thẳng từ bảng) */
export type AdminMember = { id: string; name: string; shirt_no: number | null; shirt_size: string | null; active: boolean; token: string };
export const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"] as const;
export type AdminDue = { id: string; member_id: string; quarter: string; amount: number; paid_on: string };
export type AdminFine = { id: string; member_id: string; reason: string; amount: number; fined_on: string; paid: boolean; paid_on: string | null };
export type AdminExpense = { id: string; spent_on: string; category: string; amount: number; note: string; bills?: string[] };
export type AdminSettings = {
  team: string; fee: number; opening: number; bank_name: string; bank_no: string; bank_holder: string;
  bank_bin: string | null; fine_types: FineType[]; categories: string[];
};
export type AdminData = {
  settings: AdminSettings;
  members: AdminMember[];
  dues: AdminDue[];
  fines: AdminFine[];
  expenses: AdminExpense[];
  bank: { cfg: BankConfig | null; txns: BankTxn[] };
};
export type BankConfig = { enabled: boolean; webhook_key: string };
export type BankApplied = { type: "due" | "fine"; q?: string; reason?: string; amt: number };
export type BankTxn = {
  id: number; ext_id: string; amount: number; content: string; txn_at: string | null; status: "matched" | "unmatched" | "ignored";
  member_id: string | null; quarter: string | null; applied: BankApplied[]; leftover: number; note: string;
};
