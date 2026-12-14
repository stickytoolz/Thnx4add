# Crowd Vox

A VST3/AU vocal effect for FL Studio (and other DAWs). It turns one vocal into a bigger sound:
doubles, harmonies, gang vocals, a choir, or a whole stadium singing along.

Every background voice is made from **your own vocal**, so the crowd always sings the same words.
The unison voices follow your melody exactly. The harmony voices follow its shape a 3rd/5th/octave away,
snapped to the key you set.

## Controls

| Section | Control | What it does |
|---|---|---|
| Harmony | Key, Scale | The song's key. Harmony voices stay in it (a "3rd above" becomes major or minor as needed). |
| | Harmony | Which parts the crowd sings: Doubles, Sing-Along (some voices an octave down), 3rds, 5ths, 6ths, octaves, triad, 4-part choir. |
| | Sing my melody too | Adds voices on your exact melody alongside the harmony parts. |
| Crowd | Crowd Size | 1–32 singers. |
| | Spread | Stereo width of the crowd. |
| | Looseness | How far off your timing the singers are (tight doubles → sloppy terrace crowd). |
| | Detune | How out of tune each singer is, in cents (they also drift slowly). |
| | Variety | How different the singers sound: brightness, thickness, loudness. |
| Venue | Venue | Studio, Club, Church, Arena, Stadium (Arena/Stadium add an echo off the far stands). |
| | Room | Reverb amount. |
| | Distance | Pushes the crowd back: darker, more reverb, less direct sound. |
| | Low Cut, High Cut | Filters on the crowd only. |
| Mix | Lead, Crowd | Levels of your original vocal and of the crowd. Lead at -60 dB = crowd only. |

The top-right display shows the note it hears you singing.

## Presets

Stadium Sing-Along (default), Stadium Chant (unison), Football Terrace, Arena Anthem, Gang Vocals,
Wide Doubles, Pop Harmony (3rds), Pop Stack (3rd + 5th), Gospel Choir, Deep Octave Chant, Power Chant.
Presets don't change Key and Scale.

## Getting the plugin

**Windows download (no login needed):** https://github.com/stickytoolz/Thnx4add/releases/download/crowd-vox-latest/CrowdVox-Windows.zip

Every push that changes `crowd-vox/` runs the **Build Crowd Vox plugin** GitHub Action.
Open the run under the repository's Actions tab and download **CrowdVox-Windows-VST3**.
The Mac build runs only when started by hand: Actions → Build Crowd Vox plugin → Run workflow. It produces **CrowdVox-macOS**.
See `INSTALL.txt` for where to put it.

## Building it yourself

Needs CMake 3.22+ and a C++17 compiler (Visual Studio 2022 or newer on Windows, Xcode on Mac). JUCE is downloaded automatically.

```
cmake -S crowd-vox -B build
cmake --build build --config Release --target CrowdVox_VST3
```

The plugin ends up in `build/CrowdVox_artefacts/Release/VST3/`.

`CrowdVoxRenderTest [folder] [your_vocal.wav]` checks the pitch tracking and harmony notes, renders every
preset to WAV files and, if you give it a WAV, renders your vocal through Stadium Sing-Along.

## How it works

- `Source/CrowdEngine.h`: all the sound processing. A YIN pitch tracker hears the sung note and picks
  in-key harmony intervals. Up to 32 voices each run a crossfading delay-line pitch shifter with their own
  detune/drift, timing offset, tone, pan and level. Then come crowd filters, a pre-delay, a ping-pong
  echo (Arena/Stadium) and reverb.
- `Source/PluginProcessor.*`: parameters, presets and saving with the FL project.
- `Source/PluginEditor.*`: the window.

Built with JUCE (AGPLv3 / commercial licence). If you sell or give away the plugin, check
JUCE's licence terms first.
