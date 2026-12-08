"""Measures question matching end to end: the extension's rules, then the embeddings decision on top (what the
extension actually uses), against eval/cases.json (held-out wordings, never copied into app/intents.py).

    GOOGLE_CLOUD_PROJECT=<id> VERTEX_REGION=us-east1 uv run python -m eval.run [-v]

Embeddings are cached in eval/.cache.json, so re-runs after changing thresholds or examples are quick and cheap.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

from app.embeddings import Classifier, VertexEmbedder

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
OPEN = {"UNKNOWN", "OPEN_ENDED", "MOTIVATION", "COMPANY_INTEREST"}   # left to JobFiller AI or the user


class CachedEmbedder:
    def __init__(self, inner, path: Path):
        self.inner, self.path = inner, path
        self.cache = json.loads(path.read_text()) if path.exists() else {}

    async def embed(self, texts):
        missing = [t for t in dict.fromkeys(texts) if t not in self.cache]
        if missing:
            for t, v in zip(missing, await self.inner.embed(missing)):
                self.cache[t] = v
            self.path.write_text(json.dumps(self.cache))
        return [self.cache[t] for t in texts]


def rules_intents(questions: list[str]) -> list[str]:
    script = "const Q=require('./extension/question-engine.js');const qs=JSON.parse(require('fs').readFileSync(0,'utf8'));" \
             "process.stdout.write(JSON.stringify(qs.map(q=>Q.rulesIntent(q))))"
    out = subprocess.run(["node", "-e", script], cwd=ROOT, input=json.dumps(questions), capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def correct(intent: str, expected: str | None) -> bool:
    return intent in OPEN if expected is None else intent == expected


async def main(verbose: bool) -> None:
    name = next((a for a in sys.argv[1:] if a.endswith(".json")), "cases.json")
    cases = json.loads((HERE / name).read_text())
    questions = [q for q, _ in cases]
    rules = rules_intents(questions)
    classifier = Classifier(CachedEmbedder(VertexEmbedder(), HERE / ".cache.json"))
    results = await classifier.classify([{"id": str(i), "question": q, "rules": r} for i, (q, r) in enumerate(zip(questions, rules))])
    tally = {"rules": 0, "hybrid": 0, "fixed": 0, "broken": 0}
    for (question, expected), rule, result in zip(cases, rules, results):
        final = result["intent"] or rule
        ok_rules, ok_final = correct(rule, expected), correct(final, expected)
        tally["rules"] += ok_rules
        tally["hybrid"] += ok_final
        tally["fixed"] += ok_final and not ok_rules
        tally["broken"] += ok_rules and not ok_final
        if verbose or not ok_final or ok_rules != ok_final:
            mark = "ok " if ok_final else "XX "
            print(f"{mark}want {str(expected):<24} rules {rule:<24} final {final:<24} "
                  f"top {result['match']:<22} {result['score']:.3f} +{result['margin']:.3f}  {question[:70]}")
    n = len(cases)
    print(f"\nrules alone {tally['rules']}/{n}   rules + embeddings {tally['hybrid']}/{n}   "
          f"(embeddings fixed {tally['fixed']}, broke {tally['broken']})")


if __name__ == "__main__":
    asyncio.run(main("-v" in sys.argv))
