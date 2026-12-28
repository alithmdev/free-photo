// Every word the app says, in German.
const s = (n, one, many) => n + ' ' + (n === 1 ? one : many)
export default {
  add: 'Fotos hinzufügen', undo: 'Rückgängig', redo: 'Wiederholen', save: (n) => (n === 1 ? 'Foto speichern' : `${n} Fotos speichern`), every: 'Alle auswählen', none: 'Auswahl aufheben',
  who: (n, all) => (n ? `Änderungen gelten für ${s(n, 'ausgewähltes Foto', 'ausgewählte Fotos')}` : all === 1 ? 'Änderungen gelten für dieses Foto' : `Änderungen gelten für alle ${all} Fotos`),
  photoOf: (n, all, name) => `Foto ${n} von ${all}, ${name}`, look: 'Genauer ansehen', copy: 'Kopieren', remove: 'Löschen', reset: 'Zurück zum Original',
  reading: (n) => `${n} wird geöffnet`, broken: (n) => `${n} lässt sich nicht öffnen. Die Datei ist vielleicht beschädigt.`, unknown: (n) => `${n} ist kein Foto.`, empty: (n) => `${n} ist leer.`, less: (n, w, h) => `${n} ist sehr groß. Das Foto wird mit ${w} × ${h} Pixeln gespeichert.`,
  back: { title: 'Hintergrund', keep: 'Behalten', clear: 'Entfernen', white: 'Weiß', color: 'Farbe', first: (mb) => `Beim ersten Mal wird ein Helfer mit ${mb} MB geladen. Danach geht es ohne Internet.`, loading: (p) => `Helfer wird geladen, ${p} %`, cutting: (n, all) => (all > 1 ? `Foto ${n} von ${all} wird freigestellt` : 'Das Foto wird freigestellt'), failed: 'Der Hintergrund konnte nicht entfernt werden. Das Foto ist unverändert. Prüf deine Internetverbindung und versuch es noch einmal.' },
  fix: { open: 'Ränder ausbessern', tools: 'Pinsel', back: 'Behalten', away: 'Entfernen', size: 'Pinselgröße', closer: 'Vergrößern', farther: 'Verkleinern', touch: 'Ein Finger malt. Zwei Finger zoomen und verschieben.', mouse: 'Mit dem Mausrad zoomst du.', opening: 'Das Foto wird geöffnet', nothing: 'Es wurde nichts gefunden. Male an, was bleiben soll.', failed: 'Der Pinsel kann dieses Foto nicht öffnen. Das Foto ist unverändert.' },
  shape: { title: 'Format', as: 'Wie es ist', square: 'Quadrat', portrait: '4:5', story: '9:16', wide: '16:9', print: 'Abzug 4×6', passport: '2×2 Zoll' },
  turn: { left: 'Links drehen', right: 'Rechts drehen' }, light: { title: 'Licht', light: 'Helligkeit', contrast: 'Kontrast', warmth: 'Wärme' },
  file: { title: 'Gespeicherte Datei', type: 'Dateityp', size: 'Längste Seite', full: 'Volle Größe', most: 'Höchstens', any: 'Beliebig groß', png: 'Fotos ohne Hintergrund werden als PNG gespeichert, weil ein JPG immer einen Hintergrund hat.', zip: 'Fotos', name: 'foto' },
  zoom: 'Näher', drag: 'Zieh das Foto, um zu wählen, was bleibt.', done: 'Fertig', before: 'Halten zeigt das Original', prev: 'Zurück', next: 'Weiter',
  making: (n, all) => `${n} von ${all} wird gespeichert`, saved: (name, size) => `${name} ist fertig, ${size}`, hidden: 'Standort und andere versteckte Angaben sind nicht dabei.', failed: 'Die Fotos konnten nicht gespeichert werden. Sie sind noch da. Versuch es mit einer kleineren Größe.',
}
