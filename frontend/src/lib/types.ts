export type TransactionType = "masuk" | "keluar";

export interface Report {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  totalMasuk: number;
  totalKeluar: number;
  saldo: number;
  jumlahTransaksi: number;
}

export interface Transaction {
  id: number;
  reportId: number;
  date: string;
  description: string;
  type: TransactionType;
  amount: number;
  createdAt: string;
  updatedAt: string;
}
