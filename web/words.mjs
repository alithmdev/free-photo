// Every word the app says. A new language is a copy of this file.
const s = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)
export default {
  add: 'Add photos', undo: 'Undo', redo: 'Redo', save: (n) => (n === 1 ? 'Save photo' : `Save ${n} photos`), every: 'Choose all', none: 'Choose none',
  who: (n, all) => (n ? `Changes go to ${s(n, 'chosen photo')}` : all === 1 ? 'Changes go to this photo' : `Changes go to all ${all} photos`),
  photoOf: (n, all, name) => `Photo ${n} of ${all}, ${name}`, look: 'Look closer', copy: 'Copy', remove: 'Remove', reset: 'Back to the original',
  reading: (n) => `Opening ${n}`, broken: (n) => `${n} can't be opened. It may be damaged.`, unknown: (n) => `${n} isn't a photo.`, empty: (n) => `${n} is empty.`, less: (n, w, h) => `${n} is very large. It will be saved at ${w} × ${h} pixels.`,
  back: { title: 'Background', keep: 'Keep', clear: 'Take away', white: 'White', color: 'Color', first: (mb) => `The first time, a ${mb} MB helper is loaded. After that it works without internet.`, loading: (p) => `Loading the helper, ${p}%`, cutting: (n, all) => (all > 1 ? `Cutting out photo ${n} of ${all}` : 'Cutting out the photo'), failed: 'The background could not be taken away. The photo is unchanged. Check your internet connection and try again.' },
  fix: { open: 'Fix the edges', tools: 'Brush', back: 'Bring back', away: 'Take away', size: 'Brush size', closer: 'Zoom in', farther: 'Zoom out', touch: 'One finger paints. Two fingers zoom and move.', mouse: 'The mouse wheel zooms.', opening: 'Opening the photo', nothing: 'Nothing was found. Paint what you want to keep.', failed: "The brush can't open this photo. The photo is unchanged." },
  shape: { title: 'Shape', as: 'As it is', square: 'Square', portrait: '4:5', story: '9:16', wide: '16:9', print: 'Print 4×6', passport: '2×2 inch' },
  turn: { left: 'Turn left', right: 'Turn right' }, light: { title: 'Light', light: 'Brightness', contrast: 'Contrast', warmth: 'Warmth' },
  file: { title: 'Saved file', type: 'Kind', size: 'Longest side', full: 'Full size', most: 'Not bigger than', any: 'Any size', png: 'See-through photos are saved as PNG, because a JPG always has a background.', zip: 'Photos', name: 'photo' },
  zoom: 'Closer', drag: 'Drag the photo to choose what stays.', done: 'Done', before: 'Hold to see the original', prev: 'Previous', next: 'Next',
  making: (n, all) => `Saving ${n} of ${all}`, saved: (name, size) => `${name} is ready, ${size}`, hidden: 'The place and other hidden notes are not in it.', failed: 'The photos could not be saved. They are still here. Try a smaller size.',
}
