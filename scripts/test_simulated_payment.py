import hashlib
import hmac
import json
import unittest
from integrations.simulated_payment import verify_event

class EventTests(unittest.TestCase):
    def setUp(self):
        self.key = b"synthetic-unit-test-only"
        self.data = {"event_key":"demo-1","reference":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","outcome":"success","amount_minor":500000,"currency":"NGN"}
    def signed(self, raw):
        return hmac.new(self.key, raw, hashlib.sha256).hexdigest()
    def verify(self, raw):
        return verify_event(raw,self.signed(raw),self.key)
    def test_valid(self):
        self.assertEqual(self.verify(json.dumps(self.data).encode()),self.data)
    def test_bad_signature(self):
        with self.assertRaises(ValueError): verify_event(json.dumps(self.data).encode(),"bad",self.key)
    def test_tamper(self):
        raw=json.dumps(self.data).encode()
        with self.assertRaises(ValueError): verify_event(raw.replace(b"500000",b"500001"),self.signed(raw),self.key)
    def test_invalid_amount(self):
        for value in (True,-1,1.5,0):
            with self.subTest(value=value),self.assertRaises(ValueError): self.verify(json.dumps(dict(self.data,amount_minor=value)).encode())
    def test_unknown_currency(self):
        with self.assertRaises(ValueError): self.verify(json.dumps(dict(self.data,currency="USD")).encode())
    def test_duplicate_field(self):
        raw=json.dumps(self.data).replace('"amount_minor":','"amount_minor": 1, "amount_minor":').encode()
        with self.assertRaises(ValueError): self.verify(raw)
    def test_unknown_fields(self):
        with self.assertRaises(ValueError): self.verify(json.dumps(dict(self.data,untrusted_total=1)).encode())
if __name__=="__main__": unittest.main()
