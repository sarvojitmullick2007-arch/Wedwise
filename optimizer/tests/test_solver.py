import unittest
from src.solver import solve_seating


def make_guest(gid, name=None, **kwargs):
    return {
        "id": gid,
        "fullName": name or f"Guest {gid}",
        "requiresWheelchairAccess": False,
        "requiresAccessibleRoute": False,
        "prefersWarmZone": False,
        **kwargs,
    }


def make_table(tid, capacity=4, **kwargs):
    return {
        "id": tid,
        "name": f"Table {tid}",
        "capacity": capacity,
        "isAccessibleZone": False,
        "hasAccessibleRoute": False,
        "isWarmZone": False,
        **kwargs,
    }


class TestSeatingSolver(unittest.TestCase):
    def test_basic_assignment_and_complete_output(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2")],
            "tables": [make_table("t1", 4)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        self.assertEqual(res["metrics"]["seatedGuestCount"], 2)
        self.assertEqual({a["guestId"] for a in res["assignments"]}, {"g1", "g2"})

    def test_table_capacity_respected(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2"), make_guest("g3")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        counts = {}
        for a in res["assignments"]:
            counts[a["tableId"]] = counts.get(a["tableId"], 0) + 1
        self.assertTrue(all(c <= 2 for c in counts.values()))

    def test_must_sit_together(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2"), make_guest("g3")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [{"id": "c1", "type": "MUST_SIT_TOGETHER", "guestIds": ["g1", "g2"]}],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        by_g = {a["guestId"]: a["tableId"] for a in res["assignments"]}
        self.assertEqual(by_g["g1"], by_g["g2"])

    def test_must_not_sit_together(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [{"id": "c1", "type": "MUST_NOT_SIT_TOGETHER", "guestIds": ["g1", "g2"]}],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        by_g = {a["guestId"]: a["tableId"] for a in res["assignments"]}
        self.assertNotEqual(by_g["g1"], by_g["g2"])

    def test_contradictory_hard_constraints_infeasible(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [
                {"id": "c1", "type": "MUST_SIT_TOGETHER", "guestIds": ["g1", "g2"]},
                {"id": "c2", "type": "MUST_NOT_SIT_TOGETHER", "guestIds": ["g1", "g2"]},
            ],
        })
        self.assertEqual(res["status"], "INFEASIBLE")
        self.assertEqual(res["assignments"], [])

    def test_prefer_sit_together(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [{"id": "c1", "type": "PREFER_SIT_TOGETHER", "guestIds": ["g1", "g2"]}],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        by_g = {a["guestId"]: a["tableId"] for a in res["assignments"]}
        self.assertEqual(by_g["g1"], by_g["g2"])
        self.assertEqual(res["metrics"]["softPreferencesSatisfied"], 1)

    def test_prefer_separate(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2")],
            "tables": [make_table("t1", 2), make_table("t2", 2)],
            "constraints": [{"id": "c1", "type": "PREFER_SEPARATE", "guestIds": ["g1", "g2"]}],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        by_g = {a["guestId"]: a["tableId"] for a in res["assignments"]}
        self.assertNotEqual(by_g["g1"], by_g["g2"])
        self.assertEqual(res["metrics"]["softPreferencesSatisfied"], 1)

    def test_warm_zone_preference(self):
        res = solve_seating({
            "guests": [make_guest("g1", prefersWarmZone=True)],
            "tables": [make_table("t1", 2, isWarmZone=False), make_table("t2", 2, isWarmZone=True)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        self.assertEqual(res["assignments"][0]["tableId"], "t2")
        self.assertGreater(res["metrics"]["objectiveScore"], 0)

    def test_wheelchair_accessible_table_eligibility(self):
        res = solve_seating({
            "guests": [make_guest("g1", requiresWheelchairAccess=True)],
            "tables": [make_table("t1", 4, isAccessibleZone=False), make_table("t2", 4, isAccessibleZone=True)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        self.assertEqual(res["assignments"][0]["tableId"], "t2")

    def test_accessible_route_eligibility(self):
        res = solve_seating({
            "guests": [make_guest("g1", requiresAccessibleRoute=True)],
            "tables": [make_table("t1", 4, hasAccessibleRoute=False), make_table("t2", 4, hasAccessibleRoute=True)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "OPTIMAL")
        self.assertEqual(res["assignments"][0]["tableId"], "t2")

    def test_insufficient_capacity_infeasible(self):
        res = solve_seating({
            "guests": [make_guest("g1"), make_guest("g2"), make_guest("g3")],
            "tables": [make_table("t1", 2)],
            "constraints": [],
        })
        self.assertEqual(res["status"], "INFEASIBLE")

    def test_no_placed_tables_infeasible(self):
        res = solve_seating({
            "guests": [make_guest("g1")],
            "tables": [],
            "constraints": [],
        })
        self.assertEqual(res["status"], "INFEASIBLE")

    def test_invalid_input_returns_model_invalid(self):
        res = solve_seating({"guests": "bad", "tables": []})
        self.assertEqual(res["status"], "MODEL_INVALID")


if __name__ == "__main__":
    unittest.main()
