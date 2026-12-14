// Crowd Vox DSP engine.
//
// Every singer in the crowd is rebuilt from your own vocal, one pitch period at a time
// (pitch-synchronous overlap-add, "PSOLA"). That lets each singer have:
//   - their own pitch (harmony part, octave, detune, drift, vibrato) without changing the vowel sound,
//   - their own voice size ("formants": bass, tenor, alto, soprano...) without changing the pitch,
//   - their own timing that keeps wandering (they arrive early/late on each word, never in lock-step),
//   - their own loudness, tone and place on the stage (left/right, near/far).
//
// Signal flow:
//   input -> analysis (pitch tracker + pitch marks + history buffer)
//         -> up to 64 singers, each placing grains from the history buffer
//         -> direct bus + reverb send bus -> low/high cut -> venue (pre-delay, echo, reverb)
//   output = lead (delayed by the plugin latency so everything lines up) + crowd
#pragma once

#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_dsp/juce_dsp.h>

#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <vector>

namespace crowdvox
{

constexpr int kMaxVoices = 64;
constexpr int kNumSections = 7;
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

// Extra harmony lines, as the interval wanted from the sung note (semitones).
// Each is snapped to the nearest note in the chosen key and scale.
struct PartsDef { const char* name; std::vector<int> intervals; };

inline const std::vector<PartsDef>& partSets()
{
    static const std::vector<PartsDef> p {
        { "None (melody only)",      { } },
        { "3rd Above",               { 4 } },
        { "3rd Below",               { -4 } },
        { "3rd + 5th Above",         { 4, 7 } },
        { "5th Above",               { 7 } },
        { "6th Below",               { -9 } },
        { "Triad (3rd + 5th)",       { 4, 7, -5 } },
    };
    return p;
}

// Who is in the crowd. `tract` is the relative size of the voice (formants):
// bigger number = smaller, brighter voice. `centre` is the note this section is comfortable
// singing around; `choirInterval` is its fixed interval in "Choir Intervals" mode.
struct SectionDef { const char* name; float tract; float centre; int choirInterval; };

inline const std::array<SectionDef, kNumSections>& sections()
{
    static const std::array<SectionDef, kNumSections> s { {
        { "Like Me",   0.0f,  0.0f,   0 },   // your own voice size, your octave
        { "Soprano",   1.24f, 70.0f,  12 },
        { "Alto",      1.16f, 64.0f,  7 },
        { "Tenor",     1.00f, 57.0f,  0 },
        { "Baritone",  0.94f, 52.0f, -5 },
        { "Bass",      0.87f, 47.0f, -12 },
        { "Kids",      1.36f, 72.0f,  12 },
    } };
    return s;
}

inline const juce::StringArray& registerNames()
{
    static const juce::StringArray n { "Natural Ranges", "Choir Intervals", "Same Note as Me" };
    return n;
}

inline const juce::StringArray& sourceNames()
{
    static const juce::StringArray n { "Male", "Female" };
    return n;
}

struct VenueDef { const char* name; float size, rt60, damping, preDelayMs, echoMs, echoFeedback, echoLevel; };

inline const std::vector<VenueDef>& venues()
{
    static const std::vector<VenueDef> v {
        { "Studio",  0.45f, 0.6f, 0.60f,  4.0f,   0.0f, 0.00f, 0.00f },
        { "Club",    0.80f, 1.3f, 0.50f, 12.0f,   0.0f, 0.00f, 0.00f },
        { "Church",  1.50f, 3.4f, 0.30f, 25.0f,   0.0f, 0.00f, 0.00f },
        { "Arena",   1.90f, 2.8f, 0.45f, 45.0f, 210.0f, 0.25f, 0.22f },
        { "Stadium", 2.30f, 3.8f, 0.40f, 70.0f, 340.0f, 0.35f, 0.30f },
    };
    return v;
}

// Microphone colour on the crowd: high-pass, low shelf, presence peak, high shelf.
struct MicDef { const char* name; float hpHz, lowHz, lowDb, peakHz, peakDb, peakQ, highHz, highDb; };

inline const std::vector<MicDef>& mics()
{
    static const std::vector<MicDef> m {
        { "Clean",             20.0f, 200.0f,  0.0f, 3000.0f,  0.0f, 1.0f, 10000.0f,  0.0f },
        { "Vintage Tube",      30.0f, 180.0f,  2.0f, 4500.0f,  2.0f, 0.8f, 11000.0f, -1.5f },
        { "Stage Dynamic",     90.0f, 250.0f, -1.0f, 4500.0f,  4.0f, 1.0f, 10000.0f, -6.0f },
        { "Ribbon",            40.0f, 150.0f,  2.5f, 2500.0f, -1.0f, 0.7f,  6000.0f, -7.0f },
        { "Bright Condenser",  40.0f, 200.0f,  0.0f, 8000.0f,  3.0f, 0.7f, 12000.0f,  3.0f },
        { "Room (far)",       120.0f, 300.0f, -2.0f, 1500.0f,  1.5f, 0.6f,  8000.0f, -5.0f },
    };
    return m;
}

//==============================================================================
struct Settings
{
    float leadDb = 0.0f;       // -60 = off
    float crowdDb = 0.0f;      // -60 = off
    int   key = 0, scale = 0, parts = 0;
    bool  melody = true;       // crowd sings your melody (besides any harmony parts)
    int   registerMode = 0;    // 0 natural, 1 choir intervals, 2 same note
    int   source = 0;          // 0 male, 1 female (your voice)
    std::array<float, kNumSections> mix { 0.0f, 0.6f, 0.8f, 1.0f, 0.6f, 0.4f, 0.0f };   // 0..1 each
    int   size = 24;           // singers
    float width = 0.9f;        // 0..1
    float distance = 0.4f;     // 0..1 how far back the crowd stands
    float timing = 0.5f;       // 0..1
    float pitchCents = 18.0f;  // 0..50
    float vibrato = 0.4f;      // 0..1
    float dynamics = 0.5f;     // 0..1
    float variety = 0.7f;      // 0..1 how different the singers' voices are
    float breath = 0.4f;       // 0..1 how airy/breathy the singers are
    float grit = 0.0f;         // 0..1 shouting rasp
    int   mic = 0;
    int   venue = 4;
    float room = 0.5f;         // 0..1
    float lowCutHz = 120.0f;
    float highCutHz = 12000.0f;
    // When not empty, these are the exact lines the crowd sings (semitones from your note,
    // snapped to the key), replacing parts/melody. Used by the stem renderer.
    std::vector<int> customIntervals;
};

//==============================================================================
struct Rng
{
    uint32_t s = 0x9E3779B9u;
    float next() noexcept   // [0, 1)
    {
        s ^= s << 13; s ^= s >> 17; s ^= s << 5;
        return (float) (s >> 8) * (1.0f / 16777216.0f);
    }
    float bipolar() noexcept { return next() * 2.0f - 1.0f; }
};

// A value that wanders to a new random target every so often and glides there.
struct Wander
{
    float value = 0.0f, target = 0.0f, timer = 0.0f;
    void step(float dt, float minHold, float maxHold, float tau, Rng& r) noexcept
    {
        timer -= dt;
        if (timer <= 0.0f)
        {
            target = r.bipolar();
            timer = minHold + (maxHold - minHold) * r.next();
        }
        value = target + std::exp(-dt / tau) * (value - target);
    }
};

// Hann window lookup.
class Window
{
public:
    Window()
    {
        for (int i = 0; i <= kSize; ++i)
            table[(size_t) i] = 0.5f - 0.5f * std::cos(kTwoPi * (float) i / (float) kSize);
    }
    float operator() (float phase) const noexcept   // phase in [0, 1]
    {
        const float x = juce::jlimit(0.0f, 1.0f, phase) * (float) (kSize - 1);
        const int i = (int) x;
        const float f = x - (float) i;
        return table[(size_t) i] + f * (table[(size_t) i + 1] - table[(size_t) i]);
    }
private:
    static constexpr int kSize = 2048;
    std::array<float, kSize + 1> table {};
};

//==============================================================================
// Standard RBJ biquad.
struct Biquad
{
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;

