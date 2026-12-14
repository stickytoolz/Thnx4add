#include "PluginProcessor.h"
#include "PluginEditor.h"
#include "Presets.h"

using namespace crowdvox;

const char* const CrowdVoxProcessor::sectionParamIds[kNumSections] = {
    "mix_like", "mix_soprano", "mix_alto", "mix_tenor", "mix_baritone", "mix_bass"
};

namespace
{
juce::StringArray namesOf(const std::vector<ScaleDef>& v) { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }
juce::StringArray namesOf(const std::vector<PartsDef>& v) { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }
juce::StringArray namesOf(const std::vector<VenueDef>& v) { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }

juce::NormalisableRange<float> freqRange(float lo, float hi)
{
    juce::NormalisableRange<float> r(lo, hi, 1.0f);
    r.setSkewForCentre(std::sqrt(lo * hi));
    return r;
}
}

juce::AudioProcessorValueTreeState::ParameterLayout CrowdVoxProcessor::createLayout()
{
    using namespace juce;
    const auto& d = presets[0];   // defaults = first preset
    std::vector<std::unique_ptr<RangedAudioParameter>> p;

    auto pct = AudioParameterFloatAttributes().withLabel("%");
    auto db  = AudioParameterFloatAttributes().withLabel("dB");
    auto hz  = AudioParameterFloatAttributes().withLabel("Hz");
    auto percent = [&](const char* id, const char* name, float def)
    {
        p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { id, 1 }, name, NormalisableRange<float>(0, 100, 0.1f), def, pct));
    };

    // Harmony
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "key", 1 }, "Key", keyNames(), 0));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "scale", 1 }, "Scale", namesOf(scales()), 0));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "parts", 1 }, "Harmony", namesOf(partSets()), d.parts));
    p.push_back(std::make_unique<AudioParameterBool>(ParameterID { "melody", 1 }, "Sing My Melody", d.melody));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "register", 1 }, "Octaves", registerNames(), d.registerMode));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "source", 1 }, "My Voice", sourceNames(), 0));

    // Who's singing
    for (int i = 0; i < kNumSections; ++i)
        percent(sectionParamIds[i], sections()[(size_t) i].name, d.mix[(size_t) i]);
    p.push_back(std::make_unique<AudioParameterInt>(ParameterID { "size", 1 }, "Singers", 1, kMaxVoices, d.size));

    // Humanize
    percent("timing", "Timing", d.timing);
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "pitch", 1 }, "Pitch", NormalisableRange<float>(0, 50, 0.1f), d.pitch,
                                                      AudioParameterFloatAttributes().withLabel("ct")));
    percent("vibrato", "Vibrato", d.vibrato);
    percent("dynamics", "Dynamics", d.dynamics);
    percent("variety", "Variety", d.variety);

    // Space
    percent("width", "Width", d.width);
    percent("distance", "Distance", d.distance);
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "venue", 1 }, "Venue", namesOf(venues()), d.venue));
    percent("room", "Room", d.room);
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "lowcut", 1 }, "Low Cut", freqRange(20.0f, 1000.0f), d.lowCut, hz));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "highcut", 1 }, "High Cut", freqRange(1000.0f, 20000.0f), d.highCut, hz));

    // Mix
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "lead", 1 }, "Lead", NormalisableRange<float>(-60, 6, 0.1f), d.leadDb, db));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "crowd", 1 }, "Crowd", NormalisableRange<float>(-60, 12, 0.1f), d.crowdDb, db));

    return { p.begin(), p.end() };
}

CrowdVoxProcessor::CrowdVoxProcessor()
    : AudioProcessor(BusesProperties()
                         .withInput("Input", juce::AudioChannelSet::stereo(), true)
                         .withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      apvts(*this, nullptr, "CrowdVox", createLayout()),
      engine(std::make_unique<CrowdEngine>())
{
    for (int i = 0; i < kMaxVoices; ++i)
    {
        defaultStage[(size_t) i * 2] = engine->stageX[(size_t) i].load();
        defaultStage[(size_t) i * 2 + 1] = engine->stageY[(size_t) i].load();
    }
    engine->setSettings(readSettings());
}

bool CrowdVoxProcessor::isBusesLayoutSupported(const BusesLayout& layouts) const
{
    const auto out = layouts.getMainOutputChannelSet();
    const auto in = layouts.getMainInputChannelSet();
    if (out != juce::AudioChannelSet::stereo() && out != juce::AudioChannelSet::mono())
        return false;
    return in == juce::AudioChannelSet::stereo() || in == juce::AudioChannelSet::mono();
}

void CrowdVoxProcessor::prepareToPlay(double sampleRate, int samplesPerBlock)
{
    engine->setSettings(readSettings());
    engine->prepare(sampleRate, samplesPerBlock);
    setLatencySamples(engine->getLatencySamples());
}

crowdvox::Settings CrowdVoxProcessor::readSettings() const
{
    auto v = [this](const char* id) { return apvts.getRawParameterValue(id)->load(); };

    Settings s;
    s.key = (int) v("key");
    s.scale = (int) v("scale");
    s.parts = (int) v("parts");
    s.melody = v("melody") > 0.5f;
    s.registerMode = (int) v("register");
    s.source = (int) v("source");
    for (int i = 0; i < kNumSections; ++i)
        s.mix[(size_t) i] = v(sectionParamIds[i]) * 0.01f;
    s.size = (int) v("size");
    s.timing = v("timing") * 0.01f;
    s.pitchCents = v("pitch");
    s.vibrato = v("vibrato") * 0.01f;
    s.dynamics = v("dynamics") * 0.01f;
    s.variety = v("variety") * 0.01f;
    s.width = v("width") * 0.01f;
    s.distance = v("distance") * 0.01f;
    s.venue = (int) v("venue");
    s.room = v("room") * 0.01f;
    s.lowCutHz = v("lowcut");
    s.highCutHz = v("highcut");
    s.leadDb = v("lead");
    s.crowdDb = v("crowd");
    return s;
}

void CrowdVoxProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer&)
{
    juce::ScopedNoDenormals noDenormals;

    const int numIn = getTotalNumInputChannels();
    for (int ch = numIn; ch < getTotalNumOutputChannels(); ++ch)
        buffer.clear(ch, 0, buffer.getNumSamples());

    engine->setSettings(readSettings());
    engine->process(buffer, numIn);
}

