import unittest
from rehearse_catalogue_recovery import LOCAL_DSN, local_dsn, checksum

class RecoveryBoundary(unittest.TestCase):
    def test_exact_loopback_only(self):
        self.assertEqual(local_dsn(LOCAL_DSN), LOCAL_DSN)

    def test_reject_other_targets(self):
        for target in ("", "postgresql://postgres@db.example.com:5432/postgres",
                       LOCAL_DSN + "?sslmode=require", LOCAL_DSN.replace("127.0.0.1", "localhost")):
            with self.subTest(target=target), self.assertRaises(ValueError):
                local_dsn(target)

    def test_content_drift_detected(self):
        self.assertNotEqual(checksum(b"synthetic\n"), checksum(b"modified\n"))
