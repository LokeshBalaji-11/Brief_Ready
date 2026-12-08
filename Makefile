dev:
	cd backend && uvicorn app.main:app --reload

test:
	cd backend && pytest

lint:
	cd backend && ruff check . && mypy app
openapi:
	cd backend && python -c 'import json, app.main; open("openapi.json", "w").write(json.dumps(app.main.app.openapi(), indent=2))'
