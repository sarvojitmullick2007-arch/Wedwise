# WedWise Seating Optimizer (Google OR-Tools CP-SAT)

Standalone Python CLI component invoked by Node.js via `stdin`/`stdout` JSON.

## Requirements
- Python 3.10+ (verified on Python 3.14)
- Virtual environment in `optimizer/.venv`

## Setup (Windows PowerShell)
```powershell
py -m venv optimizer/.venv
optimizer/.venv/Scripts/python.exe -m pip install --upgrade pip
optimizer/.venv/Scripts/python.exe -m pip install -r optimizer/requirements.txt
```

## Configure Node.js
Set `OPTIMIZER_PYTHON` in `backend/.env` (optional; defaults to `../optimizer/.venv/Scripts/python.exe` on Windows when present):
```env
OPTIMIZER_PYTHON=../optimizer/.venv/Scripts/python.exe
```

## Run Python Unit Tests
```powershell
cd optimizer
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Run Independently via CLI
```powershell
Get-Content input.json | optimizer\.venv\Scripts\python.exe -m src.solver
```
