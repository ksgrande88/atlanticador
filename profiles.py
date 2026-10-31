"""Account identity and membership, independent of military rank and authority."""
import re
import unicodedata

PARTIES = ('azul', 'vermelho', 'direx', 'tutor')
ROLES = ('adjunto', 'chefe', 'comandante', 'leitor')
FUNCTION_ROLES = {'adjunto': 'adjunto', 'chefe_celula': 'chefe',
                  'sch_direx': 'chefe', 'ch_direx': 'comandante', 'leitor': 'leitor'}
RANK_NAMES = {'cc': 'Capitão de Corveta', 'cf': 'Capitão de Fragata',
              'cmg': 'Capitão de Mar e Guerra', 'maj': 'Major', 'mj': 'Major'}


def normalized(value):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFD', value).encode('ascii', 'ignore').decode().lower())


def rank_key(rank):
    value = normalized(rank)
    return {'mj': 'maj', 'cl': 'cel', 'celav': 'cel'}.get(value, value)


def party_of(account):
    # Once party is explicit, never interpret a functional role as data access.
    return account.get('party', account.get('role') if account.get('role') in PARTIES else None)


def allowed_sources(account):
    party = party_of(account)
    if party in ('direx', 'tutor'):
        return ('azul', 'vermelho', 'direx')
    return (party,) if party in ('azul', 'vermelho') else ()


def public_profile(account):
    party = party_of(account)
    role = account.get('role') if account.get('role') in ROLES else 'leitor'
    if party == 'tutor':
        role = 'leitor'
    return {**{key: account.get(key, '') for key in ('login', 'name', 'rank')},
            'party': party, 'role': role, 'allowed_sources': list(allowed_sources(account)),
            **{key: account[key] for key in ('structure', 'section', 'cell', 'title') if key in account}}
