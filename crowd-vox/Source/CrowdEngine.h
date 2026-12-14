// Crowd Vox DSP engine.
//
// Signal flow:
//   input -> mono -> pitch tracker (YIN) -> picks harmony intervals that fit the key/scale
//         -> N crowd voices, each: pitch shifter (harmony part + detune + drift)
//                                  + timing offset + own tone + pan + level
//         -> crowd low/high cut -> direct + venue (pre-delay, echo, reverb)
//   output = lead (dry) + crowd
#pragma once

#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_dsp/juce_dsp.h>

#include <array>
#include <atomic>
#include <cmath>
#include <random>
#include <vector>

namespace crowdvox
{

constexpr int kMaxVoices = 32;
constexpr float kTwoPi = 6.283185307179586f;

//==============================================================================
// Choices shown to the user (order matters: it is the parameter's index).

inline const juce::StringArray& keyNames()
{
    static const juce::StringArray n { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
    return n;
}

struct ScaleDef { const char* name; std::vector<int> steps; };

inline const std::vector<ScaleDef>& scales()
{
    static const std::vector<ScaleDef> s {
        { "Major",              { 0, 2, 4, 5, 7, 9, 11 } },
        { "Minor",              { 0, 2, 3, 5, 7, 8, 10 } },
        { "Harmonic Minor",     { 0, 2, 3, 5, 7, 8, 11 } },
        { "Dorian",             { 0, 2, 3, 5, 7, 9, 10 } },
        { "Mixolydian",         { 0, 2, 4, 5, 7, 9, 10 } },
        { "Major Pentatonic",   { 0, 2, 4, 7, 9 } },
        { "Minor Pentatonic",   { 0, 3, 5, 7, 10 } },
        { "Blues",              { 0, 3, 5, 6, 7, 10 } },
        { "Chromatic (exact)",  { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 } },
    };
    return s;
}

// Harmony parts, as the interval wanted from the sung note (semitones).
// The engine snaps each one to the nearest note in the chosen key and scale,
// so "3rd above" becomes a major or minor third as the song needs.
struct PartsDef { const char* name; std::vector<int> intervals; };

inline const std::vector<PartsDef>& partSets()
{
    static const std::vector<PartsDef> p {
        { "Doubles (unison only)",   { } },
        { "Sing-Along (some low)",   { 0, 0, -12 } },
        { "3rd Above",               { 4 } },
        { "3rd Below",               { -4 } },
        { "3rd + 5th Above",         { 4, 7 } },
        { "5th Above",               { 7 } },
        { "6th Below",               { -9 } },
        { "Octave Up + Down",        { 12, -12 } },
        { "Octave Down",             { -12 } },
        { "Power Chant (5th + Oct)", { 7, -12 } },
        { "Triad Stack",             { -12, 4, 7 } },
        { "Choir (4-part)",          { -12, -5, 4, 7 } },
    };
    return p;
}

struct VenueDef { const char* name; float roomSize, damping, preDelayMs, echoMs, echoFeedback, echoLevel; };

inline const std::vector<VenueDef>& venues()
{
    static const std::vector<VenueDef> v {
        { "Studio",  0.35f, 0.60f,  4.0f,   0.0f, 0.00f, 0.00f },
        { "Club",    0.58f, 0.50f, 12.0f,   0.0f, 0.00f, 0.00f },
        { "Church",  0.86f, 0.25f, 25.0f,   0.0f, 0.00f, 0.00f },
        { "Arena",   0.90f, 0.45f, 45.0f, 210.0f, 0.25f, 0.22f },
        { "Stadium", 0.96f, 0.35f, 70.0f, 340.0f, 0.35f, 0.30f },
    };
    return v;
}

//==============================================================================
struct Settings
{
    float leadDb = 0.0f;      // -60 = off
    float crowdDb = -2.0f;    // -60 = off
    int   key = 0;
    int   scale = 0;
    int   parts = 0;
    bool  unison = true;
    int   size = 12;          // number of crowd voices
    float spread = 0.8f;      // 0..1 stereo width
    float looseness = 0.4f;   // 0..1 timing spread
    float detuneCents = 15.0f;
    float variation = 0.6f;   // 0..1 how different the singers sound
    int   venue = 0;
    float room = 0.3f;        // 0..1 reverb amount
    float distance = 0.2f;    // 0..1 how far away the crowd is
    float lowCutHz = 120.0f;
    float highCutHz = 12000.0f;
};

//==============================================================================
// sin^2 window lookup, used for the pitch shifter crossfades.
class Window
{
public:
    Window()
    {
        for (int i = 0; i <= kSize; ++i)
        {
            const float s = std::sin(3.14159265f * (float) i / (float) kSize);
            table[(size_t) i] = s * s;
        }
    }

    float operator() (float phase) const noexcept   // phase in [0, 1)
    {
        const float x = phase * (float) kSize;
        const int i = juce::jlimit(0, kSize - 1, (int) x);
        const float f = x - (float) i;
        return table[(size_t) i] + f * (table[(size_t) i + 1] - table[(size_t) i]);
    }

private:
    static constexpr int kSize = 1024;
    std::array<float, kSize + 1> table {};
};

//==============================================================================
// Two-tap delay-line pitch shifter with an extra (timing) delay.
class PitchShifter
{
public:
    void prepare(double sampleRate, int maxExtraDelaySamples)
    {
        windowLen = (float) (sampleRate * 0.040);
        const int need = (int) windowLen + maxExtraDelaySamples + 16;
        int size = 1;
        while (size < need) size <<= 1;
        buffer.assign((size_t) size, 0.0f);
        mask = size - 1;
        reset();
    }

    void reset()
    {
        std::fill(buffer.begin(), buffer.end(), 0.0f);
        writePos = 0;
        phase = 0.0f;
    }

    float process(float in, float ratio, float extraDelay, const Window& win) noexcept
    {
        buffer[(size_t) writePos] = in;

        phase += (1.0f - ratio) / windowLen;
        phase -= std::floor(phase);
        float phase2 = phase + 0.5f;
        if (phase2 >= 1.0f) phase2 -= 1.0f;

        const float y = read(phase  * windowLen + extraDelay) * win(phase)
                      + read(phase2 * windowLen + extraDelay) * win(phase2);

        writePos = (writePos + 1) & mask;
        return y;
    }

private:
    float read(float delay) const noexcept
    {
        const float rp = (float) writePos - (delay + 3.0f);
        const float fl = std::floor(rp);
        const int i = (int) fl;
        const float f = rp - fl;

        const float xm1 = buffer[(size_t) ((i - 1) & mask)];
        const float x0  = buffer[(size_t) ( i      & mask)];
        const float x1  = buffer[(size_t) ((i + 1) & mask)];
        const float x2  = buffer[(size_t) ((i + 2) & mask)];

        // 4-point Hermite
        const float c1 = 0.5f * (x1 - xm1);
        const float c2 = xm1 - 2.5f * x0 + 2.0f * x1 - 0.5f * x2;
        const float c3 = 0.5f * (x2 - xm1) + 1.5f * (x0 - x1);
        return ((c3 * f + c2) * f + c1) * f + x0;
    }

    std::vector<float> buffer;
    int mask = 0, writePos = 0;
    float windowLen = 1.0f, phase = 0.0f;
};

//==============================================================================
// YIN pitch tracker running on a decimated (~11 kHz) copy of the input.
class PitchTracker
{
public:
    void prepare(double sampleRate)
    {
        factor = juce::jmax(1, (int) std::round(sampleRate / 11025.0));
        decimatedRate = sampleRate / factor;
        lpCoef = (float) std::exp(-kTwoPi * 2000.0 / sampleRate);
        reset();
    }

    void reset()
    {
        ring.fill(0.0f);
        pos = count = hop = 0;
        acc = lp1 = lp2 = 0.0f;
        voiced = false;
        midi = -1.0f;
        hasNewResult = false;
    }

    void push(float x) noexcept
    {
        lp1 = x + lpCoef * (lp1 - x);
        lp2 = lp1 + lpCoef * (lp2 - lp1);
        acc += lp2;

        if (++count >= factor)
        {
            ring[(size_t) pos] = acc / (float) factor;
            pos = (pos + 1) & (kRing - 1);
            count = 0;
            acc = 0.0f;

            if (++hop >= kHop)
            {
                hop = 0;
                analyse();
            }
        }
    }

    bool  isVoiced() const noexcept { return voiced; }
    float getMidi() const noexcept  { return midi; }
    bool  takeNewResult() noexcept  { const bool r = hasNewResult; hasNewResult = false; return r; }

private:
    static constexpr int kRing = 1024, kWin = 512, kHop = 96;

    void analyse() noexcept
    {
        for (int i = 0; i < kRing; ++i)
            frame[(size_t) i] = ring[(size_t) ((pos + i) & (kRing - 1))];

        const int minTau = juce::jmax(2, (int) (decimatedRate / 1100.0));
        const int maxTau = juce::jmin(kRing - kWin - 2, (int) (decimatedRate / 65.0));
        const int start = kRing - kWin - maxTau - 1;

        double energy = 0.0;
        for (int j = 0; j < kWin; ++j)
            energy += (double) frame[(size_t) (start + j)] * frame[(size_t) (start + j)];

        hasNewResult = true;

        if (std::sqrt(energy / kWin) < 0.004)   // about -48 dBFS: silence or breath
        {
            voiced = false;
            return;
        }

        cmnd[0] = 1.0f;
        double running = 0.0;
        for (int tau = 1; tau <= maxTau; ++tau)
        {
            double d = 0.0;
            const float* a = frame.data() + start;
            const float* b = a + tau;
            for (int j = 0; j < kWin; ++j)
            {
                const float diff = a[j] - b[j];
                d += (double) diff * diff;
            }
            running += d;
            cmnd[(size_t) tau] = running > 0.0 ? (float) (d * tau / running) : 1.0f;
        }

        int best = -1;
        for (int tau = minTau; tau < maxTau; ++tau)
        {
            if (cmnd[(size_t) tau] < 0.15f)
            {
                while (tau + 1 < maxTau && cmnd[(size_t) tau + 1] < cmnd[(size_t) tau])
                    ++tau;
                best = tau;
                break;
            }
        }

        if (best < 0)
        {
            float minVal = 1.0f;
            for (int tau = minTau; tau < maxTau; ++tau)
                if (cmnd[(size_t) tau] < minVal) { minVal = cmnd[(size_t) tau]; best = tau; }

            if (minVal > 0.3f) { voiced = false; return; }
        }

        float tauF = (float) best;
        if (best > 1 && best < maxTau)
        {
            const float s0 = cmnd[(size_t) best - 1], s1 = cmnd[(size_t) best], s2 = cmnd[(size_t) best + 1];
            const float denom = s0 - 2.0f * s1 + s2;
            if (std::abs(denom) > 1.0e-9f)
                tauF += juce::jlimit(-0.5f, 0.5f, 0.5f * (s0 - s2) / denom);
        }

        const float freq = (float) decimatedRate / tauF;
        midi = 69.0f + 12.0f * std::log2(freq / 440.0f);
        voiced = true;
    }

    std::array<float, kRing> ring {}, frame {};
    std::array<float, kRing> cmnd {};
    int factor = 1, pos = 0, count = 0, hop = 0;
    double decimatedRate = 11025.0;
    float lpCoef = 0.0f, lp1 = 0.0f, lp2 = 0.0f, acc = 0.0f;
    bool voiced = false, hasNewResult = false;
    float midi = -1.0f;
};

//==============================================================================
class CrowdEngine
{
public:
    CrowdEngine()
    {
        // Every singer gets fixed random traits, so a session always sounds the same.
        std::mt19937 rng(20061984u);
        std::uniform_real_distribution<float> uni(0.0f, 1.0f);

        for (int i = 0; i < kMaxVoices; ++i)
        {
            auto& v = voices[(size_t) i];
            v.rDetune     = uni(rng) * 2.0f - 1.0f;
            v.rDriftRate  = 0.08f + 0.45f * uni(rng);
            v.driftPhase  = kTwoPi * uni(rng);
            v.rDelay      = uni(rng);
            v.rDelayRate  = 0.05f + 0.30f * uni(rng);
            v.delayPhase  = kTwoPi * uni(rng);
            v.rPan        = 0.25f + 0.75f * uni(rng);
            v.panSign     = (i % 2 == 0) ? -1.0f : 1.0f;
            v.rGain       = uni(rng);
            v.rDark       = uni(rng);
            v.rThin       = uni(rng);
        }
    }

    void prepare(double newSampleRate, int maxBlockSize)
    {
        sampleRate = newSampleRate;

        const int maxDelay = (int) (sampleRate * 0.090) + 8;   // up to ~70 ms timing + modulation
        for (auto& v : voices)
            v.shifter.prepare(sampleRate, maxDelay);

        tracker.prepare(sampleRate);

        juce::dsp::ProcessSpec spec { sampleRate, (juce::uint32) maxBlockSize, 2 };
        lowCut.prepare(spec);
        lowCut.setType(juce::dsp::StateVariableTPTFilterType::highpass);
        highCut.prepare(spec);
        highCut.setType(juce::dsp::StateVariableTPTFilterType::lowpass);

        reverb.setSampleRate(sampleRate);

        const int lineLen = (int) (sampleRate * 0.5) + 4;
        preDelayL.assign((size_t) lineLen, 0.0f);
        preDelayR.assign((size_t) lineLen, 0.0f);
        echoL.assign((size_t) lineLen, 0.0f);
        echoR.assign((size_t) lineLen, 0.0f);

        directL.assign((size_t) maxBlockSize, 0.0f);
        directR.assign((size_t) maxBlockSize, 0.0f);
        wetL.assign((size_t) maxBlockSize, 0.0f);
        wetR.assign((size_t) maxBlockSize, 0.0f);

        leadGain.reset(sampleRate, 0.03);
        crowdGain.reset(sampleRate, 0.03);
        normGain.reset(sampleRate, 0.08);
        for (auto& v : voices)
            v.active.reset(sampleRate, 0.06);

        smoothedDelayCoef = (float) std::exp(-1.0 / (0.010 * sampleRate));
        glideCoef = (float) std::exp(-(double) kControlRate / (0.030 * sampleRate));

        reset();
        applySettings(true);
    }

    void reset()
    {
        for (auto& v : voices)
        {
            v.shifter.reset();
            v.lp = v.hp = 0.0f;
            v.delay = -1.0f;
        }
        tracker.reset();
        lowCut.reset();
        highCut.reset();
        reverb.reset();
        std::fill(preDelayL.begin(), preDelayL.end(), 0.0f);
        std::fill(preDelayR.begin(), preDelayR.end(), 0.0f);
        std::fill(echoL.begin(), echoL.end(), 0.0f);
        std::fill(echoR.begin(), echoR.end(), 0.0f);
        lineWrite = 0;
        echoLpL = echoLpR = 0.0f;
        srcNote = -1;
        partShift.fill(0.0f);
        partTarget.fill(0.0f);
        controlCountdown = 0;
        detectedMidi.store(-1.0f);
    }

    void setSettings(const Settings& s) { settings = s; applySettings(false); }

    // Reads `numIn` input channels from `buffer` and writes the result to its first two channels
    // (or the first channel when the buffer is mono).
    void process(juce::AudioBuffer<float>& buffer, int numIn)
    {
        const int n = buffer.getNumSamples();
        const int numOut = buffer.getNumChannels();
        if (n == 0 || numOut == 0) return;

        if (n > (int) directL.size())
        {
            directL.resize((size_t) n); directR.resize((size_t) n);
            wetL.resize((size_t) n);    wetR.resize((size_t) n);
        }

        float* chL = buffer.getWritePointer(0);
        float* chR = numOut > 1 ? buffer.getWritePointer(1) : nullptr;
        const bool stereoIn = numIn > 1 && chR != nullptr;

        const auto& venue = venues()[(size_t) juce::jlimit(0, (int) venues().size() - 1, settings.venue)];
        const int lineLen = (int) preDelayL.size();
        const int preDelaySamples = juce::jlimit(1, lineLen - 1, (int) (venue.preDelayMs * 0.001 * sampleRate));
        const int echoSamples = juce::jlimit(1, lineLen - 1, (int) (venue.echoMs * 0.001 * sampleRate));
        const bool useEcho = venue.echoLevel > 0.0f;
        const float echoLpA = 1.0f - std::exp(-kTwoPi * 2500.0f / (float) sampleRate);

        const float direct = 1.0f - 0.75f * settings.distance;
        const float send = juce::jlimit(0.0f, 1.0f, settings.room + 0.4f * settings.distance);

        for (int s = 0; s < n; ++s)
        {
            const float inL = chL[s];
            const float inR = stereoIn ? chR[s] : inL;
            const float mono = 0.5f * (inL + inR);

            tracker.push(mono);

            if (--controlCountdown <= 0)
            {
                controlCountdown = kControlRate;
                updateControl();
            }

            float cl = 0.0f, cr = 0.0f;

            for (int i = 0; i < kMaxVoices; ++i)
            {
                auto& v = voices[(size_t) i];
                if (! v.running) continue;

                const float act = v.active.getNextValue();
                v.delay = v.delayTarget + smoothedDelayCoef * (v.delay - v.delayTarget);

                float y = v.shifter.process(mono, v.ratio, v.delay, window);
                v.lp += v.lpA * (y - v.lp);
                v.hp += v.hpA * (v.lp - v.hp);
                y = (v.lp - v.hp) * v.level * act;

                cl += y * v.panL;
                cr += y * v.panR;
            }

            const float g = normGain.getNextValue();
            cl = highCut.processSample(0, lowCut.processSample(0, cl * g));
            cr = highCut.processSample(1, lowCut.processSample(1, cr * g));

            directL[(size_t) s] = cl * direct;
            directR[(size_t) s] = cr * direct;

            // Venue: pre-delay feeds the reverb; an echo bounces back off the far stands.
            preDelayL[(size_t) lineWrite] = cl * send;
            preDelayR[(size_t) lineWrite] = cr * send;
            const int preRead = (lineWrite - preDelaySamples + lineLen) % lineLen;
            const float pl = preDelayL[(size_t) preRead];
            const float pr = preDelayR[(size_t) preRead];

            float el = 0.0f, er = 0.0f;
            if (useEcho)
            {
                const int echoRead = (lineWrite - echoSamples + lineLen) % lineLen;
                el = echoL[(size_t) echoRead];
                er = echoR[(size_t) echoRead];
                echoLpL += echoLpA * (el - echoLpL);
                echoLpR += echoLpA * (er - echoLpR);
                echoL[(size_t) lineWrite] = pl + echoLpR * venue.echoFeedback;   // ping-pong
                echoR[(size_t) lineWrite] = pr + echoLpL * venue.echoFeedback;
            }
            else
            {
                echoL[(size_t) lineWrite] = echoR[(size_t) lineWrite] = 0.0f;
            }

            wetL[(size_t) s] = pl;
            wetR[(size_t) s] = pr;
            directL[(size_t) s] += echoLpL * venue.echoLevel * (useEcho ? 1.0f : 0.0f);
            directR[(size_t) s] += echoLpR * venue.echoLevel * (useEcho ? 1.0f : 0.0f);

            lineWrite = (lineWrite + 1) % lineLen;
        }

        reverb.processStereo(wetL.data(), wetR.data(), n);

        for (int s = 0; s < n; ++s)
        {
            const float lg = leadGain.getNextValue();
            const float cg = crowdGain.getNextValue();
            const float inL = chL[s];
            const float inR = stereoIn ? chR[s] : inL;

            const float crowdL = (directL[(size_t) s] + wetL[(size_t) s]) * cg;
            const float crowdR = (directR[(size_t) s] + wetR[(size_t) s]) * cg;

            if (chR != nullptr)
            {
                chL[s] = inL * lg + crowdL;
                chR[s] = inR * lg + crowdR;
            }
            else
            {
                chL[s] = inL * lg + 0.5f * (crowdL + crowdR);
            }
        }
    }

    // For the display: last detected pitch as a MIDI note number, or -1.
    float getDetectedMidi() const noexcept { return detectedMidi.load(); }

private:
    static constexpr int kControlRate = 16;

    struct Voice
    {
        PitchShifter shifter;
        juce::SmoothedValue<float> active;
        bool running = false;

        // fixed random traits
        float rDetune = 0, rDriftRate = 0, driftPhase = 0, rDelay = 0, rDelayRate = 0, delayPhase = 0;
        float rPan = 0, panSign = 1, rGain = 0, rDark = 0, rThin = 0;

        // current state
        float ratio = 1.0f, delay = -1.0f, delayTarget = 0.0f;
        float panL = 0.707f, panR = 0.707f, level = 1.0f;
        float lpA = 1.0f, hpA = 0.0f, lp = 0.0f, hp = 0.0f;
        int part = 0;
    };

    static float dbToGain(float db) { return db <= -59.9f ? 0.0f : juce::Decibels::decibelsToGain(db); }

    bool inScale(int note) const noexcept
    {
        const auto& steps = scales()[(size_t) juce::jlimit(0, (int) scales().size() - 1, settings.scale)].steps;
        const int pc = ((note - settings.key) % 12 + 12) % 12;
        for (int st : steps) if (st == pc) return true;
        return false;
    }

    int nearestScaleNote(float m) const noexcept
    {
        int best = (int) std::round(m);
        float bestDist = 1000.0f;
        for (int nn = (int) std::floor(m) - 3; nn <= (int) std::ceil(m) + 3; ++nn)
        {
            if (! inScale(nn)) continue;
            const float d = std::abs(m - (float) nn);
            if (d < bestDist) { bestDist = d; best = nn; }
        }
        return best;
    }

    // Moves the wanted interval to a note in the scale, preferring the smaller interval on a tie
    // (so +4 from D in C major gives F, a minor third).
    int snapTarget(int src, int interval) const noexcept
    {
        const int t = src + interval;
        if (inScale(t)) return t;
        for (int k = 1; k <= 6; ++k)
        {
            const int first  = interval >= 0 ? t - k : t + k;
            const int second = interval >= 0 ? t + k : t - k;
            if (inScale(first))  return first;
            if (inScale(second)) return second;
        }
        return t;
    }

    void rebuildParts()
    {
        partIntervals.clear();
        const auto& set = partSets()[(size_t) juce::jlimit(0, (int) partSets().size() - 1, settings.parts)];
        if (settings.unison || set.intervals.empty())
            partIntervals.push_back(0);
        for (int iv : set.intervals)
            partIntervals.push_back(iv);
    }

    void applySettings(bool immediate)
    {
        rebuildParts();

        const auto& venue = venues()[(size_t) juce::jlimit(0, (int) venues().size() - 1, settings.venue)];
        juce::Reverb::Parameters rp;
        rp.roomSize = venue.roomSize;
        rp.damping = juce::jlimit(0.0f, 1.0f, venue.damping + 0.3f * settings.distance);
        rp.wetLevel = 0.45f;
        rp.dryLevel = 0.0f;
        rp.width = juce::jlimit(0.0f, 1.0f, 0.4f + 0.6f * settings.spread);
        rp.freezeMode = 0.0f;
        reverb.setParameters(rp);

        lowCut.setCutoffFrequency(juce::jlimit(20.0f, 2000.0f, settings.lowCutHz));
        const float hc = settings.highCutHz * std::pow(0.3f, settings.distance);
        highCut.setCutoffFrequency(juce::jlimit(400.0f, (float) (sampleRate * 0.45), hc));

        const int size = juce::jlimit(1, kMaxVoices, settings.size);
        if (immediate)
        {
            leadGain.setCurrentAndTargetValue(dbToGain(settings.leadDb));
            crowdGain.setCurrentAndTargetValue(dbToGain(settings.crowdDb));
            normGain.setCurrentAndTargetValue(1.6f / std::sqrt((float) size + 1.0f));
        }
        else
        {
            leadGain.setTargetValue(dbToGain(settings.leadDb));
            crowdGain.setTargetValue(dbToGain(settings.crowdDb));
            normGain.setTargetValue(1.6f / std::sqrt((float) size + 1.0f));
        }

        for (int i = 0; i < kMaxVoices; ++i)
        {
            auto& v = voices[(size_t) i];
            const float target = i < size ? 1.0f : 0.0f;
            if (immediate) v.active.setCurrentAndTargetValue(target);
            else           v.active.setTargetValue(target);
            if (target > 0.0f) v.running = true;
            v.part = partIntervals.empty() ? 0 : i % (int) partIntervals.size();
        }
    }

    void updateControl()
    {
        // 1. Harmony: work out each part's shift from the note being sung.
        if (tracker.takeNewResult())
        {
            if (tracker.isVoiced())
            {
                const float m = tracker.getMidi();
                detectedMidi.store(m);
                const int cand = nearestScaleNote(m);
                if (srcNote < 0 || ! inScale(srcNote)
                    || std::abs(m - (float) srcNote) > std::abs(m - (float) cand) + 0.25f)
                    srcNote = cand;
            }
            else
            {
                detectedMidi.store(-1.0f);
            }
        }

        for (size_t p = 0; p < partIntervals.size() && p < partTarget.size(); ++p)
        {
            const int iv = partIntervals[p];
            if (iv == 0)            partTarget[p] = 0.0f;
            else if (srcNote < 0)   partTarget[p] = (float) iv;   // nothing heard yet
            else                    partTarget[p] = (float) (snapTarget(srcNote, iv) - srcNote);

            partShift[p] = partTarget[p] + glideCoef * (partShift[p] - partTarget[p]);
        }

        // 2. Each singer.
        const float dt = (float) kControlRate / (float) sampleRate;
        const int size = juce::jlimit(1, kMaxVoices, settings.size);
        const float v = settings.variation;

        for (auto& voice : voices)
        {
            if (! voice.running) continue;
            if (! voice.active.isSmoothing() && voice.active.getTargetValue() <= 0.0f)
            {
                voice.running = false;
                continue;
            }

            voice.driftPhase += kTwoPi * voice.rDriftRate * dt;
            if (voice.driftPhase > kTwoPi) voice.driftPhase -= kTwoPi;
            voice.delayPhase += kTwoPi * voice.rDelayRate * dt;
            if (voice.delayPhase > kTwoPi) voice.delayPhase -= kTwoPi;

            const float cents = settings.detuneCents * (voice.rDetune + 0.35f * std::sin(voice.driftPhase));
            const float shift = partShift[(size_t) juce::jlimit(0, (int) partShift.size() - 1, voice.part)];
            voice.ratio = std::exp2((shift + cents * 0.01f) / 12.0f);

            const float delayMs = 1.5f + settings.looseness * (60.0f * voice.rDelay + 3.0f * std::sin(voice.delayPhase));
            voice.delayTarget = juce::jmax(0.0f, delayMs * 0.001f * (float) sampleRate);
            if (voice.delay < 0.0f) voice.delay = voice.delayTarget;

            const float pan = size == 1 ? 0.0f : settings.spread * voice.panSign * voice.rPan;
            const float angle = (pan + 1.0f) * 0.25f * 3.14159265f;
            voice.panL = std::cos(angle);
            voice.panR = std::sin(angle);

            voice.level = 1.0f - 0.5f * v * voice.rGain;

            const float lpHz = 11000.0f * (1.0f - 0.7f * v * voice.rDark);
            const float hpHz = 70.0f + 260.0f * v * voice.rThin;
            voice.lpA = 1.0f - std::exp(-kTwoPi * lpHz / (float) sampleRate);
            voice.hpA = 1.0f - std::exp(-kTwoPi * hpHz / (float) sampleRate);
        }
    }

    Settings settings;
    double sampleRate = 44100.0;

    std::array<Voice, kMaxVoices> voices;
    Window window;
    PitchTracker tracker;

    std::vector<int> partIntervals { 0 };
    std::array<float, 8> partShift {}, partTarget {};
    int srcNote = -1;
    float glideCoef = 0.9f, smoothedDelayCoef = 0.99f;
    int controlCountdown = 0;

    juce::SmoothedValue<float> leadGain, crowdGain, normGain;
    juce::dsp::StateVariableTPTFilter<float> lowCut, highCut;
    juce::Reverb reverb;

    std::vector<float> preDelayL, preDelayR, echoL, echoR;
    int lineWrite = 0;
    float echoLpL = 0.0f, echoLpR = 0.0f;
    std::vector<float> directL, directR, wetL, wetR;

    std::atomic<float> detectedMidi { -1.0f };
};

} // namespace crowdvox
