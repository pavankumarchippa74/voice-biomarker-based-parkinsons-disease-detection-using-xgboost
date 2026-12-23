"""Export trusted XGBoost binary classifiers and their scalers for the demo."""
import json
from pathlib import Path
import joblib

root = Path(__file__).resolve().parents[1]
source = root / "app/ml_models"
out = root / "docs"
out.mkdir(exist_ok=True)

def compact(node):
    if "leaf" in node:
        return node["leaf"]
    parts = {n["nodeid"]: compact(n) for n in node["children"]}
    return [int(node["split"][1:]),node["split_condition"],parts[node["yes"]],parts[node["no"]]]

for name, model, scaler in [("audio","audio_xgb","audio_scaler"),("values","xgb_model","scaler")]:
    b = joblib.load(source / (model+".pkl")).get_booster()
    s = joblib.load(source / (scaler+".pkl"))
    conf = json.loads(b.save_config())["learner"]
    assert conf["objective"]["name"] == "binary:logistic"
    data = dict(mean=s.mean_.tolist(),scale=s.scale_.tolist(),
        base=float(conf["learner_model_param"]["base_score"]),
        trees=[compact(json.loads(t)) for t in b.get_dump(dump_format="json")])
    if name=="values":
        data["fields"]=(source/"values_features.txt").read_text().splitlines()
    (out/(name+".json")).write_text(json.dumps(data,separators=(",",":")))