//==============================================================================
int CrowdVoxProcessor::getNumPrograms() { return numPresets; }

const juce::String CrowdVoxProcessor::getProgramName(int index)
{
    return juce::isPositiveAndBelow(index, numPresets) ? presets[index].name : "";
}

void CrowdVoxProcessor::setCurrentProgram(int index)
{
    if (! juce::isPositiveAndBelow(index, numPresets)) return;
    currentProgram = index;
    const auto& pr = presets[index];

    auto set = [this](const char* id, float value)
    {
        if (auto* param = apvts.getParameter(id))
            param->setValueNotifyingHost(param->convertTo0to1(value));
    };

    set("parts", (float) pr.parts);
    set("melody", pr.melody ? 1.0f : 0.0f);
    set("register", (float) pr.registerMode);
    for (int i = 0; i < kNumSections; ++i)
        set(sectionParamIds[i], pr.mix[(size_t) i]);
    set("size", (float) pr.size);
    set("timing", pr.timing);
    set("pitch", pr.pitch);
    set("vibrato", pr.vibrato);
    set("dynamics", pr.dynamics);
    set("variety", pr.variety);
    set("width", pr.width);
    set("distance", pr.distance);
    set("venue", (float) pr.venue);
    set("room", pr.room);
    set("lowcut", pr.lowCut);
    set("highcut", pr.highCut);
    set("lead", pr.leadDb);
    set("crowd", pr.crowdDb);
    // Key, scale and "My Voice" are left alone: they belong to the song and the singer.
}

//==============================================================================
void CrowdVoxProcessor::getStateInformation(juce::MemoryBlock& destData)
{
    auto state = apvts.copyState();
    state.setProperty("program", currentProgram, nullptr);

    juce::StringArray stage;
    for (int i = 0; i < kMaxVoices; ++i)
        stage.add(juce::String(engine->stageX[(size_t) i].load(), 4) + " " + juce::String(engine->stageY[(size_t) i].load(), 4));
    state.setProperty("stage", stage.joinIntoString(";"), nullptr);

    if (auto xml = state.createXml())
        copyXmlToBinary(*xml, destData);
}

void CrowdVoxProcessor::setStateInformation(const void* data, int sizeInBytes)
{
    auto xml = getXmlFromBinary(data, sizeInBytes);
    if (xml == nullptr || ! xml->hasTagName(apvts.state.getType()))
        return;

    auto state = juce::ValueTree::fromXml(*xml);
    currentProgram = state.getProperty("program", 0);

    const auto stage = juce::StringArray::fromTokens(state.getProperty("stage").toString(), ";", "");
    for (int i = 0; i < kMaxVoices; ++i)
    {
        float x = defaultStage[(size_t) i * 2], y = defaultStage[(size_t) i * 2 + 1];
        if (i < stage.size())
        {
            const auto xy = juce::StringArray::fromTokens(stage[i], " ", "");
            if (xy.size() == 2) { x = xy[0].getFloatValue(); y = xy[1].getFloatValue(); }
        }
        engine->stageX[(size_t) i].store(juce::jlimit(-1.0f, 1.0f, x));
        engine->stageY[(size_t) i].store(juce::jlimit(0.0f, 1.0f, y));
    }

    apvts.replaceState(state);
}

void CrowdVoxProcessor::resetStage()
{
    for (int i = 0; i < kMaxVoices; ++i)
    {
        engine->stageX[(size_t) i].store(defaultStage[(size_t) i * 2]);
        engine->stageY[(size_t) i].store(defaultStage[(size_t) i * 2 + 1]);
    }
}

juce::AudioProcessorEditor* CrowdVoxProcessor::createEditor() { return new CrowdVoxEditor(*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new CrowdVoxProcessor(); }
