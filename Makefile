.PHONY: up down build logs migrate seed test-backend test-frontend clean

up:
	docker compose up -d --build

down:
	docker compose down

build:
	docker compose build

logs:
	docker compose logs -f

migrate:
	docker compose exec backend alembic upgrade head

seed:
	docker compose exec backend python -m app.db.seed_koshi

test-backend:
	cd backend && pytest -v

test-frontend:
	cd frontend && pnpm build

clean:
	docker compose down -v
