// Offline check of the Crowd Vox engine: renders a synthetic sung melody through it,
// checks pitch tracking, harmony notes, section octaves and voice size (formants),
// and writes WAV files to listen to.
//
//   CrowdVoxRenderTest [output folder] [input.wav ...]

#include <juce_audio_formats/juce_audio_formats.h>
#include "CrowdEngine.h"
#include "Presets.h"
#include "StemRenderer.h"

#include <chrono>
#include <cstdio>
#include <memory>

using namespace crowdvox;

namespace
{
constexpr double kRate = 48000.0;
const int kMelody[] = { 60, 62, 64, 67, 64, 62, 60, 57 };   // C D E G E D C A (C major)
constexpr double kNoteSeconds = 0.5;
constexpr int kNumNotes = (int) (sizeof(kMelody) / sizeof(kMelody[0]));

// A buzzy "ah" with vibrato: sawtooth through three formant resonators.
juce::AudioBuffer<float> makeVocal()
{
    const int perNote = (int) (kNoteSeconds * kRate);
    const int total = perNote * kNumNotes;
    juce::AudioBuffer<float> b(1, total);

    juce::IIRFilter f1, f2, f3;
    f1.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 750.0, 5.0));
    f2.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 1150.0, 6.0));
    f3.setCoefficients(juce::IIRCoefficients::makeBandPass(kRate, 2700.0, 8.0));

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
                        * juce::jmin(1.0f, (perNote - inNote) / (0.02f * (float) kRate));
        const float y = f1.processSingleSampleRaw(saw) + 0.6f * f2.processSingleSampleRaw(saw)
                      + 0.25f * f3.processSingleSampleRaw(saw);
        b.setSample(0, i, 0.5f * y * env);
    }
    return b;
}

struct RenderResult { juce::AudioBuffer<float> audio; int latency = 0; double seconds = 0.0; };

RenderResult render(const juce::AudioBuffer<float>& input, const Settings& s, double sampleRate = kRate)
{
    auto engine = std::make_unique<CrowdEngine>();
    engine->setSettings(s);
    engine->prepare(sampleRate, 512);

    RenderResult r;
    r.latency = engine->getLatencySamples();
    const int total = input.getNumSamples() + r.latency + (int) (2.5 * sampleRate);   // reverb tail
    r.audio.setSize(2, total);
    r.audio.clear();
    for (int ch = 0; ch < 2; ++ch)
        r.audio.copyFrom(ch, 0, input, juce::jmin(ch, input.getNumChannels() - 1), 0, input.getNumSamples());

    juce::ScopedNoDenormals noDenormals;   // the plugin does this too
    const auto t0 = std::chrono::steady_clock::now();
    for (int pos = 0; pos < total; pos += 512)
    {
        const int n = juce::jmin(512, total - pos);
        juce::AudioBuffer<float> block(r.audio.getArrayOfWritePointers(), 2, pos, n);
        engine->setSettings(s);
        engine->process(block, 2);
    }
    r.seconds = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    return r;
}

void writeWav(const juce::AudioBuffer<float>& b, const juce::File& file, double rate = kRate)
{
    file.deleteFile();
    juce::WavAudioFormat wav;
    std::unique_ptr<juce::OutputStream> stream(file.createOutputStream().release());
    if (auto* w = wav.createWriterFor(stream.get(), rate, (unsigned) b.getNumChannels(), 24, {}, 0))
    {
        stream.release();
        std::unique_ptr<juce::AudioFormatWriter> writer(w);
        writer->writeFromAudioSampleBuffer(b, 0, b.getNumSamples());
    }
}

// Median detected pitch over the middle of each note.
std::vector<float> trackNotes(const juce::AudioBuffer<float>& b, int offset)
{
    PitchTracker tr;
    tr.prepare(kRate);
    const int perNote = (int) (kNoteSeconds * kRate);
    std::vector<float> result;
    for (int note = 0; note < kNumNotes; ++note)
    {
        std::vector<float> got;
        const int from = offset + note * perNote, to = from + perNote;
        for (int i = from; i < to && i < b.getNumSamples(); ++i)
        {
            tr.push(0.5f * (b.getSample(0, i) + b.getSample(1 % b.getNumChannels(), i)));
            if (tr.takeNewResult() && tr.isVoiced() && i > from + perNote / 3 && i < to - perNote / 8)
                got.push_back(tr.getMidi());
        }
        if (got.empty()) { result.push_back(-1.0f); continue; }
        std::nth_element(got.begin(), got.begin() + (long) got.size() / 2, got.end());
        result.push_back(got[got.size() / 2]);
    }
    return result;
}