    float process(float x) noexcept
    {
        const float y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
    void reset() noexcept { z1 = z2 = 0.0f; }

    void set(double nb0, double nb1, double nb2, double na0, double na1, double na2) noexcept
    {
        b0 = (float) (nb0 / na0); b1 = (float) (nb1 / na0); b2 = (float) (nb2 / na0);
        a1 = (float) (na1 / na0); a2 = (float) (na2 / na0);
    }
    void setPeak(double sr, double f, double q, double db) noexcept
    {
        const double A = std::pow(10.0, db / 40.0), w = 2.0 * juce::MathConstants<double>::pi * f / sr;
        const double al = std::sin(w) / (2.0 * q), c = std::cos(w);
        set(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
    }
    void setLowShelf(double sr, double f, double db) noexcept
    {
        const double A = std::pow(10.0, db / 40.0), w = 2.0 * juce::MathConstants<double>::pi * f / sr;
        const double c = std::cos(w), al = std::sin(w) / 2.0 * std::sqrt(2.0), sa = 2.0 * std::sqrt(A) * al;
        set(A * ((A + 1) - (A - 1) * c + sa), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sa),
            (A + 1) + (A - 1) * c + sa, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sa);
    }
    void setHighShelf(double sr, double f, double db) noexcept
    {
        const double A = std::pow(10.0, db / 40.0), w = 2.0 * juce::MathConstants<double>::pi * f / sr;
        const double c = std::cos(w), al = std::sin(w) / 2.0 * std::sqrt(2.0), sa = 2.0 * std::sqrt(A) * al;
        set(A * ((A + 1) + (A - 1) * c + sa), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sa),
            (A + 1) - (A - 1) * c + sa, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sa);
    }
    void setHighPass(double sr, double f, double q = 0.7071) noexcept
    {
        const double w = 2.0 * juce::MathConstants<double>::pi * f / sr, c = std::cos(w), al = std::sin(w) / (2.0 * q);
        set((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
    }
};

//==============================================================================
// Feedback-delay-network reverb: 8 lines, Householder mixing, input diffusion,
// damping in the loop and slow modulation so long tails stay smooth (no metallic ring).
class FdnReverb
{
public:
    void prepare(double sampleRate)
    {
        sr = sampleRate;
        const int maxLen = (int) (sr * 0.2) + 16;
        for (auto& l : lines) l.assign((size_t) maxLen, 0.0f);
        const float apMs[4] = { 4.7f, 3.6f, 12.7f, 9.3f };
        for (int i = 0; i < 4; ++i)
        {
            apL[(size_t) i].init((int) (apMs[i] * 0.001 * sr), 0.7f);
            apR[(size_t) i].init((int) (apMs[i] * 1.13f * 0.001 * sr), 0.7f);
        }
        setVenue(1.0f, 2.0f, 0.4f, 1.0f);
        reset();
    }

    void reset()
    {
        for (auto& l : lines) std::fill(l.begin(), l.end(), 0.0f);
        for (auto& a : apL) a.clear();
        for (auto& a : apR) a.clear();
        pos = 0;
        lp.fill(0.0f);
        lfo = 0.0f;
    }

    void setVenue(float size, float rt60, float damping, float newWidth)
    {
        static const float baseMs[kLines] = { 31.3f, 37.9f, 41.9f, 47.3f, 53.9f, 61.1f, 67.9f, 74.3f };
        const int maxLen = (int) lines[0].size() - 8;
        for (int i = 0; i < kLines; ++i)
        {
            len[(size_t) i] = juce::jlimit(16.0f, (float) maxLen - 12.0f, baseMs[i] * 0.001f * (float) sr * size);
            gain[(size_t) i] = std::pow(10.0f, -3.0f * len[(size_t) i] / (juce::jmax(0.1f, rt60) * (float) sr));
        }
        const float dampHz = 1800.0f + (1.0f - damping) * 9000.0f;
        lpA = 1.0f - std::exp(-kTwoPi * dampHz / (float) sr);
        width = newWidth;
    }

    // In place: the send signal in, the reverb out.
    void process(float* l, float* r, int n) noexcept
    {
        const int size = (int) lines[0].size();
        const float lfoInc = kTwoPi * 0.31f / (float) sr;
        const float modDepth = (float) sr * 0.0004f;
        for (int s = 0; s < n; ++s)
        {
            float inL = l[s], inR = r[s];
            for (auto& a : apL) inL = a.process(inL);
            for (auto& a : apR) inR = a.process(inR);

            lfo += lfoInc;
            if (lfo > kTwoPi) lfo -= kTwoPi;

            std::array<float, kLines> out {};
            float sum = 0.0f;
            for (int i = 0; i < kLines; ++i)
            {
                float d = len[(size_t) i];
                if (i == 0) d += modDepth * std::sin(lfo);
                if (i == 5) d += modDepth * std::sin(lfo * 1.37f + 1.0f);
                const float rp = (float) pos - d;
                const float fl = std::floor(rp);
                const int i0 = ((int) fl % size + size) % size;
                const int i1 = (i0 + 1) % size;
                const float fr = rp - fl;
                const float o = lines[(size_t) i][(size_t) i0] + fr * (lines[(size_t) i][(size_t) i1] - lines[(size_t) i][(size_t) i0]);
                out[(size_t) i] = o;
                lp[(size_t) i] += lpA * (o - lp[(size_t) i]);
                sum += lp[(size_t) i] * gain[(size_t) i];
            }
            const float hh = sum * (2.0f / (float) kLines);
            for (int i = 0; i < kLines; ++i)
            {
                const float in = (i & 1) ? inR : inL;
                lines[(size_t) i][(size_t) pos] = lp[(size_t) i] * gain[(size_t) i] - hh + in * ((i & 2) ? 0.35f : -0.35f);
            }
            pos = (pos + 1) % size;

            const float wl = 0.35f * (out[0] + out[2] + out[4] + out[6]);
            const float wr = 0.35f * (out[1] + out[3] + out[5] + out[7]);
            const float mid = 0.5f * (wl + wr), side = 0.5f * (wl - wr) * width;
            l[s] = mid + side;
            r[s] = mid - side;
        }
    }

private:
    static constexpr int kLines = 8;

    struct Allpass
    {
        std::vector<float> buf; int p = 0; float g = 0.7f;
        void init(int length, float gain) { buf.assign((size_t) juce::jmax(1, length), 0.0f); g = gain; p = 0; }
        void clear() { std::fill(buf.begin(), buf.end(), 0.0f); p = 0; }
        float process(float x) noexcept
        {
            const float d = buf[(size_t) p];
            const float y = -g * x + d;
            buf[(size_t) p] = x + g * y;
            p = (p + 1) % (int) buf.size();
            return y;
        }
    };

    double sr = 44100.0;
    std::array<std::vector<float>, kLines> lines;
    std::array<float, kLines> len {}, gain {}, lp {};
    std::array<Allpass, 4> apL, apR;
    float lpA = 0.3f, width = 1.0f, lfo = 0.0f;
    int pos = 0;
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
        freq = 0.0f;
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

    bool  isVoiced() const noexcept    { return voiced; }
    float getMidi() const noexcept     { return midi; }
    float getFrequency() const noexcept { return freq; }
    bool  takeNewResult() noexcept     { const bool r = hasNewResult; hasNewResult = false; return r; }

private:
    static constexpr int kRing = 1024, kWin = 512, kHop = 64;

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

        // Octave check: a strong 2nd harmonic can make half the real period look good.
        // If double the period is a clearly better match, the voice is an octave lower.
        for (int pass = 0; pass < 2; ++pass)
        {
            const int lo2 = (int) (best * 1.8f), hi2 = juce::jmin(maxTau - 1, (int) (best * 2.2f));
            if (lo2 >= hi2) break;
            int best2 = lo2;
            for (int tau = lo2; tau <= hi2; ++tau)
                if (cmnd[(size_t) tau] < cmnd[(size_t) best2]) best2 = tau;
            if (cmnd[(size_t) best] > 0.04f && cmnd[(size_t) best2] < 0.35f * cmnd[(size_t) best])
                best = best2;
            else
                break;
        }

        float tauF = (float) best;
        if (best > 1 && best < maxTau)
        {
            const float s0 = cmnd[(size_t) best - 1], s1 = cmnd[(size_t) best], s2 = cmnd[(size_t) best + 1];
            const float denom = s0 - 2.0f * s1 + s2;
            if (std::abs(denom) > 1.0e-9f)
                tauF += juce::jlimit(-0.5f, 0.5f, 0.5f * (s0 - s2) / denom);
        }

        freq = (float) decimatedRate / tauF;
        midi = 69.0f + 12.0f * std::log2(freq / 440.0f);
        voiced = true;
    }

    std::array<float, kRing> ring {}, frame {}, cmnd {};
    int factor = 1, pos = 0, count = 0, hop = 0;
    double decimatedRate = 11025.0;
    float lpCoef = 0.0f, lp1 = 0.0f, lp2 = 0.0f, acc = 0.0f;
    bool voiced = false, hasNewResult = false;
    float midi = -1.0f, freq = 0.0f;
};

//==============================================================================
// Keeps a history of the input and marks one point per pitch period ("pitch marks").
// Singers build their voices from short windowed slices centred on these marks.
class Analyzer
{
public:
    struct Mark { int64_t pos = 0; float period = 100.0f; bool voiced = false; };

