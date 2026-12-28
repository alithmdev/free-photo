// Every word the app says, in Portuguese, the way it is written in Brazil.
const s = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
export default {
  add: 'Adicionar fotos', undo: 'Desfazer', redo: 'Refazer', save: (n) => (n === 1 ? 'Salvar foto' : `Salvar ${n} fotos`), every: 'Escolher todas', none: 'Desmarcar todas',
  who: (n, all) => (n ? `As mudanças valem para ${s(n, 'foto escolhida', 'fotos escolhidas')}` : all === 1 ? 'As mudanças valem para esta foto' : `As mudanças valem para as ${all} fotos`),
  photoOf: (n, all, name) => `Foto ${n} de ${all}, ${name}`, look: 'Ver de perto', copy: 'Copiar', remove: 'Excluir', reset: 'Voltar ao original',
  reading: (n) => `Abrindo ${n}`, broken: (n) => `Não foi possível abrir ${n}. O arquivo pode estar danificado.`, unknown: (n) => `${n} não é uma foto.`, empty: (n) => `${n} está vazio.`, less: (n, w, h) => `${n} é muito grande. A foto será salva com ${w} × ${h} pixels.`,
  back: { title: 'Fundo', keep: 'Manter', clear: 'Remover', white: 'Branco', color: 'Cor', first: (mb) => `Na primeira vez, um auxiliar de ${mb} MB é baixado. Depois disso, funciona sem internet.`, loading: (p) => `Baixando o auxiliar, ${p}%`, cutting: (n, all) => (all > 1 ? `Removendo o fundo, foto ${n} de ${all}` : 'Removendo o fundo'), failed: 'Não foi possível remover o fundo. A foto não mudou. Verifique sua conexão com a internet e tente de novo.' },
  fix: { open: 'Corrigir as bordas', tools: 'Pincel', back: 'Recuperar', away: 'Apagar', size: 'Tamanho do pincel', closer: 'Aproximar', farther: 'Afastar', touch: 'Um dedo pinta. Dois dedos aproximam e movem.', mouse: 'A roda do mouse aproxima e afasta.', opening: 'Abrindo a foto', nothing: 'Nada foi encontrado. Pinte o que você quer manter.', failed: 'O pincel não consegue abrir esta foto. A foto não mudou.' },
  shape: { title: 'Formato', as: 'Como está', square: 'Quadrado', portrait: '4:5', story: '9:16', wide: '16:9', print: 'Impressão 4×6', passport: '2×2 polegadas' },
  turn: { left: 'Girar à esquerda', right: 'Girar à direita' }, light: { title: 'Luz', light: 'Brilho', contrast: 'Contraste', warmth: 'Tom quente' },
  file: { title: 'Arquivo salvo', type: 'Tipo', size: 'Lado maior', full: 'Tamanho original', most: 'No máximo', any: 'Qualquer tamanho', png: 'Fotos com fundo transparente são salvas como PNG, porque um JPG sempre tem fundo.', zip: 'Fotos', name: 'foto' },
  zoom: 'Mais perto', drag: 'Arraste a foto para escolher o que fica.', done: 'Pronto', before: 'Segure para ver o original', prev: 'Anterior', next: 'Próxima',
  making: (n, all) => `Salvando ${n} de ${all}`, saved: (name, size) => `${name} está pronto, ${size}`, hidden: 'O arquivo não leva a localização nem outros dados ocultos.', failed: 'Não foi possível salvar as fotos. Elas continuam aqui. Tente um tamanho menor.',
}
