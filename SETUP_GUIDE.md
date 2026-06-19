# SmartPOS Enterprise — Complete Setup Guide
## For Pakistan Retail Businesses

---

## STEP 1: Install Node.js

Download and install Node.js v18 or later:
**https://nodejs.org/en/download**

Choose "Windows Installer (.msi)" — 64-bit version.

---

## STEP 2: Install Python (Required for native modules)

Download Python 3.x from:
**https://www.python.org/downloads/**

During install, check "Add Python to PATH".

---

## STEP 3: Install Visual Studio Build Tools (Windows)

Required for better-sqlite3 compilation:

Option A (Recommended):
```
npm install --global windows-build-tools
```

Option B: Download "Build Tools for Visual Studio" from:
**https://visualstudio.microsoft.com/visual-cpp-build-tools/**
Select "Desktop development with C++" workload.

---

## STEP 4: Install SmartPOS

1. Extract `SmartPOS_Enterprise.zip` to a folder, e.g., `C:\SmartPOS\`
2. Open **Command Prompt** in that folder
3. Run:
```
npm install
npm run build
```

---

## STEP 5: Build Windows Installer

```
npm run build:win
```

This creates `dist-installer\SmartPOS Enterprise Setup 1.0.0.exe`

---

## STEP 6: Install on Client Machine

1. Copy `SmartPOS Enterprise Setup 1.0.0.exe` to client PC
2. Run as Administrator
3. Follow installation wizard
4. Launch from Desktop shortcut

---

## First-Time Setup

1. Application opens with Splash Screen
2. Setup Wizard starts (6 steps):
   - Welcome
   - Business Information (name, address, NTN)
   - Business Type selection
   - Admin Account (username & password)
   - Printer setup
   - Finish
3. Login with your chosen credentials
4. Default: admin / admin123

---

## Thermal Printer Setup

### USB Printer
1. Install printer driver from manufacturer website
2. Go to Settings → Printer
3. Select "Thermal Printer (ESC/POS)"
4. Select "USB" connection
5. Click "Test Print"

### Network Printer
1. Note the printer's IP address (print test page)
2. Go to Settings → Printer
3. Select "Network/WiFi" connection
4. Enter printer IP: e.g., 192.168.1.200
5. Click "Test Print"

### Compatible Printers
- EPPOS EP-58 / EP-80
- TVS RP80 Star
- Gainscha GP-58 / GP-80
- Xprinter XP-58 / XP-80
- Bixolon SRP-350
- Star Micronics TSP100

---

## Data Backup

Backups are saved in:
`C:\Users\<username>\Documents\SmartPOS Backups\`

File format: `<business>_YYYY-MM-DD_HHMMSS.shopbackup`

**Encrypted with AES-256-CBC — keep your backup key safe!**

### Auto Backup
Go to Settings → Backup → Enable Daily backup at 12:00 AM

---

## Troubleshooting

### App won't start
- Check if port 4321 is free: `netstat -an | findstr 4321`
- Restart the application

### Database error
- Check AppData folder permissions
- Try running as Administrator once

### Printer not working
- Reinstall printer driver
- Try USB port change
- Check Settings → Printer settings match your printer

### Forgot password
- Open Command Prompt in SmartPOS folder
- Run: `node reset-password.js`
- This resets admin to admin123

---

## Support & Contact

For technical support, contact your SmartPOS reseller.

SmartPOS Enterprise v1.0.0
Pakistan Edition — Rs. Currency
