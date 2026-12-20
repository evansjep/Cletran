"""Structural checks, not evidence of commercial or runtime acceptance."""
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]
# In Git checkouts inspect only tracked repository files, never .git metadata.
# The fallback supports review of an exported candidate before Git upload.
if (root / '.git').exists():
    names = subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z'])
    paths = [root / n.decode('utf-8') for n in names.split(b'\0') if n]
else:
    paths = [p for p in root.rglob('*') if p.is_file() and '.git' not in p.relative_to(root).parts]
docs = sorted(p for p in paths if re.match(r'CLT-\d{3}\.md$', p.name) and p.suffix == '.md'
              and p.relative_to(root).parts[0] == 'docs')
ids = [int(re.search(r'CLT-(\d+)', p.name).group(1)) for p in docs]
assert sorted(ids) == list(range(1, 24)), f'Expected one document per CLT id, got {ids}'
required = ('## Purpose and scope', '## Verified findings and evidence',
            '## Architectural decisions and proposed decisions', '## Requirements and controls',
            '## Risk and remediation', '## Acceptance criteria', '## References',
            '## Revision history', '| Authority |', '| Dependencies |')
for p in docs:
    s = p.read_text(encoding='utf-8')
    assert all(k in s for k in required), f'Missing section {p}'
    assert len(s.split()) >= 180, f'Thin document {p}'
readme = (root/'README.md').read_text(encoding='utf-8')
for p in docs:
    assert p.relative_to(root).as_posix() in readme, f'Unindexed {p}'
md = [p for p in paths if p.suffix == '.md']
links = 0
for p in md:
    for target in re.findall(r'\]\(([^)]+)\)', p.read_text(encoding='utf-8')):
        if '://' in target or target.startswith('#'):
            continue
        target = target.split('#', 1)[0]
        assert (p.parent/target).exists(), f'Broken link {p}: {target}'
        links += 1
for p in paths:
    assert p.is_file(), f'Missing tracked file {p}'
    relative = p.relative_to(root)
    allowed_preview = relative.parts[0] == 'design-preview' and p.suffix in ('.html','.mjs','.css','.svg','.woff','.webp','.md')
    allowed_design_test = relative.parts[0] == 'scripts' and p.name == 'validate_design.mjs'
    assert p.suffix in ('.md', '.py', '.yml') or allowed_preview or allowed_design_test, f'Unexpected file {p}'
    assert not re.search(r'(?i)(private-annex|catalogue\.csv|finance-model|\.env|\.pem|\.key)$',p.name),f'Restricted filename {p}'
for p in [root/'AGENTS.md',root/'SECURITY.md',root/'CONTRIBUTING.md',root/'CODE_OF_CONDUCT.md']:
    assert p in paths
design_docs = sorted(p for p in paths if re.match(r'CLT-DES-\d{3}\.md$',p.name))
if design_docs:
    assert [int(p.stem[-3:]) for p in design_docs] == list(range(1,18)), 'Missing design documents'
    for p in design_docs:
        assert len(p.read_text().split()) >= 130, f'Thin design document {p}'
        assert all(x in p.read_text() for x in ('## Implementation','## Acceptance','## Status')), f'Incomplete design specification {p}'
    assert len([p for p in paths if p.parent.name == 'brand' and re.match(r'0[1-6]-.*\.svg$',p.name)]) == 6
    print(f'PASS: {len(design_docs)} design specifications; six vector directions.')
print(f'PASS: {len(docs)} canonical documents; {len(md)} markdown files; {links} local links; {len(paths)} scoped files.')
print('Checks are structural only: independent review, source/market qualification, deployment and runtime tests not performed.')
