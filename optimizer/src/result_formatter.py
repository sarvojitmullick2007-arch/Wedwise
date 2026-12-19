"""Format CP-SAT solver output into the structured JSON contract."""

from ortools.sat.python import cp_model

STATUS_MAP = {
    cp_model.OPTIMAL: "OPTIMAL",
    cp_model.FEASIBLE: "FEASIBLE",
    cp_model.INFEASIBLE: "INFEASIBLE",
    cp_model.MODEL_INVALID: "MODEL_INVALID",
    cp_model.UNKNOWN: "UNKNOWN",
}


def format_result(status_code, solver, guests, tables, x_vars, soft_records, warnings=None):
    """Build the JSON-serializable optimization result dictionary."""
    status = STATUS_MAP.get(status_code, "UNKNOWN")
    warnings = list(warnings or [])

    if status not in ("OPTIMAL", "FEASIBLE"):
        return {
            "status": status,
            "assignments": [],
            "metrics": {
                "guestCount": len(guests),
                "seatedGuestCount": 0,
                "tablesUsed": 0,
                "unusedTables": len(tables),
                "totalCapacity": sum(int(t.get("capacity", 0)) for t in tables),
                "occupiedCapacity": 0,
                "softPreferencesSatisfied": 0,
                "totalSoftPreferences": len(soft_records),
                "objectiveScore": 0,
            },
            "warnings": warnings,
        }

    assignments = []
    used_table_ids = set()
    for gi, g in enumerate(guests):
        for ti, t in enumerate(tables):
            var = x_vars.get((gi, ti))
            if var is not None and solver.Value(var) == 1:
                used_table_ids.add(t["id"])
                assignments.append({
                    "guestId": g["id"],
                    "guestName": g.get("fullName", ""),
                    "tableId": t["id"],
                    "tableName": t.get("name", ""),
                })
                break

    soft_satisfied = sum(1 for rec in soft_records if solver.Value(rec["var"]) == 1)
    total_capacity = sum(int(t.get("capacity", 0)) for t in tables)

    return {
        "status": status,
        "assignments": assignments,
        "metrics": {
            "guestCount": len(guests),
            "seatedGuestCount": len(assignments),
            "tablesUsed": len(used_table_ids),
            "unusedTables": len(tables) - len(used_table_ids),
            "totalCapacity": total_capacity,
            "occupiedCapacity": len(assignments),
            "softPreferencesSatisfied": soft_satisfied,
            "totalSoftPreferences": len(soft_records),
            "objectiveScore": int(round(solver.ObjectiveValue())) if soft_records or any(g.get("prefersWarmZone") for g in guests) else 0,
        },
        "warnings": warnings,
    }
