import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cat = json.load(open(root / "src/config/catalog.json", encoding="utf-8"))
q = lambda s: "'" + s.replace("'", "''") + "'"
out = ["-- GERADO por scripts/gen_seed.py a partir de src/config/catalog.json\n"]
for slug, data in cat.items():
    for ci, c in enumerate(data["categories"]):
        out.append(f"insert into service_categories (establishment_id,name,sort_order) select id,{q(c['name'])},{ci} from establishments where slug={q(slug)};")
        for si, s in enumerate(c["services"]):
            out.append(
              "insert into services (establishment_id,category_id,name,description,duration_minutes,price_cents,price_is_from,is_combo,duration_is_sum,sort_order) "
              f"select e.id,c.id,{q(s['name'])},{q(s.get('desc') or s.get('note') or '')},{s['min']},{int(round(s['price']*100))},{str(bool(s.get('from'))).lower()},{str(bool(s.get('combo'))).lower()},{str(bool(s.get('sum'))).lower()},{si} "
              f"from establishments e join service_categories c on c.establishment_id=e.id where e.slug={q(slug)} and c.name={q(c['name'])};")
(root / "supabase/seed_services.sql").write_text("\n".join(out) + "\n", encoding="utf-8")
