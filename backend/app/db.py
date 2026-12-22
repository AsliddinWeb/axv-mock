"""PostgreSQL (SQLAlchemy async). Testlarda SQLite ham ishlaydi."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, Index, Integer, String, func, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


def now():
    return datetime.now(timezone.utc)


class Attempt(Base):
    __tablename__ = "attempts"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    token: Mapped[str] = mapped_column(String(64))
    mode: Mapped[str] = mapped_column(String(16))  # practice | exam
    grp: Mapped[str] = mapped_column(String(64))
    full_name: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    questions: Mapped[list] = mapped_column(JSON)   # to'liq savollar (javoblar bilan)
    answers: Mapped[list] = mapped_column(JSON)     # har savolga tanlangan variant yoki null
    tasks: Mapped[list] = mapped_column(JSON)       # amaliy topshiriq id lari
    programs: Mapped[list] = mapped_column(JSON)    # o'quvchi tuzgan dasturlar
    actions: Mapped[dict] = mapped_column(JSON, default=dict)  # runs, checks
    theory_score: Mapped[float] = mapped_column(Float, default=0)
    practical_score: Mapped[float] = mapped_column(Float, default=0)
    total: Mapped[float] = mapped_column(Float, default=0)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    client_ip: Mapped[str] = mapped_column(String(64), default="")
    __table_args__ = (Index("ix_attempts_created", "created_at"), Index("ix_attempts_grp", "grp"))


class Database:
    def __init__(self, url: str):
        kw = {} if url.startswith("sqlite") else {"pool_size": 10, "max_overflow": 10, "pool_pre_ping": True}
        self.engine = create_async_engine(url, **kw)
        self.session = async_sessionmaker(self.engine, expire_on_commit=False, class_=AsyncSession)

    async def create(self):
        async with self.engine.begin() as conn:
            if conn.dialect.name == "postgresql":
                # bir nechta worker bir vaqtda jadval yaratmasin
                await conn.execute(text("SELECT pg_advisory_xact_lock(724211)"))
            await conn.run_sync(Base.metadata.create_all)

    async def close(self):
        await self.engine.dispose()


__all__ = ["Attempt", "Database", "Base", "now", "func", "Integer"]