    void prepare(double sr)
    {
        sampleRate = sr;
        tracker.prepare(sr);
        unvoicedPeriod = (float) (sr * 0.006);
        minPeriod = (float) (sr / 1100.0);
        maxPeriod = (float) (sr / 60.0);
        peakLpA = 1.0f - (float) std::exp(-kTwoPi * 900.0 / sr);
        reset();
    }

    void reset()
    {
        buffer.fill(0.0f);
        peakBuf.fill(0.0f);
        count = 0;
        markCount = 0;
        pk1 = pk2 = 0.0f;
        tracker.reset();
    }

    void push(float x) noexcept
    {
        const int64_t n = count;
        buffer[(size_t) (n & kMask)] = x;
        pk1 += peakLpA * (x - pk1);
        pk2 += peakLpA * (pk1 - pk2);
        peakBuf[(size_t) (n & kMask)] = pk2;
        tracker.push(x);
        ++count;

        if (markCount == 0) { addMark(n, unvoicedPeriod, false); return; }

        // Catch up if we have fallen far behind (e.g. after a long silence).
        const Mark& last = mark(markCount - 1);
        if (n - last.pos > (int64_t) (4.0f * maxPeriod))
        {
            addMark(n - (int64_t) maxPeriod, unvoicedPeriod, false);
            return;
        }

        if (tracker.isVoiced() && tracker.getFrequency() > 0.0f)
        {
            const float T = juce::jlimit(minPeriod, maxPeriod, (float) sampleRate / tracker.getFrequency());
            const int64_t lo = last.pos + (int64_t) (0.75f * T);
            const int64_t hi = last.pos + (int64_t) (1.25f * T);
            if (n < hi) return;

            int64_t best = lo;
            float bestVal = -1.0e9f;
            for (int64_t k = lo; k <= hi; ++k)
            {
                const float v = peakBuf[(size_t) (k & kMask)];
                if (v > bestVal) { bestVal = v; best = k; }
            }
            addMark(best, T, true);
        }
        else if (n >= last.pos + (int64_t) unvoicedPeriod)
        {
            addMark(last.pos + (int64_t) unvoicedPeriod, unvoicedPeriod, false);
        }
    }

