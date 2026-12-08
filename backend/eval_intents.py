"""Calibrates the classifier against real Vertex embeddings: run after deploy, with gcloud signed in.
    GOOGLE_CLOUD_PROJECT=<id> uv run python eval_intents.py
Prints each held-out wording's best match, score and margin, so CLASSIFY_* thresholds can be set from real numbers."""
import asyncio

from app.embeddings import Classifier, VertexEmbedder

HELD_OUT = [  # (question, expected intent or None for "leave to the rules / AI")
    ("Do you have any contractual or policy restrictions (e.g.: non-competition, non-solicitation, non-disclosure clauses, or an employment agreement restriction) with your current or any previous employer that could limit your availability to work for Nasdaq?", "NON_COMPETE"),
    ("Are there agreements with a former employer that might stop you from accepting this offer?", "NON_COMPETE"),
    ("Will your employment with us require an immigration petition now or later?", "FUTURE_SPONSORSHIP"),
    ("Do you possess unrestricted rights to work in Canada?", "WORK_AUTHORIZATION"),
    ("What base pay are you targeting for this role?", "SALARY_EXPECTATION"),
    ("Can you be in the Mississauga office Tuesday through Thursday?", "WORK_ARRANGEMENT"),
    ("Have you been on our payroll before, as staff or contractor?", "PREVIOUS_EMPLOYMENT"),
    ("Any pending sanctions by a securities regulator?", "REGULATORY_DISCIPLINE"),
    ("Is anyone in your immediate family on our staff?", "FAMILY_RELATIONSHIP"),
    ("What excites you about our mission?", None),
    ("Describe the hardest bug you've fixed.", None),
    ("Preferred pronouns", None),
]


async def main():
    c = Classifier(VertexEmbedder())
    for question, expected in HELD_OUT:
        best = await c.scores(question)
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        decided = Classifier.decide(best, "UNKNOWN")["intent"]
        mark = "ok " if decided == expected else "XX "
        print(f"{mark}{ranked[0][0]:<24} {ranked[0][1]:.3f} (+{ranked[0][1] - ranked[1][1]:.3f} over {ranked[1][0]})  {question[:70]}")


asyncio.run(main())
