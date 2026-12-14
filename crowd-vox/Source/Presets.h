#pragma once

// Factory presets. Values are in the parameters' own units; choices are indexes into
// the lists in CrowdEngine.h (parts, venue).
namespace crowdvox
{

struct Preset
{
    const char* name;
    int parts; bool unison; int size;
    float spread, looseness, detune, variation;
    int venue; float room, distance;
    float lowCut, highCut, leadDb, crowdDb;
};

// parts:  0 Doubles, 1 Sing-Along, 2 3rd Above, 3 3rd Below, 4 3rd+5th, 5 5th Above, 6 6th Below,
//         7 Octave Up+Down, 8 Octave Down, 9 Power Chant, 10 Triad Stack, 11 Choir
// venue:  0 Studio, 1 Club, 2 Church, 3 Arena, 4 Stadium
inline const Preset presets[] = {
    // name                  parts uni  size spread loose detune var  venue room dist  lowcut highcut lead crowd
    { "Stadium Sing-Along",    1, true,  32, 100,  60,   22,  85,   4,   55,  50,  150, 11000,  0,  -1 },
    { "Stadium Chant (unison)",0, true,  32, 100,  70,   25,  85,   4,   55,  55,  180, 11000,  0,   0 },
    { "Football Terrace",      7, true,  28, 100,  85,   30,  90,   4,   45,  70,  200,  9000,  0,   0 },
    { "Arena Anthem",         10, true,  20,  95,  45,   18,  70,   3,   45,  35,  150, 12000,  0,  -2 },
    { "Gang Vocals",           0, true,   8,  90,  40,   15,  75,   1,   25,  10,  140, 13000,  0,  -2 },
    { "Wide Doubles",          0, true,   4,  80,  12,   10,  40,   0,   10,   0,  100, 14000,  0,  -3 },
    { "Pop Harmony (3rds)",    2, true,   4,  70,  12,    8,  35,   0,   20,   0,  150, 15000,  0,  -6 },
    { "Pop Stack (3rd + 5th)", 4, true,   6,  85,  15,   10,  45,   0,   25,   5,  150, 14000,  0,  -5 },
    { "Gospel Choir",         11, true,  16,  90,  25,   12,  65,   2,   50,  25,  110, 13000,  0,  -2 },
    { "Deep Octave Chant",     8, true,  12,  85,  35,   15,  70,   2,   40,  30,   80, 10000,  0,  -2 },
    { "Power Chant",           9, true,  16, 100,  50,   20,  80,   3,   40,  40,  150, 11000,  0,  -1 },
};

inline constexpr int numPresets = (int) (sizeof(presets) / sizeof(presets[0]));

} // namespace crowdvox
