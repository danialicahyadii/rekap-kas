import { ArrowRight, FileText, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { Report } from "@/lib/types";

interface ReportCardProps {
  report: Report;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ReportCard({
  report,
  onOpen,
  onEdit,
  onDelete,
}: ReportCardProps) {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className="group cursor-pointer gap-0 py-0 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-semibold leading-tight transition-colors group-hover:text-primary">
                {report.title}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Dibuat {formatDateTime(report.createdAt)}
              </p>
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0">
            {report.jumlahTransaksi} transaksi
          </Badge>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-3">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              Masuk
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-emerald-600 tabular-nums">
              {formatRupiah(report.totalMasuk)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              Keluar
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-rose-600 tabular-nums">
              {formatRupiah(report.totalKeluar)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              Saldo
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
              {formatRupiah(report.saldo)}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            Buka laporan
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
          <div
            className="flex items-center gap-1"
            onClick={(event) => event.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="icon-sm"
              title="Ubah judul laporan"
              onClick={onEdit}
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Hapus laporan"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
