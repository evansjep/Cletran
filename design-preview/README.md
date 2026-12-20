# Cletran design review prototype

Open on a local machine with Python 3; from the repository root run:

    python3 -m http.server 8765 --bind 127.0.0.1

Visit http://127.0.0.1:8765/design-preview/ in a browser. The ES modules need a local HTTP server, not a file:// URL. Stop with Ctrl+C. No npm install, account, payment, database, tracking or network service is needed. All assets are supplied locally. Reloading clears all demo selections; no personal data should be entered. The admin route is a read-only synthetic design specimen, not an access-control boundary. Only concept media and fabricated example records are present.

Routes: home, shop, product/p-charger, device, compare, cart, checkout, order, account, business, trust, support, admin, brand, components. Use the visible links or the URL hash. The header/footer and component gallery are shared. Colour and mark are reversible provisional defaults. Real product imagery, catalog data, rights, compatibility evidence, taxes, delivery, warranty, auth, checkout and operational services require independent gates.

Run `node --test scripts/validate_design.mjs` from root. Browser suite: install pinned Playwright 1.62.0 in an isolated Python virtual environment, provide an installed Chrome/Chromium via CLETRAN_CHROME if needed, then while the local server runs execute `python scripts/test_preview.py`. Evidence is written to CLETRAN_EVIDENCE_DIR (default /tmp/cletran-preview-evidence). The local prototype is not a deployment, second production storefront, or approved permanent platform architecture.
