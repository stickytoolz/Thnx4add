#pragma once

#include <array>
#include "CrowdEngine.h"

// Factory presets (live page) and choir models (Create Stems page).
// Values are in the parameters' own units; choices are indexes into the lists in CrowdEngine.h.
namespace crowdvox
{

struct Preset
{
    const char* name;
    int parts; bool melody; int registerMode;
    std::array<float, kNumSections> mix;   // Like Me, Soprano, Alto, Tenor, Baritone, Bass, Kids (0-100)
    int size;
    float width, distance, timing, pitch, vibrato, dynamics, variety, breath;
    int venue; float room, lowCut, highCut; int mic; float leadDb, crowdDb;
};

// parts:    0 None, 1 3rd Above, 2 3rd Below, 3 3rd+5th, 4 5th Above, 5 6th Below, 6 Triad
// register: 0 Natural Ranges, 1 Choir Intervals, 2 Same Note as Me
// venue:    0 Studio, 1 Club, 2 Church, 3 Arena, 4 Stadium
// mic:      0 Clean, 1 Vintage Tube, 2 Stage Dynamic, 3 Ribbon, 4 Bright Condenser, 5 Room
inline const Preset presets[] = {
    // name                   parts mel reg  Like Sop Alt Ten Bar Bas Kid  size wid dist time pitch vib dyn var breath venue room lowcut highcut mic lead crowd
    { "Stadium Sing-Along",     0, true, 0, {  0,  40, 80,100, 70, 40,  0 }, 48, 100, 55, 55, 22, 35, 60, 85, 45,   4,  55,  150, 11000, 0,  0,   0 },
    { "Football Terrace",       0, true, 0, {  0,   0, 10,100, 90, 60,  0 }, 56, 100, 65, 75, 30, 10, 70, 90, 55,   4,  45,  180,  9000, 0,  0,   0 },
    { "Concert Crowd",          0, true, 0, {  0,  70,100, 70, 40, 20, 10 }, 40,  95, 45, 50, 20, 40, 55, 80, 45,   3,  50,  150, 12000, 0,  0,   0 },
    { "Gang Vocals",            0, true, 2, { 30,   0,  0,100, 80, 40,  0 }, 10,  90, 10, 25, 12, 10, 50, 70, 40,   1,  25,  130, 13000, 2,  0,  -2 },
    { "Gospel Choir",           6, true, 0, {  0,  90, 90, 80, 60, 60,  0 }, 24,  90, 25, 15, 10, 50, 30, 60, 30,   2,  50,  110, 14000, 1,  0,  -1 },
    { "Classic Choir",          0, true, 1, {  0,  80, 80,100, 80, 80,  0 }, 20,  85, 30, 12,  8, 45, 25, 55, 25,   2,  55,  100, 13000, 1,  0,  -1 },
    { "Kids Choir",             0, true, 0, {  0,   0,  0,  0,  0,  0,100 }, 16,  85, 30, 20, 15, 35, 35, 60, 35,   2,  45,  200, 14000, 4,  0,  -2 },
    { "Men's Chant",            0, true, 0, {  0,   0,  0,100,100, 80,  0 }, 24,  90, 35, 30, 15, 15, 45, 75, 40,   2,  45,  120, 11000, 0,  0,  -1 },
    { "Women's Choir",          0, true, 0, {  0, 100, 90,  0,  0,  0,  0 }, 16,  85, 30, 15, 10, 55, 30, 60, 35,   2,  50,  180, 14000, 1,  0,  -2 },
    { "Wide Doubles",           0, true, 2, {100,   0,  0,  0,  0,  0,  0 },  4,  80,  0,  8,  8, 15, 20, 30, 15,   0,  10,  100, 15000, 0,  0,  -4 },
    { "Pop Harmony (3rds)",     1, true, 2, {100,   0,  0,  0,  0,  0,  0 },  6,  75,  0, 10,  8, 20, 20, 35, 20,   0,  20,  150, 15000, 0,  0,  -5 },
    { "Pop Stack (3rd + 5th)",  3, true, 2, {100,   0,  0,  0,  0,  0,  0 },  8,  85,  5, 12, 10, 20, 25, 40, 20,   0,  25,  150, 14000, 0,  0,  -5 },
};

inline constexpr int numPresets = (int) (sizeof(presets) / sizeof(presets[0]));

//==============================================================================
// Choir models for the Create Stems page.
struct ChoirModel
{
    const char* name;
    std::array<float, kNumSections> mix;   // 0-100
    int registerMode;
    float timing, pitch, vibrato, dynamics, variety, breath, grit;   // 0-100 (pitch in cents)
    int venue; float room, distance, width, lowCut, highCut;
};

inline const ChoirModel choirModels[] = {
    // name               Like Sop Alt Ten Bar Bas Kid  reg  time pitch vib dyn var breath grit venue room dist wid lowcut highcut
    { "Gospel Choir",    {  0, 90, 90, 80, 60, 60,  0 }, 0,  15,  10, 55, 30, 60,  30,   0,   2,  45,  25, 90, 110, 14000 },
    { "Stadium Crowd",   {  0, 40, 80,100, 70, 40,  0 }, 0,  55,  22, 30, 60, 85,  45,  10,   4,  55,  55,100, 150, 11000 },
    { "Shout (gang)",    {  0,  0,  0,100, 90, 50,  0 }, 2,  35,  35,  5, 70, 90,  70,  60,   1,  30,  15, 90, 150, 12000 },
    { "Kids Choir",      {  0,  0,  0,  0,  0,  0,100 }, 0,  20,  15, 35, 35, 60,  35,   0,   2,  45,  30, 85, 200, 14000 },
    { "Men's Choir",     {  0,  0,  0,100,100, 80,  0 }, 0,  20,  12, 40, 35, 65,  30,   0,   2,  45,  30, 90, 100, 12000 },
    { "Women's Choir",   {  0,100, 90,  0,  0,  0,  0 }, 0,  15,  10, 55, 30, 60,  35,   0,   2,  45,  25, 85, 180, 14000 },
    { "Classic Choir",   {  0, 80, 80,100, 80, 80,  0 }, 1,  12,   8, 45, 25, 55,  25,   0,   2,  50,  30, 85, 100, 13000 },
};

inline constexpr int numChoirModels = (int) (sizeof(choirModels) / sizeof(choirModels[0]));

// The layers the stem renderer can make. Octave layers sing your note an octave away
// with every section; the others are harmony lines snapped to the key.
struct StemLayer { const char* name; const char* id; int interval; bool sameNote; };

inline const StemLayer stemLayers[] = {
    { "Main Choir",  "main",      0,   false },
    { "Octave Up",   "octUp",     12,  true },
    { "Octave Down", "octDown",  -12,  true },
    { "3rd Above",   "thirdUp",   4,   false },
    { "3rd Below",   "thirdDown", -4,  false },
    { "5th Above",   "fifthUp",   7,   false },
    { "5th Below",   "fifthDown", -7,  false },
};

inline constexpr int numStemLayers = (int) (sizeof(stemLayers) / sizeof(stemLayers[0]));

// Settings for one stem.
inline Settings stemSettings(const ChoirModel& m, const StemLayer& layer, int key, int scale, int source,
                             int singers, int mic, bool withRoom)
{
    Settings s;
    s.key = key; s.scale = scale; s.source = source;
    for (int i = 0; i < kNumSections; ++i) s.mix[(size_t) i] = m.mix[(size_t) i] * 0.01f;
    s.registerMode = layer.sameNote ? 2 : m.registerMode;
    s.customIntervals = { layer.interval };
    s.size = singers;
    s.timing = m.timing * 0.01f; s.pitchCents = m.pitch; s.vibrato = m.vibrato * 0.01f;
    s.dynamics = m.dynamics * 0.01f; s.variety = m.variety * 0.01f;
    s.breath = m.breath * 0.01f; s.grit = m.grit * 0.01f;
    s.venue = m.venue; s.room = withRoom ? m.room * 0.01f : 0.0f;
    s.distance = m.distance * 0.01f; s.width = m.width * 0.01f;
    s.lowCutHz = m.lowCut; s.highCutHz = m.highCut;
    s.mic = mic;
    s.leadDb = -60.0f; s.crowdDb = 0.0f;
    return s;
}

} // namespace crowdvox
