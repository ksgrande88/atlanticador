"""Build a reviewable distribution from the current working tree and a sanitized seed."""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import sys
import zipfile

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from legacy_export import validate_seed

ROOT_FILES={'VERSION','package.json','LICENSE','Iniciar-Atlanticador.cmd','README-DISTRIBUICAO.md','INSTRUCOES-PARA-IA.md'}
DOCS={'docs/VERSAO-3.0.md','docs/EDICAO-CARTOGRAFICA.md','docs/VALIDACAO-3.0.md'}


def build(seed, destination):
    seed,destination=Path(seed).resolve(),Path(destination).resolve()
    validate_seed(seed)
    if destination.exists():raise ValueError('O arquivo de destino já existe; preserve-o e escolha outro nome.')
    files=subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','-z'],cwd=ROOT).decode().split('\0')
    payload={}
    for name in sorted(set(files)):
        if not name:continue
        relative=Path(name);path=(ROOT/relative).resolve()
        if not path.is_relative_to(ROOT) or path.is_symlink() or not path.is_file():continue
        runtime=(len(relative.parts)==1 and relative.suffix=='.py' and name!='manage.py') or name in ROOT_FILES or name in DOCS or name=='tools/build_distribution.py' or name.startswith('frontend/')
        if runtime:payload[name]=path.read_bytes()
    payload['README.md']=(ROOT/'README-DISTRIBUICAO.md').read_bytes()
    payload['AGENTS.md']=(ROOT/'INSTRUCOES-PARA-IA.md').read_bytes()
    for path in seed.rglob('*'):
        if path.is_file():payload['distribution/legacy/'+str(path.relative_to(seed)).replace('\\','/')]=path.read_bytes()
    required={'serve.py','distribution.py','legacy_export.py','iniciar_atlanticador.py','frontend/inicio.html','frontend/assets/login/atlanticador.png','distribution/legacy/legacy-manifest.json'}
    if not required<=payload.keys():raise ValueError('Faltam arquivos de execução no pacote.')
    for name in payload:
        if name.startswith(('data/','output/','distribution-data/','scenario-data/')) or Path(name).name in ('accounts.json','access.sqlite3','access-log.sqlite3'):
            raise ValueError('Arquivo privado no pacote: '+name)
    manifest={'version':'3.0','files':{name:hashlib.sha256(data).hexdigest() for name,data in sorted(payload.items())}}
    payload['DISTRIBUTION-MANIFEST.json']=json.dumps(manifest,ensure_ascii=False,indent=2).encode('utf-8')
    destination.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(destination,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
        for name,data in sorted(payload.items()):archive.writestr('Atlanticador-3.0/'+name,data)
    with zipfile.ZipFile(destination) as archive:
        if archive.testzip():raise ValueError('Falha na conferência do ZIP.')
    return {'passed':True,'path':str(destination),'files':len(payload),'bytes':destination.stat().st_size,'sha256':hashlib.sha256(destination.read_bytes()).hexdigest()}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--legacy-dir',type=Path,default=ROOT/'distribution/legacy')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args();print(json.dumps(build(args.legacy_dir,args.output),indent=2))
