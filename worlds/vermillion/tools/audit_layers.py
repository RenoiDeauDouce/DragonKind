#!/usr/bin/env python3
"""Audit de cohérence des couches 1 à 9 de Vermillion.

Rejoue mécaniquement les contrôles de l'audit (consistency-report.json) :
noms, géographie, peuples et chronologie. Sortie : une ligne par échec,
code de retour 1 s'il en reste au moins un.

Usage : python3 worlds/vermillion/tools/audit_layers.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAYERS = [
    "01-geography", "02-resources", "03-peoples", "04-politics",
    "05-government", "06-economy", "07-military", "08-culture",
    "09-technology",
]
# Les couches 10 à 14 ne sont lues que pour les artefacts de renommage.
OTHER = ["10-history", "11-tensions", "12-npcs",
         "13-secrets", "14-dragon-quests", "knowledge-map", "names"]

# Noms abandonnés lors des refontes du lexique (7cafd84, 32c478f, 8d638e5, 1408917).
OBSOLETE_NAMES = [
    "Compagnie de Kessar", "Dit de Volnar", "Ildre", "Velmanais", "Volnarais",
    "Estrans", "Givrefeu", "Givrin", "Kessar-Haute", "Hautroc", "Mille Piliers",
    "Pilotes d'Ildre", "Pilotie", "Marégens", "Lacustres", "Hauts-Riviens",
    "Souffleterre", "Pont-Mère", "Setar-Pont", "République de Miellane",
    "Marches de la République", "Téphra", "Tephra", "Nimbe", "Nimbus",
    "Hadal", "Sérac", "Serac", "les Écumes",
]
# Abstractions retirées par names.json : elles ne doivent plus servir de noms propres.
REMOVED_ABSTRACTIONS = ["le Dû", "le Compte", "la Mesure", "les Deux Sens",
                        "l'Astre prêteur", "le Giron", "le Chœur"]
# Polités dissoutes dans la République de Deux-Rives : interdites comme acteurs.
DISSOLVED_POLITIES = [r"\(Trois Maisons", r"Trois Maisons \d", r"^Trois Maisons :",
                      r"\(le Comptoir, Ambre\)", r"^Ambre :"]
# Accords cassés par les renommages mécaniques (pluriel ou féminin hérités).
GRAMMAR_ARTIFACTS = [
    r"\bla le\b", r"\bla la\b", r"\bles Guilde\b", r"\bdes Guilde\b",
    r"Guilde des Courants (sont|ont|perdent|retirent|ne sont|savent|doivent)\b",
    r"Parlement (trouvent|sont|ont|savent)\b", r"Hyldre et leurs\b",
    r"Hyldre sont\b", r"Tout Hyldres\b", r"Hautes-Vallées les méprisent",
    r"\bdes Dit\b",
]
# Noms d'espèces de dragons pris pour des noms communs par le renommage.
LOWERCASE_KINDS = r"\b(kulns?|tesks?|immels?|vasks?|alves?)\b"


def load(name):
    return json.loads((ROOT / f"{name}.json").read_text(encoding="utf-8"))


def strings(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from strings(v, f"{path}.{k}" if path else k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from strings(v, f"{path}[{i}]")
    elif isinstance(obj, str):
        yield path, obj


def main():
    failures = []

    def fail(check, where, msg):
        failures.append(f"[{check}] {where} : {msg}")

    data = {n: load(n) for n in LAYERS + OTHER}

    # 1. Le fichier complet reprend chaque couche à l'identique.
    bundle = load("world-complete")
    for n in data:
        if bundle.get(n) != data[n]:
            fail("bundle", "world-complete.json", f"{n} n'est pas synchronisé")

    # 2. Noms : noms abandonnés, abstractions retirées, polités dissoutes.
    for n in LAYERS:
        for path, s in strings(data[n]):
            for old in OBSOLETE_NAMES:
                if re.search(rf"(?<![\w-]){re.escape(old)}(?![\w-])", s):
                    fail("noms", f"{n} {path}", f"nom abandonné « {old} »")
            for ab in REMOVED_ABSTRACTIONS:
                if ab in s:
                    fail("noms", f"{n} {path}", f"abstraction retirée « {ab} »")
            for pat in DISSOLVED_POLITIES:
                if re.search(pat, s):
                    fail("noms", f"{n} {path}", f"polité dissoute ({pat})")
    for n in LAYERS + OTHER:
        if n == "names":
            continue
        for path, s in strings(data[n]):
            for pat in GRAMMAR_ARTIFACTS:
                if re.search(pat, s):
                    fail("accords", f"{n} {path}", f"artefact de renommage ({pat})")
            if re.search(LOWERCASE_KINDS, s):
                fail("noms", f"{n} {path}", "espèce de dragon prise pour un nom commun")

    names = data["names"]
    # Surnoms : names.json et la couche 3 disent la même chose.
    l3_nick = {p["name"]: p.get("outsider_nickname") for p in data["03-peoples"]["peoples"]}
    for root in names["roots"]:
        people = root["people"].replace("les ", "")
        if people in l3_nick and l3_nick[people] != root["nickname"]:
            fail("noms", f"names roots {people}",
                 f"surnom « {root['nickname']} » contre « {l3_nick[people]} » en couche 3")
    for fr, _en, nick in names["peoples_and_species"]:
        if fr in l3_nick and nick and l3_nick[fr] != nick:
            fail("noms", f"names peoples_and_species {fr}", f"surnom « {nick} » contre « {l3_nick[fr]} »")
    # Branches de langue : mêmes noms dans le moteur et en couche 3.
    l3_branches = {b["name"].replace("Branche ", "") for b in data["03-peoples"]["languages"]["branches"]}
    for b in names["engine"]["branches"]:
        if b not in l3_branches:
            fail("noms", "names engine.branches", f"branche « {b} » absente de la couche 3 {sorted(l3_branches)}")
    # Les noms français et anglais d'une même entrée concordent.
    for fr, en, _why in names["named_abstractions"]["kept"]:
        if any((city in fr) != (city in en) for city in ("Miellane", "Deux-Rives")):
            fail("noms", "names named_abstractions", f"« {fr} » contre « {en} »")
    kinds = {k[0] for k in names["dragon_kinds"]}
    for k in data["08-culture"]["dragon_kinds"]:
        if k["name_fr"] not in kinds or k["name_en"] != k["name_fr"]:
            fail("noms", "08-culture dragon_kinds", f"{k['name_fr']} / {k['name_en']}")
    # Une institution ne peut pas être sa propre faction interne.
    for p in data["04-politics"]["major_powers"]:
        for f in p.get("internal_factions", []):
            if f["name"] == p["entity_name"]:
                fail("noms", "04-politics", f"« {f['name']} » est faction interne d'elle-même")

    # 3. Identifiants des entités.
    pol = data["04-politics"]
    ids = [p["entity_id"] for p in pol["major_powers"] + pol["free_lands"]]
    # Une entité peut avoir plusieurs entrées seulement si chacune précise sa portée.
    gov = [(e["entity_id"], e.get("scope")) for e in data["05-government"]["entities"]]
    for key in set(gov):
        if gov.count(key) > 1:
            fail("identifiants", "05-government", f"entité « {key[0]} » décrite {gov.count(key)} fois sans portée distincte")
    for n in ("05-government", "06-economy", "07-military"):
        for path, s in strings(data[n]):
            if path.endswith((".entity_id", ".entity", ".toward")) and s not in ids:
                fail("identifiants", f"{n} {path}", f"« {s} » inconnu")
    for path, s in strings(pol):
        if path.endswith(".toward") and s not in ids:
            fail("identifiants", f"04-politics {path}", f"« {s} » inconnu")

    # 4. Géographie : dragons vivants, routes et passages.
    living = [d for d in names["dragon_individuals"] if "mort" not in d[2]]
    if len(living) != 7:
        fail("géographie", "names", f"{len(living)} dragons vivants au lieu de sept")
    geo = json.dumps(data["01-geography"], ensure_ascii=False)
    passes = [kp["name"] for c in data["01-geography"]["continents"]
              for m in c["mountain_ranges"] for kp in m.get("key_passes", [])]
    for path, s in strings(data["06-economy"]):
        for m in re.findall(r"par les (Marches [^,.;]+?) et", s):
            if not any(m in p for p in passes):
                fail("géographie", f"06-economy {path}", f"passage « {m} » absent de la couche 1")
    north = next(r for r in data["06-economy"]["trade_routes"] if r["name"] == "Route du nord")
    if "Haut-Fond du Nord" not in " ".join(north["path"]):
        fail("géographie", "06-economy Route du nord", "ne passe pas par le Haut-Fond du Nord, seul accès nord de Hyldre (couche 1)")
    if "Haut-Fond du Nord" not in geo:
        fail("géographie", "01-geography", "Haut-Fond du Nord absent")

    # 5. Peuples : totaux et rattachements.
    l3 = data["03-peoples"]

    def millions(s):
        return float(re.match(r"([\d,]+)", s).group(1).replace(",", "."))

    total = sum(millions(p["population"]) for p in l3["peoples"]) + \
        sum(millions(p["population"]) for p in l3["minor_populations"])
    if abs(total - 32) > 0.05:
        fail("peuples", "03-peoples", f"total {total} M au lieu de 32 M")
    velmes = next(p for p in l3["peoples"] if p["name"] == "Velmes")
    sub = sum(millions(s["population"]) for s in velmes["subgroups"])
    if abs(sub - millions(velmes["population"])) > 0.05:
        fail("peuples", "03-peoples Velmes", f"sous-groupes {sub} M contre {velmes['population']}")
    deleg = {d["people"]: d["name"].replace("Délégation ", "").replace("des ", "").replace("du ", "")
             for d in pol["major_powers"][1]["delegations"]}
    for s in velmes["subgroups"]:
        region = deleg.get(s["name"], "")
        if region and region not in s["region"]:
            fail("peuples", f"03-peoples {s['name']}", f"région « {s['region']} » sans « {region} » (couche 4)")
    for c in data["08-culture"]["civilizations"]:
        seen = set()
        for u in c.get("usages", []):
            if u["name"] in seen:
                fail("peuples", f"08-culture {c['name']}", f"usage « {u['name']} » en double")
            seen.add(u["name"])

    # 6. Couche 9 : test de visibilité et dragons.
    verdicts = {"visible", "visible par un détail", "invisible"}
    l9 = data["09-technology"]
    for pole in l9["technology_by_pole"]:
        for group in pole["groups"]:
            for t in group["techniques"]:
                if t.get("verdict") not in verdicts:
                    fail("visibilité", f"09-technology {group['who']}", f"« {t['technique']} » sans verdict valide")
                if not t.get("player_sees"):
                    fail("visibilité", f"09-technology {group['who']}", f"« {t['technique']} » sans scène")
        if "grey_stone" in pole and pole["grey_stone"].get("verdict") not in verdicts:
            fail("visibilité", "09-technology grey_stone", "sans verdict valide")
    l9_living = sum(d["count"] for d in l9["true_dragons"]["distribution"])
    if l9_living != len(data["12-npcs"]["true_dragons"]):
        fail("géographie", "09-technology true_dragons", f"{l9_living} dragons vivants contre {len(data['12-npcs']['true_dragons'])} en couche 12")
    kinds_l12 = sorted(d["kind"] for d in data["12-npcs"]["true_dragons"])
    kinds_l9 = sorted(d["kind"] for d in l9["true_dragons"]["distribution"] for _ in range(d["count"]))
    if kinds_l9 != kinds_l12:
        fail("géographie", "09-technology true_dragons", "espèces discordantes avec la couche 12")

    # 7. Chronologie : chaque « il y a N ans » tombe sur une année de la couche 10.
    hist = data["10-history"]
    now = hist["calendar"]["currentDate"]["year"]
    years = set()
    for era in hist["eras"]:
        for e in era.get("key_events", []):
            m = re.match(r"(?:vers )?(\d+)", str(e["year"]))
            if m:
                years.add(int(m.group(1)))
    for p in pol["recent_territorial_changes"]:
        if now - p["years_ago"] not in years:
            fail("chronologie", "04-politics recent_territorial_changes",
                 f"{p['event']} ({now - p['years_ago']}) absent de la couche 10")
    for w in data["07-military"]["recent_wars"]:
        if now - w["years_ago"] not in years:
            fail("chronologie", f"07-military {w['name']}", f"{now - w['years_ago']} absent de la couche 10")
    for alt in hist["calendar"]["yearEpochs"]["alternative"]:
        y0 = int(re.search(r"\((\d+)\)", alt["year0Event"]).group(1))
        if now - y0 != alt["currentYear"]:
            fail("chronologie", f"10-history {alt['name']}", "année courante fausse")
    comptoir_origin = pol["major_powers"][0]["origin"]
    for alt in hist["calendar"]["yearEpochs"]["alternative"]:
        if alt["used_by"] == "Le Comptoir" and "Fondation" in alt["year0Event"] \
                and "plus de deux siècles" in comptoir_origin:
            fail("chronologie", "10-history an du Comptoir",
                 "le Comptoir a plus de deux siècles (couche 4) : 1202 n'est pas sa fondation")
    for f in pol["major_powers"][0]["internal_factions"]:
        if "Absorbée en 1227" in f["description"]:
            fail("chronologie", "04-politics", f"« {f['name']} » absorbée en 1227, alors que 1227 est la soumission des seigneuries")
    for path, s in strings(data["05-government"]):
        if re.search(r"\bou se vend", s) and "Part" in s and "invendables" in json.dumps(pol, ensure_ascii=False):
            fail("noms", f"05-government {path}", "Parts vendables, contre « héréditaires et invendables » en couche 4")

    for line in failures:
        print(line)
    print(f"\n{len(failures)} échec(s).")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
