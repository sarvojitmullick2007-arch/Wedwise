"""Input validation for the WedWise CP-SAT seating optimizer."""


def validate_input(data):
    """Validate structured JSON input from Node.js. Returns list of error strings."""
    errors = []
    if not isinstance(data, dict):
        return ["Input payload must be a JSON object."]

    guests = data.get("guests")
    tables = data.get("tables")
    constraints = data.get("constraints", [])

    if not isinstance(guests, list):
        errors.append("'guests' must be a list.")
    if not isinstance(tables, list):
        errors.append("'tables' must be a list.")
    if not isinstance(constraints, list):
        errors.append("'constraints' must be a list.")

    if errors:
        return errors

    guest_ids = {g.get("id") for g in guests if isinstance(g, dict) and g.get("id")}
    table_ids = {t.get("id") for t in tables if isinstance(t, dict) and t.get("id")}

    if len(guest_ids) != len(guests):
        errors.append("Every guest must have a unique non-empty 'id'.")
    if len(table_ids) != len(tables):
        errors.append("Every table must have a unique non-empty 'id'.")

    for t in tables:
        cap = t.get("capacity", 0)
        if not isinstance(cap, int) or cap < 0:
            errors.append(f"Table '{t.get('name', t.get('id'))}' has invalid capacity: {cap}.")

    for c in constraints:
        ctype = c.get("type")
        if ctype not in {
            "MUST_SIT_TOGETHER",
            "MUST_NOT_SIT_TOGETHER",
            "PREFER_SIT_TOGETHER",
            "PREFER_SEPARATE",
        }:
            errors.append(f"Unsupported constraint type: {ctype}")

    return errors
