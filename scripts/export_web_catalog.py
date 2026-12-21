"""Build a public, reproducible catalog exclusively from the checked-in HSK seeds."""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
os.environ["DATABASE_URL"] = "sqlite://"

from sqlalchemy import select
import jieba
from app.db import Base, SessionLocal, engine
from app.models import Character, ConfusablePair, GrammarPattern, Sentence, Word
from app.schemas.study import CharacterView, SentenceView, WordView
from app.seeds.seed_data import seed_database

Base.metadata.create_all(engine)
with SessionLocal() as db:
    seed_database(db, full_hsk=True)
    db.flush()

    def rows(model):
        return db.scalars(select(model).order_by(model.id))

    def views(model, view):
        return [view.model_validate(row).model_dump(exclude={"audio_path"}) for row in rows(model)]

    catalog = {
        "words": views(Word, WordView),
        "characters": views(Character, CharacterView),
        "patterns": [dict(id=row.id, pattern_formula=row.pattern_formula, title_vi=row.title_vi,
                          explanation_vi=row.explanation_vi, structure_notes_vi=row.structure_notes_vi,
                          hsk_level=row.hsk_level) for row in rows(GrammarPattern)],
        "sentences": [{**sentence, "tiles": list(jieba.cut(sentence["hanzi"]))}
                      for sentence in views(Sentence, SentenceView)],
        "pairs": [{**{col.name: getattr(row, col.name) for col in ConfusablePair.__table__.columns},
                   "word_a": row.cloze_a_answer, "word_b": row.cloze_b_answer} for row in rows(ConfusablePair)],
    }
    print({key: len(value) for key, value in catalog.items()})
    (ROOT / "frontend/src/browser/catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