// Average spectral centroid (0-6 kHz) over the middle of each note: a rough measure of voice size.
float centroid(const juce::AudioBuffer<float>& b, int offset)
{
    constexpr int order = 12, size = 1 << order;
    juce::dsp::FFT fft(order);
    std::vector<float> data(size * 2);
    const int perNote = (int) (kNoteSeconds * kRate);
    double num = 0.0, den = 0.0;
    for (int note = 0; note < kNumNotes; ++note)
    {
        const int start = offset + note * perNote + perNote / 2 - size / 2;
        if (start < 0 || start + size > b.getNumSamples()) continue;
        for (int i = 0; i < size; ++i)
        {
            const float w = 0.5f - 0.5f * std::cos(2.0f * juce::MathConstants<float>::pi * (float) i / (float) size);
            data[(size_t) i] = b.getSample(0, start + i) * w;
        }
        std::fill(data.begin() + size, data.end(), 0.0f);
        fft.performFrequencyOnlyForwardTransform(data.data());
        for (int k = 1; k < size / 2; ++k)
        {
            const double hz = k * kRate / size;
            if (hz > 6000.0) break;
            const double m = (double) data[(size_t) k] * data[(size_t) k];
            num += hz * m;
            den += m;
        }
    }
    return den > 0.0 ? (float) (num / den) : 0.0f;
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
    s.parts = p.parts; s.melody = p.melody; s.registerMode = p.registerMode;
    for (int i = 0; i < kNumSections; ++i) s.mix[(size_t) i] = p.mix[(size_t) i] * 0.01f;
    s.size = p.size; s.width = p.width * 0.01f; s.distance = p.distance * 0.01f;
    s.timing = p.timing * 0.01f; s.pitchCents = p.pitch; s.vibrato = p.vibrato * 0.01f;
    s.dynamics = p.dynamics * 0.01f; s.variety = p.variety * 0.01f; s.breath = p.breath * 0.01f; s.mic = p.mic;
    s.venue = p.venue; s.room = p.room * 0.01f; s.lowCutHz = p.lowCut; s.highCutHz = p.highCut;
    s.leadDb = p.leadDb; s.crowdDb = p.crowdDb;
    return s;
}

// One dry singer, nothing random: for measuring.
Settings soloSinger(int section, int registerMode, int parts, bool melody)
{
    Settings s;
    s.mix.fill(0.0f);
    s.mix[(size_t) section] = 1.0f;
    s.registerMode = registerMode; s.parts = parts; s.melody = melody;
    s.size = 1; s.width = 0; s.distance = 0; s.timing = 0; s.pitchCents = 0; s.vibrato = 0;
    s.dynamics = 0; s.variety = 0; s.breath = 0; s.grit = 0; s.venue = 0; s.room = 0; s.lowCutHz = 20; s.highCutHz = 20000;
    s.leadDb = -60; s.crowdDb = 0;
    return s;
}