    // 4-point Hermite read at an absolute sample position.
    float read(double p) const noexcept
    {
        const double fl = std::floor(p);
        const int64_t i = (int64_t) fl;
        const float f = (float) (p - fl);
        const float xm1 = buffer[(size_t) ((i - 1) & kMask)];
        const float x0  = buffer[(size_t) ( i      & kMask)];
        const float x1  = buffer[(size_t) ((i + 1) & kMask)];
        const float x2  = buffer[(size_t) ((i + 2) & kMask)];
        const float c1 = 0.5f * (x1 - xm1);
        const float c2 = xm1 - 2.5f * x0 + 2.0f * x1 - 0.5f * x2;
        const float c3 = 0.5f * (x2 - xm1) + 1.5f * (x0 - x1);
        return ((c3 * f + c2) * f + c1) * f + x0;
    }

    // Mark nearest to time t. `cursor` is the caller's own search position (kept between calls).
    const Mark& nearestMark(double t, int64_t& cursor) const noexcept
    {
        const int64_t oldest = juce::jmax<int64_t>(0, markCount - kMarks + 4);
        cursor = juce::jlimit<int64_t>(oldest, markCount - 1, cursor);
        while (cursor + 1 < markCount && (double) mark(cursor + 1).pos <= t) ++cursor;
        while (cursor > oldest && (double) mark(cursor).pos > t) --cursor;

        if (cursor + 1 < markCount
            && std::abs((double) mark(cursor + 1).pos - t) < std::abs((double) mark(cursor).pos - t))
            return mark(cursor + 1);
        return mark(cursor);
    }

    int64_t samplesWritten() const noexcept { return count; }
    float maxPeriodSamples() const noexcept { return maxPeriod; }
    PitchTracker tracker;

    static constexpr int kBufferSize = 1 << 17;

private:
    static constexpr int64_t kMask = kBufferSize - 1;
    static constexpr int64_t kMarks = 8192;

    const Mark& mark(int64_t i) const noexcept { return marks[(size_t) (i & (kMarks - 1))]; }
    void addMark(int64_t pos, float period, bool voiced) noexcept
    {
        marks[(size_t) (markCount & (kMarks - 1))] = { pos, period, voiced };
        ++markCount;
    }

    double sampleRate = 44100.0;
    std::array<float, kBufferSize> buffer {}, peakBuf {};
    std::array<Mark, (size_t) kMarks> marks {};
    int64_t count = 0, markCount = 0;
    float unvoicedPeriod = 264.0f, minPeriod = 40.0f, maxPeriod = 735.0f;
    float peakLpA = 0.1f, pk1 = 0.0f, pk2 = 0.0f;
};

//==============================================================================
class CrowdEngine
{
public:
    CrowdEngine()
    {
        // Each singer gets fixed traits, so a session always sounds the same.
        Rng r;
        r.s = 20061984u;
        for (int i = 0; i < kMaxVoices; ++i)
        {
            auto& v = voices[(size_t) i];
            v.rng.s = 1234567u + 7919u * (uint32_t) i;
            v.rDetune   = r.bipolar();
            v.rBaseMs   = r.next();
            v.rVibRate  = 4.6f + 1.8f * r.next();
            v.rVibDepth = 0.4f + 0.6f * r.next();
            v.vibPhase  = kTwoPi * r.next();
            v.rForm     = r.bipolar();
            v.rLevel    = r.next();
            v.rDark     = r.next();
            v.rThin     = r.next();
            v.rGlide    = r.next();
            v.rBreath   = r.next();
            // Each singer's own vocal-tract "signature": a resonance up where voices ring (2-4 kHz)
            // and one in the body of the voice (300-900 Hz), each boosted or cut.
            v.rSigF1    = r.next();
            v.rSigG1    = r.bipolar();
            v.rSigF2    = r.next();
            v.rSigG2    = r.bipolar();
            // Spread singers evenly over the stage, then jitter: x in [-1, 1], depth in [0, 1].
            // (a different sequence from the one that picks sections, so sections mix across the stage)
            const float gx = std::fmod(0.13f + (float) i * 0.7548776662f, 1.0f);
            const float gy = std::fmod(0.37f + (float) i * 0.5698402910f, 1.0f);
            stageX[(size_t) i].store(juce::jlimit(-1.0f, 1.0f, gx * 2.0f - 1.0f + 0.08f * r.bipolar()));
            stageY[(size_t) i].store(juce::jlimit(0.0f, 1.0f, gy + 0.05f * r.bipolar()));
        }
    }

    void prepare(double newSampleRate, int maxBlockSize)
    {
        sampleRate = newSampleRate;
        partIntervals.reserve(16);
        lastSignatureVariety = -1.0f;
        lastMic = -1;
        latency = (int) std::ceil(sampleRate * 0.050);   // room for one long pitch period either side
        breathEnvA = 1.0f - (float) std::exp(-1.0 / (0.010 * sampleRate));
        breathLpA = 1.0f - (float) std::exp(-kTwoPi * 1200.0 / sampleRate);
        breathTopA = 1.0f - (float) std::exp(-kTwoPi * 5500.0 / sampleRate);

        analyzer.prepare(sampleRate);

        juce::dsp::ProcessSpec spec { sampleRate, (juce::uint32) maxBlockSize, 4 };
        lowCut.prepare(spec);
        lowCut.setType(juce::dsp::StateVariableTPTFilterType::highpass);
        highCut.prepare(spec);
        highCut.setType(juce::dsp::StateVariableTPTFilterType::lowpass);

        reverb.prepare(sampleRate);

        const int lineLen = (int) (sampleRate * 0.5) + 4;
        preDelayL.assign((size_t) lineLen, 0.0f);
        preDelayR.assign((size_t) lineLen, 0.0f);
        echoL.assign((size_t) lineLen, 0.0f);
        echoR.assign((size_t) lineLen, 0.0f);
        leadL.assign((size_t) latency + 1, 0.0f);
        leadR.assign((size_t) latency + 1, 0.0f);
        ensureBlock(maxBlockSize);

        leadGain.reset(sampleRate, 0.03);
        crowdGain.reset(sampleRate, 0.03);
        normGain.reset(sampleRate, 0.10);
        for (auto& v : voices)
            v.active.reset(sampleRate, 0.08);

        reset();
        applySettings(true);
    }

