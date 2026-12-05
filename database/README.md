# PrintSmart MySQL Database Setup

Import `schema.sql` into your MySQL / MariaDB server (XAMPP phpMyAdmin or CLI).

## Option 1: Command Line (XAMPP Windows)
```powershell
Get-Content e:\PDF\database\schema.sql -Raw | C:\xampp\mysql\bin\mysql.exe -u root
```

## Option 2: Linux / Production Server CLI
```bash
mysql -u root -p < database/schema.sql
```

## Option 3: phpMyAdmin
1. Open phpMyAdmin (`http://localhost/phpmyadmin`).
2. Click **Import** → Choose `database/schema.sql` → Click **Go**.

## Privacy Note
`printsmart_db` stores **only** app configuration (`app_settings`) and optional numeric print summary fields (`print_jobs`). No PDF files, images, or document text are ever stored.
