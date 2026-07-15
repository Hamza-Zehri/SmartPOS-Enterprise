# SmartPOS Enterprise — Pakistan Edition v1.0.0

Complete offline Point-of-Sale, Inventory, Customer, Loan & Business Management Software for Pakistani retail businesses.

## Technology Stack
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Desktop**: Electron 31
- **Backend**: Node.js + Express (local server on port 4321)
- **Database**: SQLite (better-sqlite3) — upgrade path to PostgreSQL
- **Security**: JWT Auth + bcrypt + AES-256-CBC backup encryption

## Licensing & Trial
- **First launch**: Choose "Enter Activation Key" or "Start 7-Day Free Trial"
- **Trial**: Full unrestricted access for 7 days with a banner showing days remaining
- **After trial**: App blocks on activation screen — must enter a valid key to continue
- **Activation key**: `1907-8F96-614E-F4E8` — enters key directly activates permanently, skipping trial
- **Settings > License**: Shows current status (Activated / Trial Active / Trial Expired)
- Trial date stored in `install_date.dat` in userData folder

## Features
- 🏪 POS Billing with barcode scanner support
- 📦 Products, Categories, Inventory management
- 👥 Customer CRM with loyalty points
- 💳 Loan/Udhari system (Pakistani credit system)
- 🏭 Supplier & Purchase Order management
- 🔄 Returns, Exchanges & Refunds
- 📊 Full Reports & Analytics
- 💰 Expenses & Income tracking
- 👨‍💼 Employee & Role management
- 🔐 Audit logs & security
- 💾 Encrypted .shopbackup files
- 📱 WhatsApp invoice sharing
- 🖨️ Thermal printer (58mm & 80mm)
- 🇵🇰 Pakistan-specific: Rs., Easypaisa, JazzCash, +92

## Default Login
- Username: **admin**
- Password: **admin123**

## Installation (Windows)

### Prerequisites
- Windows 10/11 (64-bit)
- Node.js v18+ from https://nodejs.org
- At least 4GB RAM, 500MB disk space

### Steps
1. Extract the SmartPOS folder
2. Double-click `install.bat` — installs dependencies & builds installer
3. Run the generated `.exe` from `dist-installer/` folder
4. On first launch, choose to activate or start 7-day trial
5. Complete the Setup Wizard
6. Login with admin / admin123
7. Go to Settings → Business to update your info

### Quick Start (Development)
```bash
npm install
npm run dev
```

### Build Production Installer
```bash
npm run build:win
```

## Database Location
```
C:\Users\<username>\AppData\Roaming\SmartPOS Enterprise\smartpos.db
```

## Backup Location (Default)
```
C:\Users\<username>\Documents\SmartPOS Backups\
```
Backups are AES-256-CBC encrypted `.shopbackup` files.

## Support
- Backup files: `<business>_<date>.shopbackup`
- Port: 4321 (local only, not exposed to network)
- Logs: AppData\Roaming\SmartPOS Enterprise\logs\

## Module Overview
| Module | Description |
|--------|-------------|
| Dashboard | KPIs, charts, alerts, recent sales |
| POS Billing | Fast checkout, barcode scan, payment modal |
| Products | CRUD, variants, barcode generation |
| Categories | With color & icon |
| Inventory | Stock levels, movements, adjustments |
| Customers | Profiles, history, loyalty points |
| Loans/Udhari | Create, track, collect, WhatsApp reminders |
| Suppliers | Contact, purchase history |
| Purchases | POs, stock update on receipt |
| Returns | Return/exchange/refund workflow |
| Reports | Sales, profit, stock, loans, expenses |
| Expenses | Categorized business expenses |
| Income | Non-sale income tracking |
| Employees | 5 roles, permissions matrix |
| Audit Logs | Full activity trail |
| Backup | Encrypted .shopbackup, schedule |
| License | Activation key / 7-day trial status |
| Settings | Business, printer, security, payments |
