"""Functional assignments from the supplied DIREx organisation; not access passwords."""
from profiles import party_of
import unicodedata
import re

FUNCTIONS={'adjunto':'Adjunto de Célula','chefe_celula':'Chefe de Célula','sch_direx':'SCh DIREx','ch_direx':'Ch DIREx','leitor':'Somente leitura'}
GROUPS={
 'coordenação': [('MATOZO','ch_direx'),('CARNEIRO','sch_direx'),('ALOIZIO','adjunto'),('CASAGRANDE','adjunto')],
 'mensagem': [('ALEXSSANDER','adjunto')],
 'carta situação': [('GARCIA','chefe_celula'),('LUZ','adjunto'),('TADEU','adjunto'),('EMORY','adjunto')],
 'informações': [('VITERBO','adjunto'),('DANIEL RIBEIRO','adjunto')],
 'célula branca': [('BRUNO AMARAL','chefe_celula'),('DE SOUZA','adjunto'),('BONOMINI','adjunto'),('SANTOS SILVA','adjunto'),('SÉRGIO','adjunto')],
 'inteligência': [('TORRES DE LIMA','chefe_celula'),('J DIAS','adjunto'),('GABRIEL','adjunto'),('F LIMA','adjunto')],
 'C2 e GE': [('CALADO','chefe_celula')],
 'ciber': [('ZOROASTRO','chefe_celula'),('CASTRO','adjunto')],
 'operações especiais': [('CAMARGO','chefe_celula'),('JEREZ','adjunto')],
 'logística / CLTO': [('GODOY','chefe_celula'),('TORALES','adjunto'),('TADIELO','adjunto'),('VICTOR LEMOS','adjunto')],
 'comunicação social': [('GOMES','chefe_celula'),('PIUBELLI','adjunto')],
 'manobra informacional': [('LUIZ TAVARES','chefe_celula'),('BATISTA','adjunto'),('ULYSSES','adjunto')],
 'Ass Civ e DICA': [('TIAGO FONTES','adjunto'),('TEIXEIRA','adjunto')],
 'fogos': [('DILSON','chefe_celula'),('COSTA','adjunto'),('MASSON','adjunto')],
 'processamento de alvos': [('LUÍS SOUZA','adjunto'),('GUEDES','adjunto')],
 'proteção': [('CARLOS AUGUSTO','adjunto'),('PABLO','adjunto'),('HARTUIQ','adjunto'),('DIAS','adjunto')],
 'movimento e manobra': [('PATRICK','chefe_celula'),('CUNHA','adjunto'),('TINTORI','adjunto'),('CALEGARIO','adjunto'),('ROBSON','adjunto'),('DIEGO PEREIRA','adjunto'),('BRANDÃO','adjunto'),('JONATHAN','adjunto'),('TROMBETTA','adjunto')]
}
def normalized(name):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',name).encode('ascii','ignore').decode().lower())
def initial_assignment(account):
    if party_of(account)!='direx':return {'function':'leitor','cell':''}
    matches=[{'function':role,'cell':cell} for cell,people in GROUPS.items() for name,role in people if normalized(account['name'])==normalized(name)]
    return matches[0] if len(matches)==1 else {'function':'leitor','cell':''}
