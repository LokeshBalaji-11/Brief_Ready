# BriefReady & BriefSync

AI-powered project brief generator, economic reality matrix, scope negotiation copilot, and requirement versioning diffing system.

## Setup & Run

1. Backend:
   cd backend
   pip install -e .
   uvicorn app.main:app --reload

2. Frontend:
   cd frontend
   npm install
   npm run dev

## Known Limitations
- Feasibility numbers are heuristic estimates requiring human review.
- Stateless design: all state is stored in browser localStorage.
