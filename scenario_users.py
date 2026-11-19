"""Preview and import users into a standalone exercise."""
import csv
from io import StringIO
import json
import re
import secrets

from auth import password_hash
from profiles import FUNCTION_ROLES, PARTIES, ROLES
from situation import SituationError

REQUIRED = {'login', 'nome', 'partido'}
OPTIONAL = {'email', 'perfil', 'posto', 'funcao', 'celula', 'estrutura', 'secao', 'cargo'}
MAX_USERS = 100
LOGIN = re.compile(r'[a-z0-9][a-z0-9_.-]{2,39}')
EMAIL = re.compile(r"[^\s@,;<>]+@[^\s@,;<>.]+(?:\.[^\s@,;<>.]+)+")

def initial_password(login):
    if len(set(login)) == 1:
        return 'Atl-' + secrets.token_urlsafe(15)
    letters = list(login)
    randomizer = secrets.SystemRandom()
    password = login
    while password == login:
        randomizer.shuffle(letters)
        password = ''.join(letters)
    return password


def read_users(text):
    if not isinstance(text, str) or not text.lstrip('\ufeff').strip():
        raise SituationError('Selecione um CSV com cabeçalho e usuários.')
    text = text.lstrip('\ufeff')
    header = text.splitlines()[0]
    reader = csv.DictReader(StringIO(text, newline=''), delimiter=';' if ';' in header else ',', strict=True)
    users, errors, seen = [], [], set()
    try:
        columns = [field.strip().lower() for field in (reader.fieldnames or [])]
        if not REQUIRED <= set(columns) <= REQUIRED | OPTIONAL or len(set(columns)) != len(columns):
            raise SituationError('Use o cabeçalho do modelo. Login, nome e partido são obrigatórios.')
        reader.fieldnames = columns
        for count, row in enumerate(reader, 1):
            if count > MAX_USERS:
                raise SituationError(f'Importe até {MAX_USERS} usuários por arquivo.')
            line = reader.line_num
            if None in row or any(value is None for value in row.values()):
                errors.append({'line': line, 'message': 'Número de colunas diferente do cabeçalho.'})
                continue
            values = {key: value.strip() for key, value in row.items()}
            login, name, party = values['login'].lower(), values['nome'], values['partido'].lower()
            email, rank, cell = (values.get(key, '') for key in ('email', 'posto', 'celula'))
            membership = {key: values[column] for column, key in
                          [('estrutura', 'structure'), ('secao', 'section'), ('cargo', 'title')]
                          if values.get(column)}
            role = values.get('perfil', '').lower() or 'leitor'
            function = values.get('funcao', '').lower() or 'leitor'
            message = None
            if not LOGIN.fullmatch(login):
                message = 'Login inválido. Use de 3 a 40 letras sem acento, números, pontos, hífens ou sublinhados.'
            elif login in seen:
                message = 'Login repetido no arquivo.'
            elif not name or len(name) > 100 or not name.isprintable():
                message = 'Informe um nome de até 100 caracteres.'
            elif email and (len(email) > 254 or not email.isprintable() or not EMAIL.fullmatch(email)):
                message = 'E-mail inválido.'
            elif party not in PARTIES:
                message = 'Partido inválido. Use azul, vermelho, direx ou tutor.'
            elif len(rank) > 40 or len(cell) > 100 or any(value and not value.isprintable() for value in (rank, cell)):
                message = 'Posto ou célula inválidos.'
            elif any(len(value) > 100 or not value.isprintable() for value in membership.values()):
                message = 'Estrutura, seção ou cargo inválido. Use até 100 caracteres por campo.'
            elif party == 'direx':
                if role != 'leitor' or function not in FUNCTION_ROLES:
                    message = 'Para DIREx, deixe perfil vazio e use uma função permitida no modelo.'
                elif function in ('adjunto', 'chefe_celula') and not cell:
                    message = 'Informe a célula para a função DIREx escolhida.'
                else:
                    role = FUNCTION_ROLES[function]
            elif function != 'leitor' or role not in ROLES or (party == 'tutor' and role != 'leitor'):
                message = 'Função ou perfil incompatível com o partido.'
            if message:
                errors.append({'line': line, 'message': message})
            else:
                users.append({'line': line, 'login': login, 'name': name, 'party': party, 'role': role,
                              'function': function, 'rank': rank, 'cell': cell, 'email': email, **membership})
            seen.add(login)
    except csv.Error as error:
        raise SituationError('CSV malformado. Confira as aspas e o separador.') from error
    if not users and not errors:
        raise SituationError('O CSV não contém usuários.')
    return users, errors


def inspect_accounts(situation, db, user, users):
    actor = situation.actor(db, user)
    if actor['function'] != 'ch_direx':
        raise SituationError('Importação reservada ao administrador do exercício.', 403)
    if not users:
        return actor, []
    existing = {row['login'] for row in db.execute('SELECT login FROM user_accounts')}
    conflicts = [{'line': item['line'], 'message': 'Login já cadastrado.'}
                 for item in users if item['login'] in existing]
    return actor, conflicts


def import_users(situation, user, text, apply=False):
    with situation.transaction(write=False) as db:
        inspect_accounts(situation, db, user, [])
    users, errors = read_users(text)
    with situation.transaction(write=False) as db:
        _, conflicts = inspect_accounts(situation, db, user, users)
    errors = sorted(errors + conflicts, key=lambda item: item['line'])
    if not apply:
        return {'users': users, 'errors': errors}
    if errors:
        raise SituationError('Corrija os erros antes de gravar o lote.', 409, errors=errors)
    prepared = []
    for item in users:
        password = initial_password(item['login'])
        account = {key: item[key] for key in ('login', 'name', 'party', 'role', 'rank', 'cell', 'email')}
        account.update({key: item[key] for key in ('structure', 'section', 'title') if key in item})
        account.update(password_kind='personal', must_change_password=True, password_hash=password_hash(password))
        prepared.append((item, account, password))
    with situation.transaction() as db:
        actor, conflicts = inspect_accounts(situation, db, user, users)
        if conflicts:
            raise SituationError('O cadastro mudou. Revise o lote.', 409, errors=conflicts)
        for item, account, _ in prepared:
            db.execute('INSERT INTO user_accounts VALUES(?,?,?)', (account['login'], json.dumps(account, ensure_ascii=False), '[]'))
            if item['party'] == 'direx':
                db.execute('INSERT INTO roles VALUES(?,?,?)', (item['login'], item['function'], item['cell']))
        situation.log(db, actor, 'importar_usuarios_cenario', count=len(prepared))
    return {'credentials': [{**{key: item[key] for key in ('login', 'name', 'party')},
                             'password': password} for item, _, password in prepared]}
