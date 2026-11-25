import { useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Loader2,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, getErrorMessage } from "@/lib/api";
import { todayISO } from "@/lib/format";
import type { Transaction, TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TransactionFormProps {
  reportId: number;
  editing: Transaction | null;
  onSaved: () => Promise<void> | void;
  onCancelEdit: () => void;
}

export function TransactionForm({
  reportId,
  editing,
  onSaved,
  onCancelEdit,
}: TransactionFormProps) {
  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [description, setDescription] = useState(editing?.description ?? "");
  const [type, setType] = useState<TransactionType>(editing?.type ?? "masuk");
  const [amount, setAmount] = useState(editing?.amount ?? 0);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!date) {
      toast.error("Tanggal wajib diisi");
      return;
    }
    if (!description.trim()) {
      toast.error("Keterangan wajib diisi");
      return;
    }
    if (amount <= 0) {
      toast.error("Jumlah harus lebih dari 0");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        reportId,
        date,
        description: description.trim(),
        type,
        amount,
      };

      if (editing) {
        await api.put(`/transactions/${editing.id}`, payload);
        toast.success("Perubahan transaksi berhasil disimpan");
      } else {
        await api.post("/transactions", payload);
        toast.success(
          type === "masuk"
            ? "Uang masuk berhasil dicatat"
            : "Uang keluar berhasil dicatat"
        );
      }

      await onSaved();

      if (!editing) {
        setDate(todayISO());
        setDescription("");
        setType("masuk");
        setAmount(0);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {editing ? (
              <Pencil className="size-4" />
            ) : (
              <Plus className="size-4" />
            )}
          </div>
          <div>
            <CardTitle className="text-base">
              {editing ? "Ubah Transaksi" : "Tambah Transaksi"}
            </CardTitle>
            <CardDescription>
              {editing
                ? "Perbarui detail transaksi yang sedang dipilih."
                : "Catat uang masuk atau uang keluar pada tanggal tertentu."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <Label htmlFor="transaction-date">Tanggal</Label>
            <Input
              id="transaction-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1.5"
              required
            />
          </div>

          <div className="lg:col-span-5">
            <Label htmlFor="transaction-description">Keterangan</Label>
            <Input
              id="transaction-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contoh: Belanja bulanan"
              className="mt-1.5"
              maxLength={255}
              required
            />
          </div>

          <div className="lg:col-span-4">
            <Label>Jenis transaksi</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={type === "masuk"}
                onClick={() => setType("masuk")}
                className={cn(
                  "flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors",
                  type === "masuk"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-input bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                <ArrowDownLeft className="size-4" />
                Masuk
              </button>
              <button
                type="button"
                aria-pressed={type === "keluar"}
                onClick={() => setType("keluar")}
                className={cn(
                  "flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors",
                  type === "keluar"
                    ? "border-rose-500 bg-rose-50 text-rose-700"
                    : "border-input bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                <ArrowUpRight className="size-4" />
                Keluar
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <Label htmlFor="transaction-amount">Jumlah</Label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                Rp
              </span>
              <Input
                id="transaction-amount"
                inputMode="numeric"
                value={amount > 0 ? amount.toLocaleString("id-ID") : ""}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  setAmount(digits ? Number(digits) : 0);
                }}
                placeholder="0"
                className="pl-9 text-right font-semibold tabular-nums"
                required
              />
            </div>
            {amount > 0 && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {type === "masuk" ? "Uang masuk" : "Uang keluar"}:{" "}
                <span
                  className={cn(
                    "font-medium",
                    type === "masuk" ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  Rp {amount.toLocaleString("id-ID")}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-end gap-2 lg:col-span-8 lg:justify-end">
            {editing && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancelEdit}
                disabled={saving}
              >
                <X />
                Batal
              </Button>
            )}
            <Button
              type="submit"
              disabled={saving}
              className="min-w-44"
            >
              {saving ? (
                <Loader2 className="animate-spin" />
              ) : editing ? (
                <Check />
              ) : (
                <Plus />
              )}
              {saving
                ? "Menyimpan..."
                : editing
                  ? "Simpan Perubahan"
                  : "Tambah Transaksi"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
