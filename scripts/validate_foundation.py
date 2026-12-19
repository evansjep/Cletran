"""Structural checks, not evidence of commercial or runtime acceptance."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
docs = sorted(root.glob('docs/**/CLT-*.md'))
ids = [int(re.search(r'CLT-(\d+)', p.name).group(1)) for p in docs]
assert sorted(ids) == list(range(1, 24)), f'Expected one document per CLT id, got {ids}'
required = ('## Purpose and scope', '## Verified findings and evidence',
            '## Architectural decisions and proposed decisions', '## Requirements and controls',
            '## Risk and remediation', '## Acceptance criteria', '## References',
            '## Revision history', '| Authority |', '| Dependencies |')
for p in docs:
    s = p.read_text()
    assert all(k in s for k in required), f'Missing section {p}'
    assert len(s.split()) >= 180, f'Thin document {p}'
readme = (root/'README.md').read_text()
for p in docs:
    assert p.relative_to(root).as_posix() in readme, f'Unindexed {p}'
md = list(root.rglob('*.md'))
links = 0
for p in md:
    for target in re.findall(r'\]\(([^)]+)\)', p.read_text()):
        if '://' in target or target.startswith('#'):
            continue
        target = target.split('#', 1)[0]
        assert (p.parent/target).exists(), f'Broken link {p}: {target}'
        links += 1
# Only allowed file types and explicit scope; no actual private annex, credentials or runtime files.
for p in root.rglob('*'):
    if p.is_file():
        assert p.suffix in ('.md', '.py', '.yml'), f'Unexpected file {p}'
        assert not re.search(r'(?i)(private-annex|catalogue\.csv|finance-model|\.env|\.pem|\.key)$',p.name),f'Restricted filename {p}'
for p in [root/'AGENTS.md',root/'SECURITY.md',root/'CONTRIBUTING.md',root/'CODE_OF_CONDUCT.md']:
    assert p.exists()
print(f'PASS: {len(docs)} canonical documents; {len(md)} markdown files; {links} local links; expected scope.')
print('Checks are structural only: independent review, source/market qualification, deployment and runtime tests not performed.')