    void reset()
    {
        analyzer.reset();
        for (auto& v : voices)
        {
            v.numGrains = 0;
            v.nextSynth = 0.0;
            v.markCursor = 0;
            v.lp = v.hp = 0.0f;
            v.delay = -1.0f;
            v.semis = 0.0f;
            v.formant = -1.0f;
            v.gain = 0.0f;
        }
        lowCut.reset();
        for (auto& b : micL) b.reset();
        for (auto& b : micR) b.reset();
        highCut.reset();
        reverb.reset();
        std::fill(preDelayL.begin(), preDelayL.end(), 0.0f);
        std::fill(preDelayR.begin(), preDelayR.end(), 0.0f);
        std::fill(echoL.begin(), echoL.end(), 0.0f);
        std::fill(echoR.begin(), echoR.end(), 0.0f);
        std::fill(leadL.begin(), leadL.end(), 0.0f);
        std::fill(leadR.begin(), leadR.end(), 0.0f);
        lineWrite = leadWrite = 0;
        echoLpL = echoLpR = 0.0f;
        srcNote = -1;
        partShift.fill(0.0f);
        sectionOct.fill(0);
        haveOctaves = false;
        silentTime = 1.0f;
        controlCountdown = 0;
        detectedMidi.store(-1.0f);
    }

    void setSettings(const Settings& s) { settings = s; applySettings(false); }

    int getLatencySamples() const noexcept { return latency; }

    // Reads `numIn` input channels from `buffer` and writes the result to its first two channels
    // (or the first channel when the buffer is mono).
    void process(juce::AudioBuffer<float>& buffer, int numIn)
    {
        const int n = buffer.getNumSamples();
        const int numOut = buffer.getNumChannels();
        if (n == 0 || numOut == 0) return;
        ensureBlock(n);

        float* chL = buffer.getWritePointer(0);
        float* chR = numOut > 1 ? buffer.getWritePointer(1) : nullptr;
        const bool stereoIn = numIn > 1 && chR != nullptr;

        for (int s = 0; s < n; ++s)
        {
            const float inL = chL[s];
            const float inR = stereoIn ? chR[s] : inL;

            analyzer.push(0.5f * (inL + inR));
            const int64_t now = analyzer.samplesWritten() - 1;

            // The lead is delayed by the latency so the crowd can line up with it.
            leadL[(size_t) leadWrite] = inL;
            leadR[(size_t) leadWrite] = inR;
            leadWrite = (leadWrite + 1) % (int) leadL.size();
            dryL[(size_t) s] = leadL[(size_t) leadWrite];
            dryR[(size_t) s] = leadR[(size_t) leadWrite];

            if (--controlCountdown <= 0)
            {
                controlCountdown = kControlRate;
                updateControl();
            }

            float dl = 0.0f, dr = 0.0f, sl = 0.0f, sr = 0.0f;

            for (auto& v : voices)
            {
                if (! v.running) continue;

                float y = renderVoice(v, now);

                // Breath: air noise that follows this singer's own syllables.
                v.breathEnv += breathEnvA * (std::abs(y) - v.breathEnv);
                const float noise = v.rng.bipolar();
                v.breathLp += breathLpA * (noise - v.breathLp);          // remove the lows...
                v.breathTop += breathTopA * ((noise - v.breathLp) - v.breathTop);   // ...and the fizz
                y += v.breathTop * v.breathEnv * v.breathAmt;

                // Their own vocal tract, then shout rasp.
                y = v.sig2.process(v.sig1.process(y));
                if (v.drive > 1.01f) y = std::tanh(y * v.drive) * v.driveNorm;

                v.lp += v.lpA * (y - v.lp);
                v.hp += v.hpA * (v.lp - v.hp);
                v.gain += 0.003f * (v.gainTarget - v.gain);
                y = (v.lp - v.hp) * v.gain * v.active.getNextValue();

                dl += y * v.directL;  dr += y * v.directR;
                sl += y * v.sendL;    sr += y * v.sendR;
            }

            const float g = normGain.getNextValue();
            directL[(size_t) s] = highCut.processSample(0, lowCut.processSample(0, dl * g));
            directR[(size_t) s] = highCut.processSample(1, lowCut.processSample(1, dr * g));
            wetL[(size_t) s]    = highCut.processSample(2, lowCut.processSample(2, sl * g));
            wetR[(size_t) s]    = highCut.processSample(3, lowCut.processSample(3, sr * g));
        }

        applyVenue(n);
        reverb.process(wetL.data(), wetR.data(), n);

        for (int s = 0; s < n; ++s)
        {
            const float lg = leadGain.getNextValue();
            const float cg = crowdGain.getNextValue();
            float crowdL = (directL[(size_t) s] + wetL[(size_t) s]) * cg;
            float crowdR = (directR[(size_t) s] + wetR[(size_t) s]) * cg;
            for (auto& b : micL) crowdL = b.process(crowdL);
            for (auto& b : micR) crowdR = b.process(crowdR);

            if (chR != nullptr)
            {
                chL[s] = dryL[(size_t) s] * lg + crowdL;
                chR[s] = dryR[(size_t) s] * lg + crowdR;
            }
            else
            {
                chL[s] = dryL[(size_t) s] * lg + 0.5f * (crowdL + crowdR);
            }
        }
    }

    // For the display.
    float getDetectedMidi() const noexcept { return detectedMidi.load(); }

