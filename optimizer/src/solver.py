"""CLI entry point for the WedWise OR-Tools CP-SAT seating optimizer."""

import json
import sys
from ortools.sat.python import cp_model

from .input_validator import validate_input
from .constraint_builder import build_seating_model
from .result_formatter import format_result


def solve_seating(data):
    """Run CP-SAT optimization on validated input dict and return result dict."""
    errors = validate_input(data)
    if errors:
        return {
            "status": "MODEL_INVALID",
            "assignments": [],
            "metrics": {
                "guestCount": len(data.get("guests", [])) if isinstance(data, dict) else 0,
                "seatedGuestCount": 0,
                "tablesUsed": 0,
                "unusedTables": len(data.get("tables", [])) if isinstance(data, dict) else 0,
                "totalCapacity": 0,
                "occupiedCapacity": 0,
                "softPreferencesSatisfied": 0,
                "totalSoftPreferences": 0,
                "objectiveScore": 0,
            },
            "warnings": errors,
        }

    guests = data["guests"]
    tables = data["tables"]
    constraints = data.get("constraints", [])
    config = data.get("config", {})
    weights = config.get("weights")
    time_limit = float(config.get("maxTimeSeconds", 10.0))

    if len(guests) == 0:
        return {
            "status": "OPTIMAL",
            "assignments": [],
            "metrics": {
                "guestCount": 0,
                "seatedGuestCount": 0,
                "tablesUsed": 0,
                "unusedTables": len(tables),
                "totalCapacity": sum(int(t.get("capacity", 0)) for t in tables),
                "occupiedCapacity": 0,
                "softPreferencesSatisfied": 0,
                "totalSoftPreferences": 0,
                "objectiveScore": 0,
            },
            "warnings": ["No eligible guests to seat."],
        }

    if len(tables) == 0:
        return {
            "status": "INFEASIBLE",
            "assignments": [],
            "metrics": {
                "guestCount": len(guests),
                "seatedGuestCount": 0,
                "tablesUsed": 0,
                "unusedTables": 0,
                "totalCapacity": 0,
                "occupiedCapacity": 0,
                "softPreferencesSatisfied": 0,
                "totalSoftPreferences": 0,
                "objectiveScore": 0,
            },
            "warnings": ["No placed tables available for seating."],
        }

    model, x_vars, soft_records = build_seating_model(guests, tables, constraints, weights=weights)

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = time_limit
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = int(config.get("randomSeed", 42))

    status_code = solver.Solve(model)
    return format_result(status_code, solver, guests, tables, x_vars, soft_records)


def main():
    try:
        raw = sys.stdin.read()
        data = json.loads(raw)
        result = solve_seating(data)
        sys.stdout.write(json.dumps(result))
        sys.stdout.flush()
    except Exception as exc:
        sys.stderr.write(f"Optimizer error: {exc}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
