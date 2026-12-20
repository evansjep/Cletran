import json
import unittest
from check_database_lint import BASELINE, inspect


def response(records):
    return "Linting schema: clt\n" + json.dumps(records, indent=2) + "\n"


def issue(key):
    function, level, state, message = key
    return {"function": function, "issues": [{"level": level, "sqlState": state, "message": message}]}


class LintGate(unittest.TestCase):
    def test_baseline(self):
        self.assertEqual(inspect(response([issue(x) for x in BASELINE])), BASELINE)

    def test_clean(self):
        self.assertEqual(inspect("Linting schema: clt\nNo schema errors found\n"), set())

    def test_new_error(self):
        with self.assertRaises(ValueError):
            inspect(response([issue(("clt.new", "error", "42883", "unexpected"))]))

    def test_same_function_changed_diagnostic(self):
        with self.assertRaises(ValueError):
            inspect(response([issue(("clt.cancel_order", "error", "42501", "different"))]))

    def test_duplicate(self):
        a = issue(next(iter(BASELINE)))
        with self.assertRaises(ValueError):
            inspect(response([a, a]))

    def test_unrecognized(self):
        with self.assertRaises(ValueError):
            inspect("CLI output unavailable")

    def test_malformed(self):
        with self.assertRaises(ValueError):
            inspect(response([{"function": "clt.cancel_order", "issues": []}]))