    // Where each singer stands: x -1 (left) .. 1 (right), y 0 (front) .. 1 (back).
    // The editor may move singers; the processor saves these with the project.
    std::array<std::atomic<float>, kMaxVoices> stageX, stageY;
    // Which section each singer belongs to (for drawing the stage).
    std::array<std::atomic<int>, kMaxVoices> singerSection {};

private:
    static constexpr int kControlRate = 32;
    static constexpr int kMaxGrains = 8;

    struct Grain { double start = 0.0; float rate = 1.0f, invLen = 1.0f, gain = 1.0f; int len = 0, pos = 0; };

    struct Voice
    {
        std::array<Grain, kMaxGrains> grains {};
        int numGrains = 0;
        double nextSynth = 0.0;
        int64_t markCursor = 0;
        juce::SmoothedValue<float> active;
        bool running = false;
        Rng rng;

        // fixed traits
        float rDetune = 0, rBaseMs = 0, rVibRate = 5, rVibDepth = 1, vibPhase = 0;
        float rForm = 0, rLevel = 0, rDark = 0, rThin = 0, rGlide = 0;
        float rBreath = 0, rSigF1 = 0, rSigG1 = 0, rSigF2 = 0, rSigG2 = 0;
        Biquad sig1, sig2;
        float breathEnv = 0.0f, breathLp = 0.0f, breathTop = 0.0f, breathAmt = 0.0f, drive = 1.0f, driveNorm = 1.0f;

        // wandering traits
        Wander timing, drift, level;

        // current state
        int section = 3, part = 0;
        float delay = -1.0f, delayTarget = 0.0f;
        float semis = 0.0f, ratio = 1.0f, formant = -1.0f;
        float gain = 0.0f, gainTarget = 0.0f;
        float directL = 0.5f, directR = 0.5f, sendL = 0.0f, sendR = 0.0f;
        float lpA = 1.0f, hpA = 0.0f, lp = 0.0f, hp = 0.0f;
    };

    void ensureBlock(int n)
    {
        if ((int) directL.size() >= n) return;
        for (auto* v : { &directL, &directR, &wetL, &wetR, &dryL, &dryR })
            v->assign((size_t) n, 0.0f);
    }

    static float dbToGain(float db) { return db <= -59.9f ? 0.0f : juce::Decibels::decibelsToGain(db); }

    //==========================================================================
    float renderVoice(Voice& v, int64_t now) noexcept
    {
        if ((double) now >= v.nextSynth)
            spawnGrain(v, now);

        float y = 0.0f;
        for (int g = 0; g < v.numGrains;)
        {
            auto& gr = v.grains[(size_t) g];
            const double src = gr.start + (double) gr.pos * gr.rate;
            y += analyzer.read(src) * window((float) gr.pos * gr.invLen) * gr.gain;
            if (++gr.pos >= gr.len)
                v.grains[(size_t) g] = v.grains[(size_t) --v.numGrains];
            else
                ++g;
        }
        return y;
    }

    void spawnGrain(Voice& v, int64_t now) noexcept
    {
        const double t = (double) now - (double) latency - (double) juce::jmax(0.0f, v.delay);
        const auto& m = analyzer.nearestMark(t, v.markCursor);

        const float T = m.period;
        const float f = m.voiced ? v.formant : 1.0f + 0.5f * (v.formant - 1.0f);
        const float r = v.ratio;

        float spacing, gain;
        int len;
        if (m.voiced)
        {
            spacing = T / r;              // new pitch: grains closer together = higher
            len = (int) (2.0f * T / f);   // squeezed grains = smaller voice (formants up)
            gain = juce::jlimit(0.25f, 2.5f, f / r);
        }
        else
        {
            spacing = T;                  // breaths and consonants: keep their natural speed
            len = (int) (2.0f * T);
            gain = 1.0f;
        }
        len = juce::jmax(8, len);

        if (v.numGrains < kMaxGrains)
        {
            auto& gr = v.grains[(size_t) v.numGrains++];
            gr.rate = f;
            gr.len = len;
            gr.invLen = 1.0f / (float) len;
            gr.pos = 0;
            gr.gain = gain * (1.0f + shimmer * v.rng.bipolar());   // cycle-to-cycle loudness wobble
            gr.start = (double) m.pos - 0.5 * (double) len * (double) f;
        }

        if (m.voiced) spacing *= 1.0f + jitter * v.rng.bipolar();   // cycle-to-cycle pitch wobble
        v.nextSynth += juce::jmax(16.0f, spacing);
        if (v.nextSynth < (double) now) v.nextSynth = (double) now + juce::jmax(16.0f, spacing);
    }

    //==========================================================================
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

    // Moves the wanted interval onto a note in the scale, preferring the smaller interval on a tie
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

