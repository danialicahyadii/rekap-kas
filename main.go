package main

import (
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"math"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"runtime"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	mysqlDriver "github.com/go-sql-driver/mysql"
	"github.com/pressly/goose/v3"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Frontend hasil build ikut ditanam di dalam executable, jadi cukup satu file .exe.
//
//go:embed all:frontend/dist
var embeddedFrontend embed.FS

// File migration SQL ikut ditanam dan dijalankan otomatis saat aplikasi start.
//
//go:embed migrations/*.sql
var migrationsFS embed.FS

type Report struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Title     string    `gorm:"size:160;not null" json:"title"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Transaction struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	ReportID    uint      `gorm:"not null;index" json:"reportId"`
	Date        string    `gorm:"size:10;index;not null" json:"date"`
	Description string    `gorm:"size:255;not null" json:"description"`
	Type        string    `gorm:"size:10;not null" json:"type"` // "masuk" atau "keluar"
	Amount      float64   `gorm:"not null" json:"amount"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// ReportSummary adalah data laporan ditambah rekap transaksinya.
type ReportSummary struct {
	Report
	TotalMasuk      float64 `json:"totalMasuk"`
	TotalKeluar     float64 `json:"totalKeluar"`
	Saldo           float64 `json:"saldo"`
	JumlahTransaksi int64   `json:"jumlahTransaksi"`
}

type reportInput struct {
	Title string `json:"title"`
}

type transactionInput struct {
	ReportID    uint    `json:"reportId"`
	Date        string  `json:"date"`
	Description string  `json:"description"`
	Type        string  `json:"type"`
	Amount      float64 `json:"amount"`
}

var DB *gorm.DB

func main() {
	var err error
	var databaseInfo string
	DB, databaseInfo, err = openDatabase()
	if err != nil {
		log.Fatalf(
			"Gagal menyiapkan database MySQL: %v\n\n"+
				"Pastikan MySQL sudah berjalan dan pengaturan di config.bat sudah benar.",
			err,
		)
	}
	if err := runMigrations(); err != nil {
		log.Fatalf("Gagal menjalankan migration database: %v", err)
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	url := fmt.Sprintf("http://localhost:%s", port)

	router := setupRouter()

	go func() {
		time.Sleep(900 * time.Millisecond)
		openBrowser(url)
	}()

	log.Printf("Rekap Kas berjalan di %s", url)
	log.Printf("Database MySQL: %s", databaseInfo)

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("Server berhenti: %v", err)
	}
}

func openDatabase() (*gorm.DB, string, error) {
	host := envOrDefault("DB_HOST", "127.0.0.1")
	port := envOrDefault("DB_PORT", "3306")
	user := envOrDefault("DB_USER", "root")
	password := os.Getenv("DB_PASS")
	name := envOrDefault("DB_NAME", "rekap-kas")
	safeName := strings.ReplaceAll(name, "`", "")

	// Hubungkan ke server MySQL dulu supaya database bisa dibuat otomatis.
	serverConfig := newMySQLConfig(user, password, host, port, "")
	serverDB, err := gorm.Open(mysql.Open(serverConfig.FormatDSN()), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Error),
	})
	if err != nil {
		return nil, "", fmt.Errorf("tidak dapat terhubung ke server MySQL: %w", err)
	}

	createDatabase := fmt.Sprintf(
		"CREATE DATABASE IF NOT EXISTS `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
		safeName,
	)
	if err := serverDB.Exec(createDatabase).Error; err != nil {
		return nil, "", fmt.Errorf("gagal membuat database %q: %w", safeName, err)
	}
	if sqlDB, err := serverDB.DB(); err == nil {
		_ = sqlDB.Close()
	}

	databaseConfig := newMySQLConfig(user, password, host, port, safeName)
	db, err := gorm.Open(mysql.Open(databaseConfig.FormatDSN()), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Error),
	})
	if err != nil {
		return nil, "", fmt.Errorf("tidak dapat membuka database %q: %w", safeName, err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(10)
		sqlDB.SetMaxIdleConns(5)
		sqlDB.SetConnMaxLifetime(time.Hour)
	}

	info := fmt.Sprintf("%s@%s:%s/%s", user, host, port, safeName)
	return db, info, nil
}

func runMigrations() error {
	sqlDB, err := DB.DB()
	if err != nil {
		return fmt.Errorf("gagal mengambil koneksi database: %w", err)
	}

	goose.SetBaseFS(migrationsFS)
	if err := goose.SetDialect("mysql"); err != nil {
		return fmt.Errorf("gagal menyiapkan migration: %w", err)
	}
	if err := goose.Up(sqlDB, "migrations"); err != nil {
		return fmt.Errorf("gagal menjalankan migration: %w", err)
	}

	return nil
}