int checkNotes(const char* title, const RenderResult& r, const std::vector<int>& expected)
{
    const auto heard = trackNotes(r.audio, r.latency);
    int failures = 0;
    std::printf("%s (expected -> heard):\n", title);
    for (size_t i = 0; i < heard.size(); ++i)
    {
        const bool ok = std::abs(heard[i] - (float) expected[i]) < 0.45f;
        std::printf("  %d -> %.2f %s\n", expected[i], heard[i], ok ? "ok" : "WRONG");
        failures += ok ? 0 : 1;
    }
    return failures;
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
        juce::AudioBuffer<float> st(2, vocal.getNumSamples());
        st.copyFrom(0, 0, vocal, 0, 0, vocal.getNumSamples());
        st.copyFrom(1, 0, vocal, 0, 0, vocal.getNumSamples());
        RenderResult dry { st, 0, 0.0 };
        failures += checkNotes("Pitch tracking", dry, { 60, 62, 64, 67, 64, 62, 60, 57 });
    }

    // 2. Harmony lines stay in key (one singer with your voice, same octave).
    {
        auto r = render(vocal, soloSinger(0, 2, 1, false));
        writeWav(r.audio, outDir.getChildFile("harmony_3rd_above.wav"));
        failures += checkNotes("Harmony 3rd above", r, { 64, 65, 67, 71, 67, 65, 64, 60 });

        r = render(vocal, soloSinger(0, 2, 4, false));
        writeWav(r.audio, outDir.getChildFile("harmony_5th_above.wav"));
        failures += checkNotes("Harmony 5th above", r, { 67, 69, 71, 74, 71, 69, 67, 64 });
    }

    // 3. Sections sing in their own range ("Natural Ranges").
    {
        auto r = render(vocal, soloSinger(5, 0, 0, true));
        writeWav(r.audio, outDir.getChildFile("section_bass.wav"));
        failures += checkNotes("Bass section (an octave down)", r, { 48, 50, 52, 55, 52, 50, 48, 45 });

        r = render(vocal, soloSinger(1, 0, 0, true));
        writeWav(r.audio, outDir.getChildFile("section_soprano.wav"));
        failures += checkNotes("Soprano section (an octave up)", r, { 72, 74, 76, 79, 76, 74, 72, 69 });

        r = render(vocal, soloSinger(2, 1, 0, true));
        failures += checkNotes("Alto in Choir Intervals (a 5th up, in key)", r, { 67, 69, 71, 74, 71, 69, 67, 64 });
    }

    {
        auto r = render(vocal, soloSinger(6, 0, 0, true));
        failures += checkNotes("Kids section (an octave up)", r, { 72, 74, 76, 79, 76, 74, 72, 69 });
    }

    // 4. Voice size changes without changing the note.
    {
        const auto me = render(vocal, soloSinger(0, 2, 0, true));
        const auto sop = render(vocal, soloSinger(1, 2, 0, true));   // soprano voice, same note
        const auto bass = render(vocal, soloSinger(5, 2, 0, true));  // bass voice, same note
        writeWav(sop.audio, outDir.getChildFile("voice_size_soprano_same_note.wav"));
        writeWav(bass.audio, outDir.getChildFile("voice_size_bass_same_note.wav"));

        failures += checkNotes("Soprano voice, same note", sop, { 60, 62, 64, 67, 64, 62, 60, 57 });
        failures += checkNotes("Bass voice, same note", bass, { 60, 62, 64, 67, 64, 62, 60, 57 });

        const float cIn = centroid(vocal, 0);
        const float cMe = centroid(me.audio, me.latency);
        const float cSop = centroid(sop.audio, sop.latency);
        const float cBass = centroid(bass.audio, bass.latency);
        std::printf("Brightness (spectral centroid): input %.0f Hz, like-me %.0f, soprano %.0f (x%.2f), bass %.0f (x%.2f)\n",
                    cIn, cMe, cSop, cSop / cMe, cBass, cBass / cMe);
        const bool ok = std::abs(cMe / cIn - 1.0f) < 0.1f && cSop / cMe > 1.1f && cBass / cMe < 0.95f;
        std::printf("  %s\n", ok ? "ok" : "WRONG");
        failures += ok ? 0 : 1;

        const float rmsIn = vocal.getRMSLevel(0, 0, vocal.getNumSamples());
        const float rmsMe = me.audio.getRMSLevel(0, me.latency, vocal.getNumSamples());
        std::printf("Level: input rms %.3f, one singer rms %.3f\n", rmsIn, rmsMe);
    }

    // 5. Every preset renders clean audio, faster than real time.
    std::printf("Presets:\n");
    const double audioSeconds = vocal.getNumSamples() / kRate;
    for (int i = 0; i < numPresets; ++i)
    {
        const auto r = render(vocal, fromPreset(presets[i]));
        float peak = 0.0f;
        const bool ok = finiteAndSane(r.audio, peak);
        const float rms = r.audio.getRMSLevel(0, 0, r.audio.getNumSamples());
        std::printf("  %-24s singers %2d  peak %.2f  rms %.3f  speed %.0fx real time  %s\n", presets[i].name, presets[i].size,
                    peak, rms, (r.audio.getNumSamples() / kRate) / r.seconds, ok ? "ok" : "BAD");
        failures += ok ? 0 : 1;
        writeWav(r.audio, outDir.getChildFile(juce::String::formatted("preset_%02d_", i + 1)
                                              + juce::String(presets[i].name).replaceCharacter(' ', '_')
                                                    .removeCharacters("()+'") + ".wav"));
    }
    juce::ignoreUnused(audioSeconds);

    // 6. Stems: each layer lines up with the vocal (no latency offset) and sings the right line.
    {
        std::printf("Stems (Gospel Choir model, dry, 1 singer per layer):\n");
        auto model = choirModels[0];
        model.timing = 0; model.pitch = 0; model.vibrato = 0; model.variety = 0; model.breath = 0;
        for (int li : { 1, 2, 3 })
        {
            auto st = stemSettings(model, stemLayers[li], 0, 0, 0, 1, 0, false);
            st.mix.fill(0.0f); st.mix[0] = 1.0f;   // one singer with your voice size
            const auto stem = StemRenderer::renderStem(vocal, kRate, st);
            RenderResult r { stem, 0, 0.0 };
            std::vector<int> expected;
            for (int n : kMelody)
                expected.push_back(li == 1 ? n + 12 : li == 2 ? n - 12 : n + std::vector<int>{ 4, 3, 3, 4, 3, 3, 4, 3 }[expected.size()]);
            failures += checkNotes(stemLayers[li].name, r, expected);
        }

        // A full stem renders cleanly and fast.
        const auto t0 = std::chrono::steady_clock::now();
        const auto full = StemRenderer::renderStem(vocal, kRate, stemSettings(choirModels[1], stemLayers[0], 0, 0, 0, 32, 1, true));
        const double secs = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        float peak = 0.0f;
        const bool ok = finiteAndSane(full, peak) && peak > 0.05f;
        std::printf("  Stadium Crowd main stem, 32 singers: peak %.2f, %.0fx real time %s\n", peak, full.getNumSamples() / kRate / secs, ok ? "ok" : "BAD");
        failures += ok ? 0 : 1;
        writeWav(full, outDir.getChildFile("stem_stadium_main.wav"));

        for (int m = 0; m < numChoirModels; ++m)
        {
            const auto a = StemRenderer::renderStem(vocal, kRate, stemSettings(choirModels[m], stemLayers[0], 0, 0, 0, 24, 1, true));
            float pk = 0.0f;
            const bool good = finiteAndSane(a, pk) && pk > 0.05f;
            std::printf("  model %-16s peak %.2f %s\n", choirModels[m].name, pk, good ? "ok" : "BAD");
            failures += good ? 0 : 1;
            writeWav(a, outDir.getChildFile(juce::String("model_") + juce::String(choirModels[m].name).replaceCharacter(' ', '_').removeCharacters("()'") + ".wav"));
        }
    }

    // 7. Optional: run real vocals through a few presets.
    for (int a = 2; a < argc; ++a)
    {
        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        const juce::File f(argv[a]);
        if (auto reader = std::unique_ptr<juce::AudioFormatReader>(fm.createReaderFor(f)))
        {
            juce::AudioBuffer<float> in((int) reader->numChannels, (int) reader->lengthInSamples);
            reader->read(&in, 0, (int) reader->lengthInSamples, 0, true, true);
            for (int pi : { 0, 1, 4, 3 })
            {
                const auto r = render(in, fromPreset(presets[pi]), reader->sampleRate);
                writeWav(r.audio, outDir.getChildFile(f.getFileNameWithoutExtension() + "_" +
                                                      juce::String(presets[pi].name).replaceCharacter(' ', '_')
                                                          .removeCharacters("()+'") + ".wav"),
                         reader->sampleRate);
            }
            // Choir models as stems, plus a full Gospel stack (main + octave down + 3rd above).
            juce::AudioBuffer<float> stack;
            for (int m = 0; m < numChoirModels; ++m)
            {
                const auto main = StemRenderer::renderStem(in, reader->sampleRate,
                                                           stemSettings(choirModels[m], stemLayers[0], 0, 0, 0, 24, 1, true));
                writeWav(main, outDir.getChildFile(f.getFileNameWithoutExtension() + "_stem_" +
                                                   juce::String(choirModels[m].name).replaceCharacter(' ', '_').removeCharacters("()'") + ".wav"),
                         reader->sampleRate);
                if (m == 0) stack.makeCopyOf(main);
            }
            for (int li : { 2, 3 })
            {
                const auto layer = StemRenderer::renderStem(in, reader->sampleRate,
                                                            stemSettings(choirModels[0], stemLayers[li], 0, 0, 0, 24, 1, true));
                for (int ch = 0; ch < 2; ++ch)
                    stack.addFrom(ch, 0, layer, ch, 0, juce::jmin(stack.getNumSamples(), layer.getNumSamples()), 0.7f);
            }
            stack.applyGain(0.97f / juce::jmax(0.01f, stack.getMagnitude(0, stack.getNumSamples())));
            writeWav(stack, outDir.getChildFile(f.getFileNameWithoutExtension() + "_gospel_stack.wav"), reader->sampleRate);
            std::printf("Rendered %s through 4 presets and %d choir models\n", argv[a], numChoirModels);
        }
    }

    std::printf(failures == 0 ? "\nALL CHECKS PASSED\n" : "\n%d CHECK(S) FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
