// Every word the app says, in Spanish.
const s = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
export default {
  add: 'Agregar fotos', undo: 'Deshacer', redo: 'Rehacer', save: (n) => (n === 1 ? 'Guardar foto' : `Guardar ${n} fotos`), every: 'Elegir todas', none: 'No elegir ninguna',
  who: (n, all) => (n ? `Los cambios se aplican a ${s(n, 'foto elegida', 'fotos elegidas')}` : all === 1 ? 'Los cambios se aplican a esta foto' : `Los cambios se aplican a las ${all} fotos`),
  photoOf: (n, all, name) => `Foto ${n} de ${all}, ${name}`, look: 'Ver de cerca', copy: 'Copiar', remove: 'Eliminar', reset: 'Volver al original',
  reading: (n) => `Abriendo ${n}`, broken: (n) => `No se puede abrir ${n}. Puede estar dañada.`, unknown: (n) => `${n} no es una foto.`, empty: (n) => `${n} está vacía.`, less: (n, w, h) => `${n} es muy grande. Se guardará a ${w} × ${h} píxeles.`,
  back: { title: 'Fondo', keep: 'Dejar', clear: 'Quitar', white: 'Blanco', color: 'Color', first: (mb) => `La primera vez se descarga una ayuda de ${mb} MB. Después funciona sin internet.`, loading: (p) => `Descargando la ayuda, ${p}%`, cutting: (n, all) => (all > 1 ? `Quitando el fondo, foto ${n} de ${all}` : 'Quitando el fondo'), failed: 'No se pudo quitar el fondo. La foto no cambió. Revisa tu conexión a internet e intenta otra vez.' },
  fix: { open: 'Corregir los bordes', tools: 'Pincel', back: 'Recuperar', away: 'Quitar', size: 'Tamaño del pincel', closer: 'Acercar', farther: 'Alejar', touch: 'Con un dedo pintas. Con dos dedos acercas y mueves.', mouse: 'La rueda del mouse acerca y aleja.', opening: 'Abriendo la foto', nothing: 'No se encontró nada. Pinta lo que quieres conservar.', failed: 'El pincel no puede abrir esta foto. La foto no cambió.' },
  shape: { title: 'Forma', as: 'Como está', square: 'Cuadrada', portrait: '4:5', story: '9:16', wide: '16:9', print: 'Impresión 4×6', passport: '2×2 pulgadas' },
  turn: { left: 'Girar a la izquierda', right: 'Girar a la derecha' }, light: { title: 'Luz', light: 'Brillo', contrast: 'Contraste', warmth: 'Calidez' },
  file: { title: 'Archivo guardado', type: 'Tipo', size: 'Lado mayor', full: 'Tamaño completo', most: 'No más de', any: 'Cualquier tamaño', png: 'Las fotos con fondo transparente se guardan como PNG, porque un JPG siempre tiene fondo.', zip: 'Fotos', name: 'foto' },
  zoom: 'Más cerca', drag: 'Arrastra la foto para elegir qué queda.', done: 'Listo', before: 'Mantén para ver el original', prev: 'Anterior', next: 'Siguiente',
  making: (n, all) => `Guardando ${n} de ${all}`, saved: (name, size) => `Listo: ${name}, ${size}`, hidden: 'No lleva la ubicación ni otros datos ocultos.', failed: 'No se pudieron guardar las fotos. Siguen aquí. Prueba con un tamaño más pequeño.',
}