func newMySQLConfig(user, password, host, port, database string) *mysqlDriver.Config {
	config := mysqlDriver.NewConfig()
	config.User = user
	config.Passwd = password
	config.Net = "tcp"
	config.Addr = net.JoinHostPort(host, port)
	config.DBName = database
	config.ParseTime = true
	config.Loc = time.Local
	config.Params = map[string]string{"charset": "utf8mb4"}
	config.Timeout = 5 * time.Second
	config.ReadTimeout = 10 * time.Second
	config.WriteTimeout = 10 * time.Second
	return config
}

func envOrDefault(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func setupRouter() *gin.Engine {
	if os.Getenv("DEBUG") == "" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	r.Use(cors.New(cors.Config{
		AllowOriginFunc: func(origin string) bool {
			return origin == "" ||
				strings.HasPrefix(origin, "http://localhost:") ||
				strings.HasPrefix(origin, "http://127.0.0.1:")
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		AllowCredentials: false,
		MaxAge:           12 * time.Hour,
	}))

	api := r.Group("/api")
	{
		api.GET("/health", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{"status": "ok"})
		})

		api.GET("/reports", listReports)
		api.POST("/reports", createReport)
		api.GET("/reports/:id", getReport)
		api.PUT("/reports/:id", updateReport)
		api.DELETE("/reports/:id", deleteReport)
		api.GET("/reports/:id/transactions", listTransactions)

		api.POST("/transactions", createTransaction)
		api.PUT("/transactions/:id", updateTransaction)
		api.DELETE("/transactions/:id", deleteTransaction)
	}

	serveFrontend(r)
	return r
}

func serveFrontend(r *gin.Engine) {
	dist, err := fs.Sub(embeddedFrontend, "frontend/dist")
	if err != nil {
		log.Fatalf("Gagal menyiapkan frontend: %v", err)
	}
	indexHTML, err := fs.ReadFile(dist, "index.html")
	if err != nil {
		log.Fatalf("Gagal membaca index.html: %v", err)
	}
	fileServer := http.FileServer(http.FS(dist))

	r.NoRoute(func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api/") {
			c.JSON(http.StatusNotFound, gin.H{"error": "Endpoint tidak ditemukan"})
			return
		}

		requested := strings.TrimPrefix(path.Clean(c.Request.URL.Path), "/")
		if requested != "" && requested != "index.html" {
			if info, statErr := fs.Stat(dist, requested); statErr == nil && !info.IsDir() {
				c.Request.URL.Path = "/" + requested
				fileServer.ServeHTTP(c.Writer, c.Request)
				return
			}
		}

		// Semua rute lain diarahkan ke aplikasi React (SPA).
		c.Data(http.StatusOK, "text/html; charset=utf-8", indexHTML)
	})
}

func openBrowser(url string) {
	if os.Getenv("NO_BROWSER") == "1" {
		return
	}

	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		log.Printf("Tidak bisa membuka browser otomatis: %v", err)
	}
}

// ---------------------------------------------------------------------------
// Laporan
// ---------------------------------------------------------------------------

func listReports(c *gin.Context) {
	var reports []Report
	if err := DB.Order("created_at desc, id desc").Find(&reports).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar laporan"})
		return
	}

	type aggregate struct {
		ReportID uint
		Type     string
		Total    float64
		Count    int64
	}
	var aggregates []aggregate
	if err := DB.Model(&Transaction{}).
		Select("report_id, type, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count").
		Group("report_id, type").
		Scan(&aggregates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung rekap laporan"})
		return
	}

	totals := make(map[uint]map[string]aggregate)
	for _, item := range aggregates {
		if totals[item.ReportID] == nil {
			totals[item.ReportID] = make(map[string]aggregate)
		}
		totals[item.ReportID][item.Type] = item
	}

	result := make([]ReportSummary, 0, len(reports))
	for _, report := range reports {
		summary := ReportSummary{Report: report}
		if perType, ok := totals[report.ID]; ok {
			if masuk, ok := perType["masuk"]; ok {
				summary.TotalMasuk = masuk.Total
				summary.JumlahTransaksi += masuk.Count
			}
			if keluar, ok := perType["keluar"]; ok {
				summary.TotalKeluar = keluar.Total
				summary.JumlahTransaksi += keluar.Count
			}
		}
		summary.Saldo = summary.TotalMasuk - summary.TotalKeluar
		result = append(result, summary)
	}

	c.JSON(http.StatusOK, result)
}

