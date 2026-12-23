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
    paths = [p for p in root.rglob('*') if p.is_file() and not p.name.startswith('.env.') and p.name not in ('next-env.d.ts','tsconfig.tsbuildinfo') and not ({'.git', '__pycache__', '.local', 'node_modules', '.next', 'test-results', 'playwright-report', '.temp'} & set(p.relative_to(root).parts))]
if (root/'.env.example').is_file() and root/'.env.example' not in paths: paths.append(root/'.env.example')
docs = sorted(p for p in paths if re.fullmatch(r'CLT-\d+\.md', p.name) and p.suffix == '.md'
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
    assert p.relative_to(root).as_posix() in ('package.json','package-lock.json','tsconfig.json','next.config.ts','proxy.ts','playwright.config.ts','.env.example') or (p.relative_to(root).parts[0] in ('app','lib','components','tests','public') and p.suffix in ('.ts','.tsx','.css','.svg','.woff','.webp','.md')) or (p.relative_to(root).parts[0]=='scripts' and p.suffix=='.mjs') or p.suffix in ('.md', '.py', '.yml') or p.name == '.gitignore' or (p.relative_to(root).parts[0] == 'supabase' and p.suffix in ('.sql', '.toml')), f'Unexpected file {p}'
    assert not re.search(r'(?i)(private-annex|catalogue\.csv|finance-model|\.env|\.pem|\.key)$',p.name),f'Restricted filename {p}'
for p in [root/'AGENTS.md',root/'SECURITY.md',root/'CONTRIBUTING.md',root/'CODE_OF_CONDUCT.md']:
    assert p in paths
print(f'PASS: {len(docs)} canonical documents; {len(md)} markdown files; {links} local links; {len(paths)} scoped files.')
print('Checks are structural only: independent review, source/market qualification, deployment and runtime tests not performed.')
data_docs = sorted(p for p in paths if re.fullmatch(r'CLT-DATA-\d{3}\.md',p.name))
assert [p.name for p in data_docs] == [f'CLT-DATA-{i:03}.md' for i in range(1,24)]
for p in data_docs:
    content=p.read_text(encoding='utf-8')
    assert all(x in content for x in ('## Purpose and scope','## Implemented foundation and decisions','## Requirements, risks and remediation','## Acceptance criteria','## References','## Revision history'))
    assert p.relative_to(root).as_posix() in readme
    assert len(content.split())>=145
migrations=sorted(p for p in paths if p.parent==root/'supabase'/'migrations')
assert len(migrations)==12
assert migrations[-2].name=='20261220195412_catalogue_fulfillment_business_operations.sql'
assert migrations[-1].name=='20261223012441_catalogue_evidence_governance.sql'
assert all(not re.search(r"(?im)^\s*alter default privileges\s+(?:for role \w+ )?(?:grant|revoke)",p.read_text()) for p in migrations), "Global default ACL changes forbidden"
assert all(re.fullmatch(r'\d{14}_[a-z_]+\.sql',p.name) for p in migrations)
assert all(p.read_text().strip().lower().endswith('commit;') for p in migrations)
print(f'PASS: {len(data_docs)} Genesis-004 data specifications and {len(migrations)} ordered SQL migrations indexed (structure only).')
