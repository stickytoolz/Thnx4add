// Offline check of the Crowd Vox engine: renders a synthetic sung melody through it,
// checks the pitch tracking and harmony notes, and writes WAV files to listen to.
//
//   CrowdVoxRenderTest [output folder] [input.wav]

#include <juce_audio_formats/juce_audio_formats.h>
#include "CrowdEngine.h"
#include "Presets.h"

#include <cstdio>

using namespace crowdvox;

namespace
{
constexpr double kRate = 48000.0;
const int kMelody[] = { 60, 62, 64, 67, 64, 62, 60, 57 };   // C D E G E D C A (C major)
constexpr double kNoteSeconds = 0.5;

// A buzzy vowel ("ah") with vibrato: sawtooth through three formant resonators.
juce::AudioBuffer<float> makeVocal()
{
    const int perNote = (int) (kNoteSeconds * kRate);
    const int total = perNote * (int) std::size(kMelody);
    juce::AudioBuffer<float> b(1, total);

    juce::IIRFilter f1, f2, f3;
    f1.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 800.0, 5.0));
    f2.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 1150.0, 6.0));
    f3.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 2900.0, 8.0));

    double phase = 0.0;
    for (int i = 0; i < total; ++i)
    {
        const int idx = i / perNote;
        const int inNote = i % perNote;
        const double t = i / kRate;
        const double midi = kMelody[idx] + 0.25 * std::sin(2.0 * juce::MathConstants<double>::pi * 5.5 * t);
        const double freq = 440.0 * std::pow(2.0, (midi - 69.0) / 12.0);
        phase += freq / kRate;
        phase -= std::floor(phase);
        const float saw = (float) (2.0 * phase - 1.0);

        const float env = juce::jmin(1.0f, inNote / (0.02f * (float) kRate))
                        * juce::jmin(1.0f, (perNote - inNote) / (0.06f * (float) kRate));
        const float y = f1.processSingleSampleRaw(saw) + 0.6f * f2.processSingleSampleRaw(saw)
                      + 0.25f * f3.processSingleSampleRaw(saw);
        b.setSample(0, i, 0.5f * y * env);
    }
    return b;
}

juce::AudioBuffer<float> render(const juce::AudioBuffer<float>& input, const Settings& s)
{
    CrowdEngine engine;
    engine.setSettings(s);
    engine.prepare(kRate, 512);

    const int total = input.getNumSamples() + (int) (2.0 * kRate);   // room for the reverb tail
    juce::AudioBuffer<float> out(2, total);
    out.clear();
    for (int ch = 0; ch < 2; ++ch)
        out.copyFrom(ch, 0, input, juce::jmin(ch, input.getNumChannels() - 1), 0, input.getNumSamples());

    for (int pos = 0; pos < total; pos += 512)
    {
        const int n = juce::jmin(512, total - pos);
        juce::AudioBuffer<float> block(out.getArrayOfWritePointers(), 2, pos, n);
        engine.setSettings(s);
        engine.process(block, 2);
    }
    return out;
}

void writeWav(const juce::AudioBuffer<float>& b, const juce::File& file)
{
    file.deleteFile();
    juce::WavAudioFormat wav;
    std::unique_ptr<juce::OutputStream> stream(file.createOutputStream().release());
    if (auto* w = wav.createWriterFor(stream.get(), kRate, (unsigned) b.getNumChannels(), 24, {}, 0))
    {
        stream.release();
        std::unique_ptr<juce::AudioFormatWriter> writer(w);
        writer->writeFromAudioSampleBuffer(b, 0, b.getNumSamples());
    }
}

// Median detected pitch over the middle of each note, using the engine's own tracker.
std::vector<float> trackNotes(const juce::AudioBuffer<float>& b, int channel)
{
    PitchTracker tr;
    tr.prepare(kRate);
    const int perNote = (int) (kNoteSeconds * kRate);
    std::vector<float> result;
    for (int note = 0; note < (int) std::size(kMelody); ++note)
    {
        std::vector<float> got;
        for (int i = note * perNote; i < (note + 1) * perNote; ++i)
        {
            tr.push(b.getSample(channel, i));
            if (tr.takeNewResult() && tr.isVoiced() && i > note * perNote + perNote / 3)
                got.push_back(tr.getMidi());
        }
        if (got.empty()) { result.push_back(-1.0f); continue; }
        std::nth_element(got.begin(), got.begin() + (long) got.size() / 2, got.end());
        result.push_back(got[got.size() / 2]);
    }
    return result;
}

bool finiteAndSane(const juce::AudioBuffer<float>& b, float& peak)
{
    peak = 0.0f;
    for (int ch = 0; ch < b.getNumChannels(); ++ch)
        for (int i = 0; i < b.getNumSamples(); ++i)
        {
            const float x = b.getSample(ch, i);
            if (! std::isfinite(x)) return false;
            peak = juce::jmax(peak, std::abs(x));
        }
    return peak < 4.0f;
}