func createReport(c *gin.Context) {
	var input reportInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data laporan tidak valid"})
		return
	}

	title := strings.TrimSpace(input.Title)
	if title == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama laporan wajib diisi"})
		return
	}

	report := Report{Title: title}
	if err := DB.Create(&report).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat laporan"})
		return
	}

	c.JSON(http.StatusCreated, ReportSummary{Report: report})
}

func getReport(c *gin.Context) {
	report, err := findReport(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Laporan tidak ditemukan"})
		return
	}

	summary, err := summarizeReport(report)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil laporan"})
		return
	}
	c.JSON(http.StatusOK, summary)
}

func updateReport(c *gin.Context) {
	report, err := findReport(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Laporan tidak ditemukan"})
		return
	}

	var input reportInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data laporan tidak valid"})
		return
	}
	title := strings.TrimSpace(input.Title)
	if title == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama laporan wajib diisi"})
		return
	}

	report.Title = title
	if err := DB.Save(&report).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan laporan"})
		return
	}

	summary, err := summarizeReport(report)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil laporan"})
		return
	}
	c.JSON(http.StatusOK, summary)
}

func deleteReport(c *gin.Context) {
	report, err := findReport(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Laporan tidak ditemukan"})
		return
	}

	err = DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("report_id = ?", report.ID).Delete(&Transaction{}).Error; err != nil {
			return err
		}
		return tx.Delete(&Report{}, report.ID).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus laporan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Laporan berhasil dihapus"})
}

// ---------------------------------------------------------------------------
// Transaksi
// ---------------------------------------------------------------------------

func listTransactions(c *gin.Context) {
	report, err := findReport(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Laporan tidak ditemukan"})
		return
	}

	var transactions []Transaction
	if err := DB.Where("report_id = ?", report.ID).
		Order("date asc, id asc").
		Find(&transactions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil transaksi"})
		return
	}

	c.JSON(http.StatusOK, transactions)
}

func createTransaction(c *gin.Context) {
	var input transactionInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data transaksi tidak valid"})
		return
	}
	if err := normalizeTransaction(&input, true); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if _, err := findReport(fmt.Sprint(input.ReportID)); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Laporan tidak ditemukan"})
		return
	}

	transaction := Transaction{
		ReportID:    input.ReportID,
		Date:        input.Date,
		Description: input.Description,
		Type:        input.Type,
		Amount:      input.Amount,
	}
	if err := DB.Create(&transaction).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan transaksi"})
		return
	}

	c.JSON(http.StatusCreated, transaction)
}

func updateTransaction(c *gin.Context) {
	var transaction Transaction
	if err := DB.First(&transaction, c.Param("id")).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Transaksi tidak ditemukan"})
		return
	}

	var input transactionInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data transaksi tidak valid"})
		return
	}
	if err := normalizeTransaction(&input, false); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	transaction.Date = input.Date
	transaction.Description = input.Description
	transaction.Type = input.Type
	transaction.Amount = input.Amount
	if err := DB.Save(&transaction).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan perubahan"})
		return
	}

	c.JSON(http.StatusOK, transaction)
}

func deleteTransaction(c *gin.Context) {
	result := DB.Delete(&Transaction{}, c.Param("id"))
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus transaksi"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Transaksi tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Transaksi berhasil dihapus"})
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

func findReport(id string) (Report, error) {
	var report Report
	err := DB.First(&report, id).Error
	return report, err
}

func summarizeReport(report Report) (ReportSummary, error) {
	var transactions []Transaction
	if err := DB.Where("report_id = ?", report.ID).Find(&transactions).Error; err != nil {
		return ReportSummary{}, err
	}

	summary := ReportSummary{Report: report, JumlahTransaksi: int64(len(transactions))}
	for _, transaction := range transactions {
		if transaction.Type == "masuk" {
			summary.TotalMasuk += transaction.Amount
		} else {
			summary.TotalKeluar += transaction.Amount
		}
	}
	summary.Saldo = summary.TotalMasuk - summary.TotalKeluar
	return summary, nil
}

func normalizeTransaction(input *transactionInput, requireReport bool) error {
	input.Description = strings.TrimSpace(input.Description)
	input.Date = strings.TrimSpace(input.Date)

	if requireReport && input.ReportID == 0 {
		return errors.New("Laporan wajib dipilih")
	}
	if input.Description == "" {
		return errors.New("Keterangan wajib diisi")
	}
	if input.Type != "masuk" && input.Type != "keluar" {
		return errors.New("Jenis transaksi harus masuk atau keluar")
	}
	if input.Amount <= 0 {
		return errors.New("Jumlah harus lebih dari 0")
	}
	if _, err := time.Parse("2006-01-02", input.Date); err != nil {
		return errors.New("Tanggal tidak valid")
	}

	input.Amount = math.Round(input.Amount*100) / 100
	return nil
}
