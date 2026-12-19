"""CP-SAT model and constraint builder for WedWise seating optimization."""

from ortools.sat.python import cp_model

DEFAULT_WEIGHTS = {
    "PREFER_SIT_TOGETHER": 10,
    "PREFER_SEPARATE": 10,
    "WARM_ZONE": 5,
}


def build_seating_model(guests, tables, constraints, weights=None):
    """Build and return (model, x_vars, soft_records) for CP-SAT."""
    w = {**DEFAULT_WEIGHTS, **(weights or {})}
    model = cp_model.CpModel()

    # x[(g_idx, t_idx)] = 1 iff guest g_idx is assigned to table t_idx
    x = {}
    for gi, g in enumerate(guests):
        req_wheelchair = bool(g.get("requiresWheelchairAccess", False))
        req_route = bool(g.get("requiresAccessibleRoute", False))
        for ti, t in enumerate(tables):
            if req_wheelchair and not t.get("isAccessibleZone", False):
                continue
            if req_route and not t.get("hasAccessibleRoute", False):
                continue
            x[(gi, ti)] = model.NewBoolVar(f"x_{gi}_{ti}")

    # 1. Each guest assigned to exactly one eligible table
    for gi in range(len(guests)):
        eligible_vars = [x[(gi, ti)] for ti in range(len(tables)) if (gi, ti) in x]
        if not eligible_vars:
            # Force infeasible if a guest has zero eligible tables
            model.Add(model.NewConstant(0) == 1)
        else:
            model.Add(sum(eligible_vars) == 1)

    # 2. Table capacity constraints
    for ti, t in enumerate(tables):
        cap = int(t.get("capacity", 0))
        table_vars = [x[(gi, ti)] for gi in range(len(guests)) if (gi, ti) in x]
        if table_vars:
            model.Add(sum(table_vars) <= cap)

    guest_idx_by_id = {g["id"]: i for i, g in enumerate(guests)}

    # 3. Hard & Soft constraints
    objective_terms = []
    soft_records = []

    for ci, c in enumerate(constraints):
        ctype = c.get("type")
        member_indices = [
            guest_idx_by_id[gid]
            for gid in c.get("guestIds", [])
            if gid in guest_idx_by_id
        ]
        if len(member_indices) < 2:
            continue

        if ctype == "MUST_SIT_TOGETHER":
            g0 = member_indices[0]
            for gk in member_indices[1:]:
                for ti in range(len(tables)):
                    v0 = x.get((g0, ti))
                    vk = x.get((gk, ti))
                    if v0 is not None and vk is not None:
                        model.Add(v0 == vk)
                    elif v0 is not None:
                        model.Add(v0 == 0)
                    elif vk is not None:
                        model.Add(vk == 0)

        elif ctype == "MUST_NOT_SIT_TOGETHER":
            for i in range(len(member_indices)):
                for j in range(i + 1, len(member_indices)):
                    ga, gb = member_indices[i], member_indices[j]
                    for ti in range(len(tables)):
                        va = x.get((ga, ti))
                        vb = x.get((gb, ti))
                        if va is not None and vb is not None:
                            model.Add(va + vb <= 1)

        elif ctype == "PREFER_SIT_TOGETHER":
            # Reward if all members sit at the same table
            same_table_vars = []
            for ti in range(len(tables)):
                mvars = [x.get((gm, ti)) for gm in member_indices]
                if all(v is not None for v in mvars):
                    all_at_t = model.NewBoolVar(f"pref_tog_{ci}_{ti}")
                    for v in mvars:
                        model.Add(all_at_t <= v)
                    model.Add(all_at_t >= sum(mvars) - len(mvars) + 1)
                    same_table_vars.append(all_at_t)
            if same_table_vars:
                satisfied = model.NewBoolVar(f"pref_tog_sat_{ci}")
                model.Add(satisfied == sum(same_table_vars))
                objective_terms.append(int(w["PREFER_SIT_TOGETHER"]) * satisfied)
                soft_records.append({"id": c.get("id"), "name": c.get("name"), "type": ctype, "var": satisfied})

        elif ctype == "PREFER_SEPARATE":
            # Penalize each pair sharing a table (equivalently reward separation)
            pair_sep_vars = []
            for i in range(len(member_indices)):
                for j in range(i + 1, len(member_indices)):
                    ga, gb = member_indices[i], member_indices[j]
                    same_at = []
                    for ti in range(len(tables)):
                        va, vb = x.get((ga, ti)), x.get((gb, ti))
                        if va is not None and vb is not None:
                            both = model.NewBoolVar(f"pref_sep_same_{ci}_{i}_{j}_{ti}")
                            model.Add(both <= va)
                            model.Add(both <= vb)
                            model.Add(both >= va + vb - 1)
                            same_at.append(both)
                    separated = model.NewBoolVar(f"pref_sep_{ci}_{i}_{j}")
                    if same_at:
                        model.Add(separated + sum(same_at) == 1)
                    else:
                        model.Add(separated == 1)
                    pair_sep_vars.append(separated)
            if pair_sep_vars:
                all_sep = model.NewBoolVar(f"pref_sep_sat_{ci}")
                for sv in pair_sep_vars:
                    model.Add(all_sep <= sv)
                model.Add(all_sep >= sum(pair_sep_vars) - len(pair_sep_vars) + 1)
                objective_terms.append(int(w["PREFER_SEPARATE"]) * all_sep)
                soft_records.append({"id": c.get("id"), "name": c.get("name"), "type": ctype, "var": all_sep})

    # 4. Warm zone soft preferences
    warm_weight = int(w["WARM_ZONE"])
    if warm_weight > 0:
        for gi, g in enumerate(guests):
            if g.get("prefersWarmZone"):
                for ti, t in enumerate(tables):
                    if t.get("isWarmZone") and (gi, ti) in x:
                        objective_terms.append(warm_weight * x[(gi, ti)])

    if objective_terms:
        model.Maximize(sum(objective_terms))

    return model, x, soft_records
