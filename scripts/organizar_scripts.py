"""Move root maintenance utilities into scripts/, preserving code backups and references."""
import argparse,ast,json,re,shutil
from datetime import datetime,timezone
from pathlib import Path

NAMES=('admin_demo','create_tutor','export_access_log','game_base','import_official_layers',
       'import_com_ge','migrate_profiles','provision_cpf','require_direx_passwords',
       'revert_demo_effects','run_rpi_preview','run_rpi_validation','transfer_account',
       'mover_gce_vermelho','excluir_feicoes_vermelho')

def references(text,python=False):
    if python:
        for name in NAMES:
            text=re.sub(r'(?m)^(\s*)from '+name+r' import ',r'\1from scripts.'+name+' import ',text)
            text=re.sub(r'(?m)^import '+name+r'\s*$', 'from scripts import '+name,text)
            text=re.sub(r"(['\"])"+name+r"\.(?!py\b)",r'\1scripts.'+name+'.',text)
        text=text.replace('import export_access_log,manage','from scripts import export_access_log\nimport manage')
    for name in NAMES:
        for prefix in ('~/atlanticador/','/home/ksgrande88/atlanticador/'):
            text=text.replace(prefix+name+'.py',prefix+'scripts/'+name+'.py')
        # CLI invocations and path literals; do not alter module docstring prose.
        text=re.sub(r'(?<![\w/\\])'+name+r'\.py(?=[\s\x27\x22`])','scripts/'+name+'.py',text)
    return text

def relocate(text):
    tree=ast.parse(text)
    offset=tree.body[0].end_lineno if tree.body and isinstance(tree.body[0],ast.Expr) and isinstance(tree.body[0].value,ast.Constant) and isinstance(tree.body[0].value.value,str) else 0
    lines=text.splitlines(keepends=True)
    text=text.replace('Path(__file__).resolve().parent','PROJECT_ROOT')
    lines=text.splitlines(keepends=True)
    bootstrap=('from pathlib import Path as _ScriptPath\nimport sys as _ScriptSys\n'
               'PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent\n'
               '_ScriptSys.path.insert(0, str(PROJECT_ROOT))\n')
    return ''.join(lines[:offset])+bootstrap+''.join(lines[offset:])

def organize(root,apply=False):
    root=Path(root).resolve()
    if not (root/'serve.py').is_file() or not (root/'frontend').is_dir():raise ValueError('Diretório ATLANTICADOR não encontrado.')
    dest=root/'scripts'
    if dest.is_symlink():raise ValueError('scripts não pode ser um link.')
    moves=[];writes={}
    for name in NAMES:
        source=root/(name+'.py');target=dest/source.name
        if not source.exists():continue
        if source.is_symlink() or target.exists():raise ValueError('Origem ou destino exige revisão: '+str(source))
        moves.append((source,target));writes[target]=references(relocate(source.read_text(encoding='utf-8-sig')),True)
    if not moves:return {'applied':False,'already_organized':True}
    files=list(root.glob('*.py'))+list((root/'tests').glob('*.py'))+list((root/'tests').glob('*.mjs'))+list((root/'tools').glob('*.py'))
    files += [root/'README.md']+list((root/'docs').glob('*.md'))
    sources={s for s,t in moves}
    for file in files:
        if file in sources or file.name=='organizar_scripts.py' or file.is_symlink():continue
        text=file.read_text(encoding='utf-8-sig');updated=references(text,file.suffix=='.py')
        if updated!=text:writes[file]=updated
    # Keep the single short administration entry point at the project root.
    manage=root/'manage.py'
    if manage.is_file():
        text=writes.get(manage,manage.read_text(encoding='utf-8-sig'))
        text=text.replace("ROOT/'export_access_log.py'","ROOT/'scripts'/'export_access_log.py'")
        writes[manage]=text
    init=dest/'__init__.py'
    if not init.exists():writes[init]='"""ATLANTICADOR maintenance utilities."""\n'
    writes[dest/'README.md']=('Utilitários administrativos e intervenções pontuais do ATLANTICADOR.\n\n'
        'Executar da raiz: `python3 scripts/create_tutor.py --help`.\n'
        'O atalho `python3 manage.py log` continua na raiz.\n'
        'Os módulos importados pelo servidor permanecem na raiz.\n'
        'A organização não executa testes, não reinicia serviços e não altera dados.\n')
    for path in [*writes,*sources]:
        if not path.resolve().is_relative_to(root):raise ValueError('Caminho fora do checkout.')
    report={'applied':False,'moved':[s.name for s,t in moves],'updated_files':len(writes)}
    if not apply:return report
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup=root/'backups'/('scripts-organization-'+stamp)
    backup.mkdir(parents=True,mode=0o700)
    originals={p:p.read_bytes() for p in set(writes)|sources if p.is_file()}
    for path in originals:
        saved=backup/path.relative_to(root);saved.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,saved)
    created=[]
    try:
        for path,text in writes.items():
            path.parent.mkdir(parents=True,exist_ok=True)
            if not path.exists():created.append(path)
            path.write_text(text,encoding='utf-8')
        for source,target in moves:source.unlink()
    except BaseException:
        for path,content in originals.items():path.write_bytes(content)
        for path in created:path.unlink(missing_ok=True)
        raise
    return {**report,'applied':True,'backup':str(backup)}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path.cwd());p.add_argument('--apply',action='store_true');a=p.parse_args()
    try:print(json.dumps(organize(a.root,a.apply),ensure_ascii=False,indent=2))
    except (OSError,ValueError) as e:raise SystemExit(str(e))
