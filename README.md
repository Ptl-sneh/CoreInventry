# CoreInventory — AI-Powered Inventory Management System

A full-stack, production-grade IMS built with Django + React, featuring StockMind AI assistant, SmartScan camera product identification, Invoice OCR, and the Pulse Engine for demand forecasting and anomaly detection.

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- npm 9+

---

## Backend Setup (Django)

```bash
cd backend

# 1. Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate          # Mac/Linux
# venv\Scripts\activate           # Windows

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run migrations
python manage.py makemigrations inventory
python manage.py migrate

# 4. Seed demo data (20 products, warehouses, stock levels, pulse alerts)
python manage.py seed_demo

# 5. (Optional) Set your Anthropic API key for full AI features
# Edit core/settings.py and set ANTHROPIC_API_KEY
# OR export it: export ANTHROPIC_API_KEY=sk-ant-...

# 6. Start the backend server
python manage.py runserver
```

Backend runs at: http://localhost:8000

---

## Frontend Setup (React)

Open a **new terminal tab/window**:

```bash
cd frontend

# 1. Install dependencies
npm install

# 2. Start the React dev server
npm start
```

Frontend runs at: http://localhost:3000

---

## 🔑 Demo Credentials

| Role    | Username | Password |
|---------|----------|----------|
| Manager | admin    | admin123 |
| Staff   | staff    | staff123 |

---

## 🤖 AI Features Setup

All AI features work without an API key (they return sensible mock data), but for full functionality set your Anthropic API key:

```bash
# Option 1: Environment variable (recommended)
export ANTHROPIC_API_KEY=sk-ant-your-key-here

# Option 2: Edit backend/core/settings.py
# ANTHROPIC_API_KEY = 'sk-ant-your-key-here'
```

AI Features:
- **StockMind** — Floating chat button (🤖) bottom-right. Ask inventory questions in plain English.
- **SmartScan** — Camera button on Products page. Identify products via phone camera.
- **Invoice OCR** — Upload button on Receipt form. Auto-populate line items from supplier invoice photo.
- **AI Adjustment Cause** — "Get AI Cause" button on each adjustment line.
- **Pulse Engine** — "Run Pulse Engine" button on Dashboard or Pulse Alerts page.

---

## 📁 Project Structure

```
coreinventory/
├── backend/
│   ├── core/              Django project config
│   ├── inventory/         Main app (models, views, serializers, URLs)
│   │   ├── management/commands/seed_demo.py
│   │   ├── models.py      All 15 models
│   │   ├── serializers.py DRF serializers
│   │   ├── views.py       All API views + AI endpoints
│   │   └── urls.py        URL routing
│   ├── manage.py
│   └── requirements.txt
└── frontend/
    ├── public/
    └── src/
        ├── api/           Axios config
        ├── components/    AppLayout, StockMindPanel, SmartScanModal, OperationList
        ├── context/       AuthContext
        └── pages/         All 13 pages
```

---

## 🌐 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/auth/login/ | POST | JWT login |
| /api/auth/register/ | POST | Register user |
| /api/dashboard/kpis/ | GET | Dashboard stats |
| /api/products/ | GET/POST | Product CRUD |
| /api/receipts/ | GET/POST | Receipt CRUD |
| /api/receipts/{id}/validate/ | POST | Validate + update stock |
| /api/deliveries/ | GET/POST | Delivery CRUD |
| /api/deliveries/{id}/pick/ | POST | Mark as picked |
| /api/deliveries/{id}/pack/ | POST | Mark as packed |
| /api/deliveries/{id}/validate/ | POST | Validate + deduct stock |
| /api/transfers/ | GET/POST | Transfer CRUD |
| /api/transfers/{id}/validate/ | POST | Execute transfer |
| /api/adjustments/ | GET/POST | Adjustment CRUD |
| /api/adjustments/{id}/validate/ | POST | Apply adjustment |
| /api/adjustments/{id}/ai_cause/ | GET | Get AI cause suggestion |
| /api/stock-moves/ | GET | Full ledger |
| /api/pulse-alerts/ | GET | All pulse alerts |
| /api/pulse/run/ | POST | Run Pulse Engine |
| /api/ai/stockmind/ | POST | StockMind chat |
| /api/ai/smartscan/ | POST | Camera AI product ID |
| /api/ai/invoice-ocr/ | POST | Invoice OCR extraction |
| /api/warehouses/ | GET/POST | Warehouse CRUD |
| /api/locations/ | GET/POST | Location CRUD |

---

## Demo Scenarios for Judges

1. **SmartScan Demo**: Go to Products → click SmartScan → use camera or upload an image → AI identifies the product
2. **StockMind Demo**: Click 🤖 chat button → ask "Which products will stockout this week?" or "What are my pending receipts?"
3. **Pulse Engine Demo**: Dashboard → click "Run Pulse Engine" → see stockout predictions populate
4. **Invoice OCR Demo**: Receipts → New Receipt → click "Invoice OCR" → upload a supplier invoice photo → lines auto-populate
5. **AI Adjustment Cause**: Adjustments → New Adjustment → save → click "Get AI Cause" on a line with discrepancy
