#pragma once

#include <array>

// Factory presets. Values are in the parameters' own units; choices are indexes into
// the lists in CrowdEngine.h.
namespace crowdvox
{

struct Preset
{
    const char* name;
    int parts; bool melody; int registerMode;
    std::array<float, 6> mix;   // Like Me, Soprano, Alto, Tenor, Baritone, Bass (0-100)
    int size;
    float width, distance, timing, pitch, vibrato, dynamics, variety;
    int venue; float room, lowCut, highCut, leadDb, crowdDb;
};

// parts:    0 None, 1 3rd Above, 2 3rd Below, 3 3rd+5th, 4 5th Above, 5 6th Below, 6 Triad
// register: 0 Natural Ranges, 1 Choir Intervals, 2 Same Note as Me
// venue:    0 Studio, 1 Club, 2 Church, 3 Arena, 4 Stadium
inline const Preset presets[] = {
    // name                   parts mel reg  Like Sop Alt Ten Bar Bas   size wid dist time pitch vib dyn var  venue room lowcut highcut lead crowd
    { "Stadium Sing-Along",     0, true, 0, {  0,  40, 80,100, 70, 40 }, 48, 100, 55, 55, 22, 35, 60, 85,   4,  55,  150, 11000,  0,   0 },
    { "Football Terrace",       0, true, 0, {  0,   0, 10,100, 90, 60 }, 56, 100, 65, 75, 30, 10, 70, 90,   4,  45,  180,  9000,  0,   0 },
    { "Concert Crowd",          0, true, 0, {  0,  70,100, 70, 40, 20 }, 40,  95, 45, 50, 20, 40, 55, 80,   3,  50,  150, 12000,  0,   0 },
    { "Gang Vocals",            0, true, 2, { 30,   0,  0,100, 80, 40 }, 10,  90, 10, 25, 12, 10, 50, 70,   1,  25,  130, 13000,  0,  -2 },
    { "Gospel Choir",           6, true, 0, {  0,  90, 90, 80, 60, 60 }, 24,  90, 25, 15, 10, 50, 30, 60,   2,  50,  110, 13000,  0,  -1 },
    { "Classic Choir",          0, true, 1, {  0,  80, 80,100, 80, 80 }, 20,  85, 30, 12,  8, 45, 25, 55,   2,  55,  100, 13000,  0,  -1 },
    { "Men's Chant",            0, true, 0, {  0,   0,  0,100,100, 80 }, 24,  90, 35, 30, 15, 15, 45, 75,   2,  45,  120, 11000,  0,  -1 },
    { "Women's Choir",          0, true, 0, {  0, 100, 90,  0,  0,  0 }, 16,  85, 30, 15, 10, 55, 30, 60,   2,  50,  180, 14000,  0,  -2 },
    { "Wide Doubles",           0, true, 2, {100,   0,  0,  0,  0,  0 },  4,  80,  0,  8,  8, 15, 20, 30,   0,  10,  100, 15000,  0,  -4 },
    { "Pop Harmony (3rds)",     1, true, 2, {100,   0,  0,  0,  0,  0 },  6,  75,  0, 10,  8, 20, 20, 35,   0,  20,  150, 15000,  0,  -5 },
    { "Pop Stack (3rd + 5th)",  3, true, 2, {100,   0,  0,  0,  0,  0 },  8,  85,  5, 12, 10, 20, 25, 40,   0,  25,  150, 14000,  0,  -5 },
};

inline constexpr int numPresets = (int) (sizeof(presets) / sizeof(presets[0]));

} // namespace crowdvox