    void applySettings(bool immediate)
    {
        // Harmony lines
        partIntervals.clear();
        if (! settings.customIntervals.empty())
        {
            for (int iv : settings.customIntervals)
                if (partIntervals.size() < 8) partIntervals.push_back(iv);
        }
        else
        {
            const auto& set = partSets()[(size_t) juce::jlimit(0, (int) partSets().size() - 1, settings.parts)];
            if (settings.melody || set.intervals.empty())
                partIntervals.push_back(0);
            for (int iv : set.intervals)
                partIntervals.push_back(iv);
        }

        // Natural roughness: real voices never repeat a cycle exactly.
        jitter = 0.003f + 0.009f * settings.variety + 0.02f * settings.grit;
        shimmer = 0.04f + 0.10f * settings.variety + 0.15f * settings.grit;

        // Microphone
        if (settings.mic != lastMic)
        {
            lastMic = settings.mic;
            const auto& mc = mics()[(size_t) juce::jlimit(0, (int) mics().size() - 1, settings.mic)];
            for (auto* bank : { &micL, &micR })
            {
                (*bank)[0].setHighPass(sampleRate, mc.hpHz);
                (*bank)[1].setLowShelf(sampleRate, mc.lowHz, mc.lowDb);
                (*bank)[2].setPeak(sampleRate, mc.peakHz, mc.peakQ, mc.peakDb);
                (*bank)[3].setHighShelf(sampleRate, juce::jmin((double) mc.highHz, sampleRate * 0.45), mc.highDb);
            }
        }

        // Each singer's vocal tract signature (only recomputed when Variety moves).
        if (std::abs(settings.variety - lastSignatureVariety) > 0.005f)
        {
            lastSignatureVariety = settings.variety;
            for (auto& v : voices)
            {
                v.sig1.setPeak(sampleRate, 2000.0 + 2200.0 * v.rSigF1, 1.6, 4.0 * settings.variety * v.rSigG1 - 1.0 * settings.variety);
                v.sig2.setPeak(sampleRate, 300.0 + 600.0 * v.rSigF2, 1.2, 4.0 * settings.variety * v.rSigG2);
            }
        }

        // Venue
        const auto& venue = venues()[(size_t) juce::jlimit(0, (int) venues().size() - 1, settings.venue)];
        reverb.setVenue(venue.size, venue.rt60, juce::jlimit(0.0f, 1.0f, venue.damping + 0.25f * settings.distance),
                        juce::jlimit(0.0f, 1.0f, 0.4f + 0.6f * settings.width));

        lowCut.setCutoffFrequency(juce::jlimit(20.0f, 2000.0f, settings.lowCutHz));
        highCut.setCutoffFrequency(juce::jlimit(1000.0f, (float) (sampleRate * 0.45), settings.highCutHz));

        // Who sings what: spread singers over the sections in proportion to the faders.
        float total = 0.0f;
        for (float w : settings.mix) total += juce::jmax(0.0f, w);
        std::array<float, kNumSections> cumulative {};
        float acc = 0.0f;
        for (int i = 0; i < kNumSections; ++i)
        {
            acc += total > 0.0f ? juce::jmax(0.0f, settings.mix[(size_t) i]) / total : (i == 0 ? 1.0f : 0.0f);
            cumulative[(size_t) i] = acc;
        }

        const int size = juce::jlimit(1, kMaxVoices, settings.size);
        const int numParts = juce::jmax(1, (int) partIntervals.size());
        for (int i = 0; i < kMaxVoices; ++i)
        {
            auto& v = voices[(size_t) i];
            const float u = std::fmod(0.5f + (float) i * 0.6180339887f, 1.0f);
            int sec = kNumSections - 1;
            for (int k = 0; k < kNumSections; ++k)
                if (u < cumulative[(size_t) k]) { sec = k; break; }
            v.section = sec;
            singerSection[(size_t) i].store(sec);
            v.part = (i / 1) % numParts;

            const float target = i < size ? 1.0f : 0.0f;
            if (immediate) v.active.setCurrentAndTargetValue(target);
            else           v.active.setTargetValue(target);
            if (target > 0.0f && ! v.running)
            {
                v.running = true;
                v.nextSynth = (double) analyzer.samplesWritten();
                v.numGrains = 0;
            }
        }

        const float norm = 1.3f / std::sqrt((float) size);
        if (immediate)
        {
            leadGain.setCurrentAndTargetValue(dbToGain(settings.leadDb));
            crowdGain.setCurrentAndTargetValue(dbToGain(settings.crowdDb));
            normGain.setCurrentAndTargetValue(norm);
        }
        else
        {
            leadGain.setTargetValue(dbToGain(settings.leadDb));
            crowdGain.setTargetValue(dbToGain(settings.crowdDb));
            normGain.setTargetValue(norm);
        }
    }

    void updateControl()
    {
        const float dt = (float) kControlRate / (float) sampleRate;
        auto& tracker = analyzer.tracker;

        // 1. What note is being sung, and what each harmony line and section should do.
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

                // Sections pick their octave at the start of each phrase, then stay there.
                if (! haveOctaves || silentTime > 0.15f)
                {
                    for (int s = 0; s < kNumSections; ++s)
                        sectionOct[(size_t) s] = pickOctave(s, m);
                    haveOctaves = true;
                }
                silentTime = 0.0f;
            }
            else
            {
                detectedMidi.store(-1.0f);
            }
        }
        if (! tracker.isVoiced()) silentTime += dt;

        const float glide = std::exp(-dt / 0.03f);
        for (size_t p = 0; p < partIntervals.size() && p < partShift.size(); ++p)
        {
            const int iv = partIntervals[p];
            float target;
            if (iv == 0)          target = 0.0f;
            else if (srcNote < 0) target = (float) iv;
            else                  target = (float) (snapTarget(srcNote, iv) - srcNote);
            partShift[p] = target + glide * (partShift[p] - target);
        }

        // 2. Each singer.
        const int size = juce::jlimit(1, kMaxVoices, settings.size);
        const float var = settings.variety;
        const float sourceTract = settings.source == 1 ? 1.16f : 1.0f;

