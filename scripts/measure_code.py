#!/usr/bin/env python3
"""Mede o que dá para medir de código limpo (tamanho, escapes de tipo, depuração). Uso: medir_codigo.py [pasta ...]."""
import re, sys, os, json
EXTS = {'.php': 'php', '.ts': 'ts', '.tsx': 'ts', '.js': 'ts', '.rs': 'rs', '.kt': 'kt'}
SKIP = ('node_modules', 'vendor', 'target', 'build', 'dist', '.next', '.gradle', '.git', 'storage/framework', 'test-results', '.expo', 'database/migrations')
ESCAPES = {
    'ts': [r':\s*any\b', r'\bas any\b', r'@ts-ignore', r'@ts-nocheck'],
    'rs': [r'\.unwrap\(\)', r'\.expect\('],
    'kt': [r'!!'],
    'php': [r'\bdd\(', r'\bdump\('],
}
DEBUG = {'ts': [r'console\.log'], 'rs': [r'\bdbg!\(', r'\bprintln!\('], 'kt': [r'\bprintln\('], 'php': [r'\bvar_dump\(']}
TODO = re.compile(r'\b(TODO|FIXME|XXX|HACK)\b')

def is_test(path):
    p = path.lower()
    return any(s in p for s in ('/tests/', '/test/', '/e2e/', '.test.', '.spec.', '_test.', 'test.kt', 'test.php'))

def scan(root):
    rows = []
    for dp, dn, fn in os.walk(root):
        rel = os.path.relpath(dp, root)
        if any(s in (rel + '/') for s in SKIP):
            dn[:] = []
            continue
        for f in fn:
            ext = os.path.splitext(f)[1]
            if ext not in EXTS: continue
            path = os.path.join(dp, f)
            try: text = open(path, encoding='utf-8', errors='ignore').read()
            except OSError: continue
            lang = EXTS[ext]
            n = text.count('\n') + 1
            esc = sum(len(re.findall(p, text)) for p in ESCAPES.get(lang, []))
            dbg = sum(len(re.findall(p, text)) for p in DEBUG.get(lang, []))
            todo = len(TODO.findall(text))
            rows.append({'file': os.path.relpath(path, root), 'lines': n, 'test': is_test(path), 'escapes': esc, 'debug': dbg, 'todo': todo})
    return rows

def report(root):
    rows = [r for r in scan(root)]
    prod = [r for r in rows if not r['test']]
    big = sorted([r for r in prod if r['lines'] > 300], key=lambda r: -r['lines'])
    return {
        'projeto': os.path.basename(root.rstrip('/')),
        'arquivos_prod': len(prod),
        'acima_300': len(big),
        'acima_500': len([r for r in prod if r['lines'] > 500]),
        'maior': (big[0]['file'], big[0]['lines']) if big else None,
        'escapes_de_tipo': sum(r['escapes'] for r in prod),
        'depuracao': sum(r['debug'] for r in prod),
        'todo': sum(r['todo'] for r in prod),
        'top5': [(r['file'], r['lines']) for r in big[:5]],
    }

if __name__ == '__main__':
    roots = sys.argv[1:] or [os.getcwd()]
    out = [report(r) for r in roots if os.path.isdir(r)]
    print('| projeto | arq. prod | >300 | >500 | maior arquivo | escapes de tipo | depuração | TODO |')
    print('|---|---|---|---|---|---|---|---|')
    for r in out:
        m = f"{r['maior'][0]} ({r['maior'][1]})" if r['maior'] else '-'
        print(f"| {r['projeto']} | {r['arquivos_prod']} | {r['acima_300']} | {r['acima_500']} | {m} | {r['escapes_de_tipo']} | {r['depuracao']} | {r['todo']} |")
    if '--json' in sys.argv: print(json.dumps(out, ensure_ascii=False))
