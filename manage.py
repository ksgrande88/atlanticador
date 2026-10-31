"""Short administration commands for ATLANTICADOR; private data never goes to Git."""
import argparse,json,os,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    log=sub.add_parser('log',help='Consultar acessos de hoje; --exportar gera CSV; aceita filtros do exportador',add_help=False)
    base=sub.add_parser('base',help='Adotar o mapa atual como base e limpar histórico de efeitos')
    base.add_argument('--data-dir',type=Path,default=ROOT/'data')
    base.add_argument('--apply',action='store_true',help='Aplicar; sem esta opção apenas mostra contagens')
    base.add_argument('--service',action='store_true',help='Parar e reiniciar somente atlanticador no RPi')
    args,extra=parser.parse_known_args(argv)
    if args.command=='log':
        export='--exportar' in extra
        extra=[x for x in extra if x!='--exportar']
        return subprocess.call([sys.executable,str(ROOT/'scripts/export_access_log.py'),'--data-dir',str(ROOT/'data'),*extra,*([] if export else ['--view'])])
    if extra:parser.error('Argumentos desconhecidos: '+' '.join(extra))
    from scripts.game_base import inspect,establish
    if not args.apply:
        print(json.dumps({'plan_only':True,**inspect(args.data_dir)},ensure_ascii=False,indent=2));return 0
    # Explicitly refuse unattended live writes without managing the known service.
    if not args.service:parser.error('Aplicação exige --service para parar e reiniciar atlanticador.')
    if sys.platform!='linux':parser.error('Execute a aplicação no RPi/Linux; o computador recebe uma cópia posterior.')
    if args.data_dir.resolve()!=(ROOT/'data').resolve():parser.error('--service só permite a pasta data deste checkout.')
    os.umask(0o077)
    unit=subprocess.check_output(['systemctl','show','atlanticador','-p','ExecStart','--value'],text=True)
    if str(ROOT/'serve.py') not in unit:raise RuntimeError('O serviço não aponta para este checkout.')
    subprocess.run(['sudo','-v'],check=True)
    subprocess.run(['sudo','systemctl','stop','atlanticador'],check=True)
    try:
        if subprocess.run(['systemctl','is-active','--quiet','atlanticador']).returncode==0:raise RuntimeError('Serviço ainda ativo.')
        print(json.dumps(establish(args.data_dir),ensure_ascii=False,indent=2),flush=True)
    finally:subprocess.run(['sudo','systemctl','start','atlanticador'],check=True)
    subprocess.run(['systemctl','is-active','--quiet','atlanticador'],check=True)
    return 0

if __name__=='__main__':
    try:raise SystemExit(main())
    except (OSError,ValueError,RuntimeError,subprocess.SubprocessError) as e:print(str(e),file=sys.stderr);raise SystemExit(1)
