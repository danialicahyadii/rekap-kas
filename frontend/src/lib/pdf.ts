import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import {
  formatDateLong,
  formatDateTime,
  formatNumber,
  todayISO,
} from "@/lib/format";
import type { Report, Transaction } from "@/lib/types";

const DARK: [number, number, number] = [35, 42, 37];
const MUTED: [number, number, number] = [110, 118, 112];
const LINE: [number, number, number] = [200, 200, 200];

export function downloadReportPdf(report: Report, transactions: Transaction[]) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Menggunakan margin standar 14mm agar tabel pas dan tidak terlalu melebar ke kanan
  const margin = 14;
  //   const maxTitleWidth = pageWidth - margin * 2;

  const totalMasuk = transactions
    .filter((transaction) => transaction.type === "masuk")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const totalKeluar = transactions
    .filter((transaction) => transaction.type === "keluar")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const saldo = totalMasuk - totalKeluar;

  let currentY = 18;

  // Lebar maksimal khusus judul dipersempit (misal dikurangi 50mm dari total lebar halaman)
  // Ini memaksa teksnya turun ke baris berikutnya lebih cepat (hanya beberapa kata per baris)
  const titleMaxWidth = pageWidth - 130;

  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);

  const titleText = report.title.toUpperCase();
  const splitTitle = doc.splitTextToSize(titleText, titleMaxWidth);

  const lineHeight = 6;
  splitTitle.forEach((line: string, index: number) => {
    doc.text(line, pageWidth / 2, currentY + index * lineHeight, {
      align: "center",
    });
  });

  const titleHeight = splitTitle.length * lineHeight;
  currentY += titleHeight + 3;

  // Sub-periode atau info tanggal di bawah judul (Tengah)
  // const dates = transactions.map((transaction) => transaction.date).sort();
  // const period =
  //   dates.length > 0
  //     ? `Periode: ${formatDateLong(dates[0])} s.d. ${formatDateLong(dates[dates.length - 1])}`
  //     : "Belum ada transaksi";

  // doc.setFont("helvetica", "normal");
  // doc.setFontSize(9);
  // doc.setTextColor(...MUTED);
  // doc.text(period, pageWidth / 2, currentY, { align: "center" });

  // currentY += 10;

  // Transactions table
  let runningBalance = 0;
  const rows = transactions.map((transaction, index) => {
    runningBalance +=
      transaction.type === "masuk" ? transaction.amount : -transaction.amount;
    return [
      String(index + 1),
      formatDateTime(transaction.date),
      transaction.description,
      transaction.type === "masuk" ? formatNumber(transaction.amount) : "-",
      transaction.type === "keluar" ? formatNumber(transaction.amount) : "-",
      formatNumber(runningBalance),
    ];
  });

  autoTable(doc, {
    startY: currentY,
    // Baris TOTAL hanya dicetak di halaman terakhir, bukan di setiap halaman.
    showFoot: "lastPage",
    head: [
      [
        "No",
        "Tanggal",
        "Keterangan",
        "Masuk (Rp)",
        "Keluar (Rp)",
        "Saldo (Rp)",
      ],
    ],
    body:
      rows.length > 0 ? rows : [["", "", "Belum ada transaksi", "", "", ""]],
    foot: [
      [
        "",
        "",
        "TOTAL",
        formatNumber(totalMasuk),
        formatNumber(totalKeluar),
        formatNumber(saldo),
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: DARK,
      lineColor: LINE,
      lineWidth: 0.15,
      valign: "middle",
    },
    headStyles: {
      fillColor: [240, 240, 240],
      textColor: DARK,
      fontStyle: "bold",
      halign: "center",
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: [245, 245, 245],
      textColor: DARK,
      fontStyle: "bold",
      fontSize: 9,
    },
    // Mengatur agar total dan teks foot rata kanan pada kolom terkait
    didParseCell: (data) => {
      if (data.section === "foot") {
        if (data.column.index >= 2) {
          data.cell.styles.halign = "right";
        }
      }
    },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    // Lebar kolom dikembalikan pas sesuai ukuran halaman A4 dengan margin 14mm
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "left", cellWidth: 30 },
      2: { cellWidth: 68 },
      3: { halign: "right", cellWidth: 26 },
      4: { halign: "right", cellWidth: 26 },
      5: { halign: "right", cellWidth: 22 },
    },
    margin: { left: margin, right: margin },
    didDrawPage: () => {
      drawFooter(doc, pageWidth, pageHeight, margin);
    },
  });

  // Bagian Tanda Tangan (Ketua & Bendahara) di bawah tabel
  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 82;

  let signatureTop = lastY + 16;
  if (signatureTop > pageHeight - 50) {
    doc.addPage();
    signatureTop = 24;
    drawFooter(doc, pageWidth, pageHeight, margin);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...DARK);

  // Kiri: Mengetahui & Jabatan Ketua
  doc.text("Mengetahui,", margin, signatureTop);
  doc.text("Ketua Umum", margin, signatureTop + 5);

  // Kanan: Tanggal Dinamis (Hari Ini) & Jabatan Bendahara
  doc.text(
    `Jakarta, ${formatDateLong(todayISO())}`,
    pageWidth - margin,
    signatureTop,
    {
      align: "right",
    },
  );
  doc.text("Bendahara Sosial", pageWidth - margin, signatureTop + 5, {
    align: "right",
  });

  // Garis tanda tangan kiri dan kanan
  doc.setDrawColor(...DARK);
  doc.line(margin, signatureTop + 24, margin + 55, signatureTop + 24);
  doc.line(
    pageWidth - margin - 55,
    signatureTop + 24,
    pageWidth - margin,
    signatureTop + 24,
  );

  // Nama Penandatangan di bawah garis
  doc.setFontSize(9);
  doc.text("Bp Endang Supranto", margin, signatureTop + 29);
  doc.text("Ibu Sunardi", pageWidth - margin, signatureTop + 29, {
    align: "right",
  });

  // Halaman di footer bawah
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      `Halaman ${page} dari ${pageCount}`,
      pageWidth - margin,
      pageHeight - 10,
      { align: "right" },
    );
  }

  const safeTitle = report.title
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  doc.save(`Rekap-Kas-${safeTitle || "1"}-${todayISO()}.pdf`);
}

function drawFooter(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  margin: number,
) {
  doc.setDrawColor(...LINE);
  doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Rekap Kas", margin, pageHeight - 9);
}