Settings fromPreset(const Preset& p)
{
    Settings s;
    s.parts = p.parts; s.unison = p.unison; s.size = p.size;
    s.spread = p.spread * 0.01f; s.looseness = p.looseness * 0.01f; s.detuneCents = p.detune;
    s.variation = p.variation * 0.01f; s.venue = p.venue; s.room = p.room * 0.01f;
    s.distance = p.distance * 0.01f; s.lowCutHz = p.lowCut; s.highCutHz = p.highCut;
    s.leadDb = p.leadDb; s.crowdDb = p.crowdDb;
    return s;
}
}

int main(int argc, char** argv)
{
    const juce::File outDir = argc > 1 ? juce::File(argv[1]) : juce::File::getCurrentWorkingDirectory();
    outDir.createDirectory();
    int failures = 0;

    const auto vocal = makeVocal();
    writeWav(vocal, outDir.getChildFile("00_input_vocal.wav"));

    // 1. Pitch tracking on the dry vocal.
    {
        const auto notes = trackNotes(vocal, 0);
        std::printf("Pitch tracking (sung -> heard):\n");
        for (size_t i = 0; i < notes.size(); ++i)
        {
            const bool ok = std::abs(notes[i] - (float) kMelody[i]) < 0.35f;
            std::printf("  %d -> %.2f %s\n", kMelody[i], notes[i], ok ? "ok" : "WRONG");
            failures += ok ? 0 : 1;
        }
    }

    // 2. Harmony: one dry voice, no lead, no detune, no room. Check every note lands in key.
    struct HarmonyCase { int parts; const char* name; std::vector<int> expected; };
    const std::vector<HarmonyCase> cases {
        // C major, diatonic third above: C->E D->F E->G G->B E->G D->F C->E A->C
        { 2, "3rd Above", { 64, 65, 67, 71, 67, 65, 64, 60 } },
        // diatonic fifth above: C->G D->A E->B G->D E->B D->A C->G A->E
        { 5, "5th Above", { 67, 69, 71, 74, 71, 69, 67, 64 } },
        { 8, "Octave Down", { 48, 50, 52, 55, 52, 50, 48, 45 } },
    };

    for (const auto& c : cases)
    {
        Settings s;
        s.parts = c.parts; s.unison = false; s.size = 1;
        s.spread = 0; s.looseness = 0; s.detuneCents = 0; s.variation = 0;
        s.venue = 0; s.room = 0; s.distance = 0; s.lowCutHz = 20; s.highCutHz = 20000;
        s.leadDb = -60; s.crowdDb = 0;

        const auto out = render(vocal, s);
        writeWav(out, outDir.getChildFile(juce::String("harmony_") + juce::String(c.name).replaceCharacter(' ', '_') + ".wav"));
        const auto heard = trackNotes(out, 0);

        std::printf("Harmony '%s' (expected -> heard):\n", c.name);
        for (size_t i = 0; i < heard.size(); ++i)
        {
            const bool ok = std::abs(heard[i] - (float) c.expected[i]) < 0.45f;
            std::printf("  %d -> %.2f %s\n", c.expected[i], heard[i], ok ? "ok" : "WRONG");
            failures += ok ? 0 : 1;
        }
    }

    // 3. Every preset renders clean audio.
    std::printf("Presets:\n");
    for (int i = 0; i < numPresets; ++i)
    {
        const auto out = render(vocal, fromPreset(presets[i]));
        float peak = 0.0f;
        const bool ok = finiteAndSane(out, peak);
        const float rms = out.getRMSLevel(0, 0, out.getNumSamples());
        std::printf("  %-24s peak %.2f  rms %.3f  %s\n", presets[i].name, peak, rms, ok ? "ok" : "BAD");
        failures += ok ? 0 : 1;
        writeWav(out, outDir.getChildFile(juce::String::formatted("preset_%02d_", i + 1)
                                          + juce::String(presets[i].name).replaceCharacter(' ', '_')
                                                .removeCharacters("()+") + ".wav"));
    }

    // 4. Optional: run a real vocal through the stadium preset.
    if (argc > 2)
    {
        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        if (auto reader = std::unique_ptr<juce::AudioFormatReader>(fm.createReaderFor(juce::File(argv[2]))))
        {
            juce::AudioBuffer<float> in((int) reader->numChannels, (int) reader->lengthInSamples);
            reader->read(&in, 0, (int) reader->lengthInSamples, 0, true, true);
            writeWav(render(in, fromPreset(presets[0])), outDir.getChildFile("your_vocal_stadium.wav"));
            std::printf("Rendered %s through '%s'\n", argv[2], presets[0].name);
        }
    }

    std::printf(failures == 0 ? "\nALL CHECKS PASSED\n" : "\n%d CHECK(S) FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
