import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Inbox,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatRupiah } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TransactionTableProps {
  transactions: Transaction[];
  loading: boolean;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}

export function TransactionTable({
  transactions,
  loading,
  onEdit,
  onDelete,
}: TransactionTableProps) {
  const rows = useMemo(() => {
    const result: Array<
      Transaction & { number: number; balance: number }
    > = [];

    for (let index = 0; index < transactions.length; index += 1) {
      const transaction = transactions[index];
      const previousBalance =
        result.length > 0 ? result[result.length - 1].balance : 0;
      const balance =
        previousBalance +
        (transaction.type === "masuk"
          ? transaction.amount
          : -transaction.amount);

      result.push({
        ...transaction,
        number: index + 1,
        balance,
      });
    }

    return result;
  }, [transactions]);

  const totalMasuk = useMemo(
    () =>
      transactions
        .filter((transaction) => transaction.type === "masuk")
        .reduce((total, transaction) => total + transaction.amount, 0),
    [transactions]
  );

  const totalKeluar = useMemo(
    () =>
      transactions
        .filter((transaction) => transaction.type === "keluar")
        .reduce((total, transaction) => total + transaction.amount, 0),
    [transactions]
  );

  const totalSaldo = totalMasuk - totalKeluar;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Rincian Transaksi</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Saldo berjalan dihitung otomatis berdasarkan urutan tanggal.
          </p>
        </div>
        <Badge variant="secondary" className="w-fit shrink-0">
          {transactions.length} transaksi
        </Badge>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Inbox className="size-6" />
          </div>
          <p className="font-medium">Belum ada transaksi</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Tambahkan transaksi pertama lewat form di atas. Data akan muncul di
            sini.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 text-center">No</TableHead>
              <TableHead className="w-32">Tanggal</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead className="w-36 text-right">Masuk</TableHead>
              <TableHead className="w-36 text-right">Keluar</TableHead>
              <TableHead className="w-36 text-right">Saldo</TableHead>
              <TableHead className="w-24 text-center">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="text-center text-muted-foreground">
                  {row.number}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(row.date)}
                </TableCell>
                <TableCell
                  className="max-w-[280px] truncate font-medium"
                  title={row.description}
                >
                  {row.description}
                </TableCell>
                <TableCell className="text-right">
                  {row.type === "masuk" ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 tabular-nums">
                      <ArrowDownLeft className="size-3.5" />
                      {formatRupiah(row.amount)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {row.type === "keluar" ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 tabular-nums">
                      <ArrowUpRight className="size-3.5" />
                      {formatRupiah(row.amount)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-semibold tabular-nums",
                    row.balance < 0 && "text-rose-600"
                  )}
                >
                  {formatRupiah(row.balance)}
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Ubah transaksi"
                      onClick={() => onEdit(row)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Hapus transaksi"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => onDelete(row)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={3}
                className="text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase"
              >
                Total
              </TableCell>
              <TableCell className="text-right font-bold text-emerald-600 tabular-nums">
                {formatRupiah(totalMasuk)}
              </TableCell>
              <TableCell className="text-right font-bold text-rose-600 tabular-nums">
                {formatRupiah(totalKeluar)}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right font-bold tabular-nums",
                  totalSaldo < 0 && "text-rose-600"
                )}
              >
                {formatRupiah(totalSaldo)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </Card>
  );
}
