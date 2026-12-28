# Free Photo

Turn iPhone photos into JPG, take away backgrounds, crop, brighten and shrink a whole batch of photos at once.

**[Open the app](https://alithm.dev/photo/)** in the browser, on a computer or a phone, or **[download it](https://github.com/alithmdev/free-photo/releases/latest)** for Windows, Mac or Linux. No account and no watermark. Your photos are never uploaded, not even for taking the background away: a small model does that on your own device.

![Four photos on a strip of film. The coffee cup has no background any more, and the cat is circled in red and sits on light blue](docs/film.png)

Also in [Spanish](https://alithm.dev/photo/es/), [Portuguese](https://alithm.dev/photo/pt/) and [German](https://alithm.dev/photo/de/).

## What it does

- **HEIC to JPG**, PNG or WebP, many photos at once.
- **Takes the background away**, or makes it white or any color. Hair and whiskers keep their own color, without a rim of the old background.
- **Fix the edges** by hand: paint a part back in or take more away, with a mouse, a finger or a pen.
- **Crops** to a square, 4:5, 9:16, 16:9, a 4×6 print or a 2×2 inch passport photo. Drag the photo to choose what stays.
- **Makes files smaller**: choose the longest side, or say "not bigger than 2 MB" and get the best quality that fits.
- Brightness, contrast and warmth.
- **Takes the hidden notes out**: the place, the time and the phone model are not in the saved photo.
- Works without internet after the first visit, and can be installed: in Chrome or Edge use the install button in the address bar, on an iPhone use Share, then Add to Home Screen.

## Good to know

- The installers aren't signed, so Windows and Mac warn you before the first start. [The release page](https://github.com/alithmdev/free-photo/releases/latest) says what that means and how to check a file.
- Taking a background away takes about three seconds a photo on a normal laptop. The first time, 9 MB are loaded for it.
- It looks for the main thing in the photo. With several people or things it can choose the wrong one. Use "Fix the edges" then.
- 2×2 inch gives you the right shape. Check the other rules for passport photos yourself, such as the size of the head.
- Very large photos are saved with at most 36 million dots, and at most 16,000 on one side. The app says so when it happens.

Something wrong or missing? [Tell us](https://github.com/alithmdev/free-photo/issues).

## Run it yourself

There is nothing to build. With [Node.js](https://nodejs.org) 22 or newer:

```
git clone https://github.com/alithmdev/free-photo
cd free-photo
node serve.mjs
```

Tests: `node --test`. The folder `web` is the whole app and can be put on any web host.

## Built with

[U²-Net](https://github.com/xuebinqin/U-2-Net) finds the main thing in a photo, [ONNX Runtime](https://github.com/microsoft/onnxruntime) runs it in the browser, and [libheif](https://github.com/strukturag/libheif) reads iPhone photos. Their licenses are in [THIRD-PARTY.md](THIRD-PARTY.md). Free Photo itself is under the [MIT license](LICENSE).

Photos in the picture: a cat by Stefan van der Walt and a cup of coffee by Rachel Michetti, both given to everyone (CC0) through [scikit-image](https://scikit-image.org).

Free Photo is one of the free apps from [Alithm](https://alithm.dev).
