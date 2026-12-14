# Crowd Vox

A VST3/AU vocal effect for FL Studio (and other DAWs) that turns one vocal into a crowd: a stadium
singing along, a football terrace, gang vocals, a gospel or classic choir, or wide pop doubles and harmonies.

Every singer is rebuilt from **your own vocal**, one pitch period at a time, so the crowd always sings
your words and melody. Unlike a chorus or detuned copies, each singer has:

- their **own voice size**: soprano, alto, tenor, baritone, bass, kids, or "like me". This changes the
  voice character without changing the note.
- their **own vocal-tract colour and breathiness**, and natural cycle-to-cycle roughness, so they stop
  sounding like copies of you.
- their **own octave**: men drop under a female lead, sopranos go up, and so on. They can also use fixed
  choir intervals or all sing your exact note.
- **their own timing that keeps moving**: early on one word, late on the next.
- their own pitch drift, vibrato, loudness and tone, plus a **place on the stage**.
  Further back means quieter, duller and more reverb.

## Two pages

- **Live Crowd**: the real-time effect on your vocal track.
- **Create Stems**: works like a voice-to-choir plugin.
  1. Drop in a dry vocal, or press **Capture from track** and play the part in FL.
  2. Pick a **Choir model** (Gospel Choir, Stadium Crowd, Shout (gang), Kids, Men's, Women's or
     Classic Choir), a **Microphone**, the key, and the layers you want: Main Choir, Octave Up/Down,
     3rd Above/Below, 5th Above/Below.
  3. Press **CREATE VOCALS**. Each layer is rendered to its own WAV in `Documents/Crowd Vox Stems`.
  4. Drag a stem, or all of them, straight from the plugin onto the FL Studio Playlist. Stems start at
     the same point as your vocal, so drop them at the vocal's start.

What it is not: AI voice-to-choir plugins re-sing your part with the voices of real recorded choir
singers. Crowd Vox builds every singer from your own voice (reshaped, re-pitched, re-timed). It gets
the size, spread and movement of a crowd or choir, but it is still made from you.

## Live Crowd controls

| Section | Control | What it does |
|---|---|---|
| Harmony | Key, Scale | The song's key. Harmony lines and choir intervals stay in it. |
| | My voice | Male or Female: what your voice is, so the sections sound the right size. |
| | Octaves | **Natural Ranges**: each section sings in its comfortable octave. **Choir Intervals**: Soprano +12, Alto +5th, Tenor unison, Baritone −4th, Bass −12. **Same Note as Me**: everyone on your note. |
| | Harmony | Extra lines: 3rd above/below, 3rd + 5th, 5th, 6th below, triad. |
| | Crowd sings my melody | Keeps singers on your melody alongside the harmony lines. |
| Who's Singing | Like Me, Soprano, Alto, Tenor, Baritone, Bass, Kids | How much of the crowd each section makes up. |
| | Singers | 1–64 singers. |
| Stage | (drag the dots) | Move singers around. Left/right is pan, up is further back. Double-click resets. Saved with your project. |
| Humanize | Timing | How loose the crowd is (from tight doubles to a sloppy terrace). |
| | Pitch | How out of tune each singer is, in cents. It drifts over time. |
| | Vibrato | Each singer's own vibrato. |
| | Dynamics | Singers getting louder and quieter on their own. |
| | Variety | How different the singers sound from each other. |
| | Breath | How airy the singers are. |
| Space | Venue | Studio, Club, Church, Arena, Stadium. Arena and Stadium add an echo off the far stands. |
| | Width, Distance, Room | Stage width, how far back the crowd stands, reverb amount. |
| | Mic | Microphone colour on the crowd: Clean, Vintage Tube, Stage Dynamic, Ribbon, Bright Condenser, Room. |
| | Low Cut, High Cut | Filters on the crowd only. |
| Mix | Lead, Crowd | Your original vocal and the crowd. Lead at −60 dB = crowd only. |

The plugin has 50 ms latency. FL Studio compensates automatically, so the crowd lines up with your vocal.

## Presets

Stadium Sing-Along (default), Football Terrace, Concert Crowd, Gang Vocals, Gospel Choir, Classic Choir,
Kids Choir, Men's Chant, Women's Choir, Wide Doubles, Pop Harmony (3rds), Pop Stack (3rd + 5th).
Presets don't change Key, Scale or My Voice.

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

`CrowdVoxRenderTest [folder] [your_vocal.wav]` checks pitch tracking, harmony notes,
section octaves and voice size, renders every preset to WAV files, and renders any WAVs you give it
through four presets.

## How it works

- `Source/CrowdEngine.h`: all the sound processing. A YIN pitch tracker hears the sung note, and pitch
  marks are placed once per period. Each singer re-assembles the vocal from windowed one-period
  grains (PSOLA). Grain spacing sets their pitch, and squeezing or stretching each grain sets their voice
  size, so the two are independent. Timing, pitch drift and loudness follow per-singer random walks.
  Each singer also gets their own resonances, breath noise that follows their syllables,
  cycle-to-cycle jitter and shimmer, and optional rasp. Then come crowd filters, a pre-delay, a
  ping-pong echo (Arena/Stadium), an 8-line feedback-delay-network reverb and a microphone EQ.
- `Source/StemRenderer.h`: renders each stem on a background thread.
- `Source/PluginProcessor.*`: parameters, presets and saving with the FL project.
- `Source/PluginEditor.*`: the window (Live Crowd and Create Stems pages).

Built with JUCE (AGPLv3 / commercial licence). If you sell or give away the plugin, check
JUCE's licence terms first.
