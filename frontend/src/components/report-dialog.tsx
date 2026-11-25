import { useState, type FormEvent } from "react";
import { Check, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ReportDialogProps {
  open: boolean;
  mode: "create" | "edit";
  initialTitle?: string;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (title: string) => void;
}

export function ReportDialog({
  open,
  mode,
  initialTitle = "",
  busy,
  onOpenChange,
  onSubmit,
}: ReportDialogProps) {
  const [title, setTitle] = useState(initialTitle);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>
              {mode === "create" ? "Buat Laporan Baru" : "Ubah Judul Laporan"}
            </DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "Beri nama laporan agar mudah dicari, misalnya berdasarkan bulan atau keperluan."
                : "Perbarui nama laporan yang sudah ada."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="report-title">Nama laporan</Label>
            <Input
              id="report-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Contoh: Kas November 2026"
              maxLength={120}
            />
            <p className="text-xs text-muted-foreground">
              Gunakan nama yang singkat dan mudah diingat.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Batal
            </Button>
            <Button type="submit" disabled={busy || !title.trim()}>
              {busy ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Check />
              )}
              {mode === "create" ? "Buat Laporan" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
