import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  FileDown,
  FileText,
  Loader2,
  Pencil,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast, Toaster } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ReportCard } from "@/components/report-card";
import { ReportDialog } from "@/components/report-dialog";
import { SummaryCard } from "@/components/summary-card";
import { TransactionForm } from "@/components/transaction-form";
import { TransactionTable } from "@/components/transaction-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, getErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Report, Transaction } from "@/lib/types";

type ReportDialogState = { mode: "create" } | { mode: "edit"; report: Report };

export default function App() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [reportDialog, setReportDialog] = useState<ReportDialogState | null>(
    null,
  );
  const [deleteReportTarget, setDeleteReportTarget] = useState<Report | null>(
    null,
  );
  const [deleteTransactionTarget, setDeleteTransactionTarget] =
    useState<Transaction | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const selectedReport = useMemo(
    () => reports.find((report) => report.id === selectedId) ?? null,
    [reports, selectedId],
  );

  const loadReports = useCallback(async () => {
    try {
      const { data } = await api.get<Report[]>("/reports");
      setReports(data);
      setSelectedId((current) =>
        current !== null && !data.some((report) => report.id === current)
          ? null
          : current,
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingReports(false);
    }
  }, []);

  const loadTransactions = useCallback(async (reportId: number) => {
    setLoadingTransactions(true);
    try {
      const { data } = await api.get<Transaction[]>(
        `/reports/${reportId}/transactions`,
      );
      setTransactions(data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingTransactions(false);
    }
  }, []);

  useEffect(() => {
    // Ambil daftar laporan sekali saat aplikasi pertama dibuka.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadReports();
  }, [loadReports]);

  const dashboardTotals = useMemo(
    () =>
      reports.reduce(
        (totals, report) => ({
          masuk: totals.masuk + report.totalMasuk,
          keluar: totals.keluar + report.totalKeluar,
        }),
        { masuk: 0, keluar: 0 },
      ),
    [reports],
  );

  const detailTotals = useMemo(
    () =>
      transactions.reduce(
        (totals, transaction) =>
          transaction.type === "masuk"
            ? { ...totals, masuk: totals.masuk + transaction.amount }
            : { ...totals, keluar: totals.keluar + transaction.amount },
        { masuk: 0, keluar: 0 },
      ),
    [transactions],
  );

  function openReport(report: Report) {
    setSelectedId(report.id);
    setEditingTransaction(null);
    void loadTransactions(report.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeReport() {
    setSelectedId(null);
    setTransactions([]);
    setEditingTransaction(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleReportSubmit(title: string) {
    if (!reportDialog) return;
    setBusy(true);

    try {
      if (reportDialog.mode === "create") {
        const { data } = await api.post<Report>("/reports", { title });
        setReportDialog(null);
        await loadReports();
        setSelectedId(data.id);
        void loadTransactions(data.id);
        toast.success("Laporan berhasil dibuat");
      } else {
        await api.put(`/reports/${reportDialog.report.id}`, { title });
        setReportDialog(null);
        await loadReports();
        toast.success("Judul laporan berhasil diperbarui");
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteReport() {
    if (!deleteReportTarget) return;
    setBusy(true);

    try {
      await api.delete(`/reports/${deleteReportTarget.id}`);
      if (selectedId === deleteReportTarget.id) closeReport();
      setDeleteReportTarget(null);
      await loadReports();
      toast.success("Laporan berhasil dihapus");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTransaction() {
    if (!deleteTransactionTarget) return;
    setBusy(true);

    try {
      await api.delete(`/transactions/${deleteTransactionTarget.id}`);
      if (editingTransaction?.id === deleteTransactionTarget.id) {
        setEditingTransaction(null);
      }
      setDeleteTransactionTarget(null);
      if (selectedId !== null) await loadTransactions(selectedId);
      await loadReports();
      toast.success("Transaksi berhasil dihapus");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleTransactionSaved() {
    if (selectedId !== null) await loadTransactions(selectedId);
    await loadReports();
    setEditingTransaction(null);
  }

  function handleEditTransaction(transaction: Transaction) {
    setEditingTransaction(transaction);
    document
      .getElementById("transaction-form")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function handleDownloadPdf() {
    if (!selectedReport || downloadingPdf) return;
    setDownloadingPdf(true);

    try {
      const { downloadReportPdf } = await import("@/lib/pdf");
      downloadReportPdf(selectedReport, transactions);
      toast.success("File PDF berhasil dibuat");
    } catch (error) {
      console.error(error);
      toast.error("Gagal membuat PDF. Silakan coba lagi.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  const totalSaldo = dashboardTotals.masuk - dashboardTotals.keluar;
  const detailSaldo = detailTotals.masuk - detailTotals.keluar;

  return (
    <div className="min-h-screen bg-[linear-gradient(to_bottom,oklch(0.97_0.012_150)_0%,var(--background)_360px)]">
      <Toaster position="top-center" richColors closeButton />

      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={closeReport}
            className="flex min-w-0 items-center gap-3 text-left"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Wallet className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight sm:text-lg">
                Rekap Kas
              </p>
              <p className="truncate text-xs text-muted-foreground">
                Catatan uang masuk & keluar
              </p>
            </div>
          </button>

          {selectedReport ? (
            <Button
              variant="outline"
              size="sm"
              onClick={closeReport}
              className="shrink-0"
              aria-label="Semua Laporan"
            >
              <ArrowLeft />
              <span className="hidden sm:inline">Semua Laporan</span>
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => setReportDialog({ mode: "create" })}
              className="shrink-0"
              aria-label="Laporan Baru"
            >
              <Plus />
              <span className="hidden sm:inline">Laporan Baru</span>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {loadingReports ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="size-7 animate-spin text-muted-foreground" />
          </div>
        ) : selectedReport ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={closeReport}
                  className="-ml-2 mb-2 text-muted-foreground"
                >
                  <ArrowLeft />
                  Semua laporan
                </Button>
                <h2 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
                  {selectedReport.title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dibuat {formatDateTime(selectedReport.createdAt)} ·{" "}
                  {selectedReport.jumlahTransaksi} transaksi
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    setReportDialog({ mode: "edit", report: selectedReport })
                  }
                >
                  <Pencil />
                  Ubah Judul
                </Button>
                <Button
                  onClick={handleDownloadPdf}
                  disabled={
                    loadingTransactions ||
                    transactions.length === 0 ||
                    downloadingPdf
                  }
                >
                  {downloadingPdf ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <FileDown />
                  )}
                  {downloadingPdf ? "Menyiapkan PDF..." : "Download PDF"}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <SummaryCard
                label="Saldo akhir"
                value={detailSaldo}
                icon={Wallet}
                hint="Uang masuk dikurangi uang keluar"
              />
              <SummaryCard
                label="Total uang masuk"
                value={detailTotals.masuk}
                icon={TrendingUp}
                tone="income"
              />
              <SummaryCard
                label="Total uang keluar"
                value={detailTotals.keluar}
                icon={TrendingDown}
                tone="expense"
              />
            </div>

            <div id="transaction-form">
              <TransactionForm
                key={editingTransaction?.id ?? "new"}
                reportId={selectedReport.id}
                editing={editingTransaction}
                onSaved={handleTransactionSaved}
                onCancelEdit={() => setEditingTransaction(null)}
              />
            </div>

            <TransactionTable
              transactions={transactions}
              loading={loadingTransactions}
              onEdit={handleEditTransaction}
              onDelete={setDeleteTransactionTarget}
            />
          </div>
        ) : (
          <div className="space-y-6">
            <section>
              <p className="text-sm font-medium text-primary">Selamat datang</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Buku Digital
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Semua catatan uang masuk dan keluar ada di satu tempat.
              </p>
            </section>

            {reports.length === 0 ? (
              <Card className="border-dashed bg-card/60">
                <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <FileText className="size-7" />
                  </div>
                  <h3 className="text-lg font-semibold">Belum ada laporan</h3>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Klik tombol{" "}
                    <span className="font-medium">Laporan Baru</span> di kanan
                    atas untuk membuat laporan pertama, misalnya “Kas November
                    2026”, lalu tambahkan transaksi di dalamnya.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <SummaryCard
                    label="Saldo keseluruhan"
                    value={totalSaldo}
                    icon={Wallet}
                    hint={`${reports.length} laporan`}
                  />
                  <SummaryCard
                    label="Total uang masuk"
                    value={dashboardTotals.masuk}
                    icon={TrendingUp}
                    tone="income"
                  />
                  <SummaryCard
                    label="Total uang keluar"
                    value={dashboardTotals.keluar}
                    icon={TrendingDown}
                    tone="expense"
                  />
                </div>

                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Daftar Laporan</h3>
                    <span className="text-sm text-muted-foreground">
                      {reports.length} laporan
                    </span>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {reports.map((report) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onOpen={() => openReport(report)}
                        onEdit={() => setReportDialog({ mode: "edit", report })}
                        onDelete={() => setDeleteReportTarget(report)}
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 text-center text-xs text-muted-foreground sm:px-6">
        Data tersimpan otomatis di MySQL lokal. Backup database{" "}
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono">
          rekap-kas
        </code>{" "}
        secara berkala.
      </footer>

      {reportDialog && (
        <ReportDialog
          open
          mode={reportDialog.mode}
          initialTitle={
            reportDialog.mode === "edit" ? reportDialog.report.title : ""
          }
          busy={busy}
          onOpenChange={(open) => {
            if (!open) setReportDialog(null);
          }}
          onSubmit={handleReportSubmit}
        />
      )}

      <ConfirmDialog
        open={deleteReportTarget !== null}
        title="Hapus laporan ini?"
        description={`Laporan “${
          deleteReportTarget?.title ?? ""
        }” beserta semua transaksinya akan dihapus permanen.`}
        busy={busy}
        onOpenChange={(open) => {
          if (!open) setDeleteReportTarget(null);
        }}
        onConfirm={handleDeleteReport}
      />

      <ConfirmDialog
        open={deleteTransactionTarget !== null}
        title="Hapus transaksi ini?"
        description={`Transaksi “${
          deleteTransactionTarget?.description ?? ""
        }” akan dihapus permanen.`}
        busy={busy}
        onOpenChange={(open) => {
          if (!open) setDeleteTransactionTarget(null);
        }}
        onConfirm={handleDeleteTransaction}
      />
    </div>
  );
}