        for (int i = 0; i < kMaxVoices; ++i)
        {
            auto& v = voices[(size_t) i];
            if (! v.running) continue;
            if (! v.active.isSmoothing() && v.active.getTargetValue() <= 0.0f)
            {
                v.running = false;
                v.numGrains = 0;
                continue;
            }

            v.timing.step(dt, 0.35f, 1.6f, 0.25f, v.rng);
            v.drift.step(dt, 0.6f, 2.5f, 0.5f, v.rng);
            v.level.step(dt, 0.25f, 1.0f, 0.12f, v.rng);

            // Timing: everyone a little apart, plus a wandering lag that grows with Timing.
            const float wander = 0.5f * (v.timing.value + 1.0f);
            const float delayMs = 0.5f + 6.0f * v.rBaseMs + settings.timing * 110.0f * std::pow(wander, 1.4f);
            v.delayTarget = delayMs * 0.001f * (float) sampleRate;
            if (v.delay < 0.0f) v.delay = v.delayTarget;
            v.delay = v.delayTarget + std::exp(-dt / 0.2f) * (v.delay - v.delayTarget);

            // Pitch: harmony line + section octave + own offset, drift and vibrato.
            v.vibPhase += kTwoPi * v.rVibRate * dt;
            if (v.vibPhase > kTwoPi) v.vibPhase -= kTwoPi;
            const float cents = settings.pitchCents * (0.7f * v.rDetune + 0.6f * v.drift.value)
                              + settings.vibrato * v.rVibDepth * 35.0f * std::sin(v.vibPhase);

            const int part = juce::jlimit(0, (int) partShift.size() - 1, v.part);
            const float semisTarget = 12.0f * (float) sectionOct[(size_t) v.section] + sectionInterval(v.section)
                                    + partShift[(size_t) part] + cents * 0.01f;
            const float glideTau = 0.015f + 0.08f * v.rGlide * (0.3f + var);
            v.semis = semisTarget + std::exp(-dt / glideTau) * (v.semis - semisTarget);
            v.ratio = juce::jlimit(0.2f, 4.0f, std::exp2(v.semis / 12.0f));

            // Voice size.
            const auto& sec = sections()[(size_t) v.section];
            const float tract = v.section == 0 ? sourceTract : sec.tract;
            const float formantTarget = juce::jlimit(0.7f, 1.5f, tract / sourceTract * (1.0f + 0.07f * var * v.rForm));
            if (v.formant < 0.0f) v.formant = formantTarget;
            v.formant = formantTarget + std::exp(-dt / 0.05f) * (v.formant - formantTarget);

            // Place on stage: pan, and distance (quieter, duller, more reverb at the back).
            const float x = size == 1 ? 0.0f : stageX[(size_t) i].load() * settings.width;
            const float d = juce::jlimit(0.0f, 1.0f, settings.distance * (0.35f + 0.65f * stageY[(size_t) i].load()));
            const float angle = (x + 1.0f) * 0.25f * 3.14159265f;
            const float pl = std::cos(angle), pr = std::sin(angle);
            const float direct = 1.0f / (1.0f + 3.0f * d);
            const float send = settings.room * (0.5f + 0.9f * d);
            v.directL = pl * direct; v.directR = pr * direct;
            v.sendL = pl * send;     v.sendR = pr * send;

            const float levelDb = settings.dynamics * 5.0f * v.level.value - 4.0f * var * v.rLevel;
            v.gainTarget = juce::Decibels::decibelsToGain(levelDb);
            if (v.gain <= 0.0f) v.gain = v.gainTarget;

            const float lpHz = 12000.0f * (1.0f - 0.7f * d) * (1.0f - 0.45f * var * v.rDark);
            const float hpHz = 70.0f + 200.0f * var * v.rThin;
            v.breathAmt = settings.breath * (0.3f + 0.7f * v.rBreath) * 0.5f;
            v.drive = 1.0f + 8.0f * settings.grit * (0.5f + 0.5f * v.rBreath);
            v.driveNorm = 1.0f / std::tanh(v.drive * 0.25f) * 0.25f;
            v.lpA = 1.0f - std::exp(-kTwoPi * lpHz / (float) sampleRate);
            v.hpA = 1.0f - std::exp(-kTwoPi * hpHz / (float) sampleRate);
        }
    }

    float sectionInterval(int section) const noexcept
    {
        if (settings.registerMode != 1) return 0.0f;
        const int iv = sections()[(size_t) section].choirInterval;
        if (iv == 0 || std::abs(iv) == 12 || srcNote < 0) return (float) iv;
        return (float) (snapTarget(srcNote, iv) - srcNote);   // keep the 5ths/4ths in key
    }

    int pickOctave(int section, float midi) const noexcept
    {
        if (section == 0 || settings.registerMode != 0) return 0;
        const float centre = sections()[(size_t) section].centre;
        int best = 0;
        float bestDist = 1000.0f;
        for (int oct = -2; oct <= 1; ++oct)
        {
            const float d = std::abs(midi + 12.0f * (float) oct - centre);
            if (d < bestDist - 0.01f) { bestDist = d; best = oct; }
        }
        return best;
    }

    void applyVenue(int n)
    {
        const auto& venue = venues()[(size_t) juce::jlimit(0, (int) venues().size() - 1, settings.venue)];
        const int lineLen = (int) preDelayL.size();
        const int preDelaySamples = juce::jlimit(1, lineLen - 1, (int) (venue.preDelayMs * 0.001 * sampleRate));
        const int echoSamples = juce::jlimit(1, lineLen - 1, (int) (venue.echoMs * 0.001 * sampleRate));
        const bool useEcho = venue.echoLevel > 0.0f;
        const float echoLpA = 1.0f - std::exp(-kTwoPi * 2500.0f / (float) sampleRate);

        for (int s = 0; s < n; ++s)
        {
            preDelayL[(size_t) lineWrite] = wetL[(size_t) s];
            preDelayR[(size_t) lineWrite] = wetR[(size_t) s];
            const int preRead = (lineWrite - preDelaySamples + lineLen) % lineLen;
            const float pl = preDelayL[(size_t) preRead];
            const float pr = preDelayR[(size_t) preRead];

            if (useEcho)
            {
                const int echoRead = (lineWrite - echoSamples + lineLen) % lineLen;
                echoLpL += echoLpA * (echoL[(size_t) echoRead] - echoLpL);
                echoLpR += echoLpA * (echoR[(size_t) echoRead] - echoLpR);
                echoL[(size_t) lineWrite] = pl + echoLpR * venue.echoFeedback;   // ping-pong
                echoR[(size_t) lineWrite] = pr + echoLpL * venue.echoFeedback;
                directL[(size_t) s] += echoLpL * venue.echoLevel;
                directR[(size_t) s] += echoLpR * venue.echoLevel;
            }
            else
            {
                echoL[(size_t) lineWrite] = echoR[(size_t) lineWrite] = 0.0f;
            }

            wetL[(size_t) s] = pl;
            wetR[(size_t) s] = pr;
            lineWrite = (lineWrite + 1) % lineLen;
        }
    }

    Settings settings;
    double sampleRate = 44100.0;
    int latency = 2205;

    Analyzer analyzer;
    std::array<Voice, kMaxVoices> voices;
    Window window;

    std::vector<int> partIntervals { 0 };
    std::array<float, 8> partShift {};
    std::array<int, kNumSections> sectionOct {};
    bool haveOctaves = false;
    float silentTime = 1.0f;
    int srcNote = -1;
    int controlCountdown = 0;

    juce::SmoothedValue<float> leadGain, crowdGain, normGain;
    juce::dsp::StateVariableTPTFilter<float> lowCut, highCut;
    FdnReverb reverb;
    std::array<Biquad, 4> micL, micR;
    int lastMic = -1;
    float lastSignatureVariety = -1.0f;
    float jitter = 0.005f, shimmer = 0.08f;
    float breathEnvA = 0.003f, breathLpA = 0.2f, breathTopA = 0.5f;

    std::vector<float> preDelayL, preDelayR, echoL, echoR, leadL, leadR;
    int lineWrite = 0, leadWrite = 0;
    float echoLpL = 0.0f, echoLpR = 0.0f;
    std::vector<float> directL, directR, wetL, wetR, dryL, dryR;

    std::atomic<float> detectedMidi { -1.0f };
};

} // namespace crowdvox
