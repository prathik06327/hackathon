<<<<<<< HEAD
# Hackathon Project

This is a monorepo for a hackathon project, structured as a FastAPI backend, a React + Vite + Tailwind frontend, and a shared folder of JSON schemas and sample data used to keep both sides of the stack in sync.

## Backend (Python FastAPI)

```bash
cd backend
python -m venv venv
venv\Scripts\activate   # on Windows; use `source venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.

## Frontend (React + Vite + Tailwind)

```bash
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

## Shared

The `/shared` folder contains JSON schema definitions (`shared/schemas`) and sample data (`shared/sample_data`) that both the backend and frontend can reference to stay consistent.
=======
# hackathon
>>>>>>> 6eb090a930423f270678bd6502650927323d2c02
