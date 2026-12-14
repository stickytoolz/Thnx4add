#include "PluginProcessor.h"
#include "PluginEditor.h"
#include "Presets.h"

using namespace crowdvox;

namespace
{
juce::StringArray namesOf(const std::vector<ScaleDef>& v)   { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }
juce::StringArray namesOf(const std::vector<PartsDef>& v)   { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }
juce::StringArray namesOf(const std::vector<VenueDef>& v)   { juce::StringArray a; for (auto& x : v) a.add(x.name); return a; }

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
    std::vector<std::unique_ptr<RangedAudioParameter>> p;

    auto pct = AudioParameterFloatAttributes().withLabel("%");
    auto db  = AudioParameterFloatAttributes().withLabel("dB");
    auto hz  = AudioParameterFloatAttributes().withLabel("Hz");

    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "key", 1 }, "Key", keyNames(), 0));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "scale", 1 }, "Scale", namesOf(scales()), 0));
    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "parts", 1 }, "Harmony", namesOf(partSets()), 1));
    p.push_back(std::make_unique<AudioParameterBool>(ParameterID { "unison", 1 }, "Sing Melody Too", true));

    p.push_back(std::make_unique<AudioParameterInt>(ParameterID { "size", 1 }, "Crowd Size", 1, kMaxVoices, 32));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "spread", 1 }, "Spread", NormalisableRange<float>(0, 100, 0.1f), 100.0f, pct));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "loose", 1 }, "Looseness", NormalisableRange<float>(0, 100, 0.1f), 60.0f, pct));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "detune", 1 }, "Detune", NormalisableRange<float>(0, 50, 0.1f), 22.0f,
                                                      AudioParameterFloatAttributes().withLabel("ct")));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "variation", 1 }, "Variety", NormalisableRange<float>(0, 100, 0.1f), 85.0f, pct));

    p.push_back(std::make_unique<AudioParameterChoice>(ParameterID { "venue", 1 }, "Venue", namesOf(venues()), 4));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "room", 1 }, "Room", NormalisableRange<float>(0, 100, 0.1f), 55.0f, pct));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "distance", 1 }, "Distance", NormalisableRange<float>(0, 100, 0.1f), 50.0f, pct));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "lowcut", 1 }, "Low Cut", freqRange(20.0f, 1000.0f), 150.0f, hz));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "highcut", 1 }, "High Cut", freqRange(1000.0f, 20000.0f), 11000.0f, hz));

    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "lead", 1 }, "Lead Level", NormalisableRange<float>(-60, 6, 0.1f), 0.0f, db));
    p.push_back(std::make_unique<AudioParameterFloat>(ParameterID { "crowd", 1 }, "Crowd Level", NormalisableRange<float>(-60, 12, 0.1f), -1.0f, db));

    return { p.begin(), p.end() };
}

CrowdVoxProcessor::CrowdVoxProcessor()
    : AudioProcessor(BusesProperties()
                         .withInput("Input", juce::AudioChannelSet::stereo(), true)
                         .withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      apvts(*this, nullptr, "CrowdVox", createLayout())
{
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
    engine.setSettings(readSettings());
    engine.prepare(sampleRate, samplesPerBlock);
}

crowdvox::Settings CrowdVoxProcessor::readSettings() const
{
    auto v = [this](const char* id) { return apvts.getRawParameterValue(id)->load(); };

    Settings s;
    s.key = (int) v("key");
    s.scale = (int) v("scale");
    s.parts = (int) v("parts");
    s.unison = v("unison") > 0.5f;
    s.size = (int) v("size");
    s.spread = v("spread") * 0.01f;
    s.looseness = v("loose") * 0.01f;
    s.detuneCents = v("detune");
    s.variation = v("variation") * 0.01f;
    s.venue = (int) v("venue");
    s.room = v("room") * 0.01f;
    s.distance = v("distance") * 0.01f;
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

    engine.setSettings(readSettings());
    engine.process(buffer, numIn);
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
    set("unison", pr.unison ? 1.0f : 0.0f);
    set("size", (float) pr.size);
    set("spread", pr.spread);
    set("loose", pr.looseness);
    set("detune", pr.detune);
    set("variation", pr.variation);
    set("venue", (float) pr.venue);
    set("room", pr.room);
    set("distance", pr.distance);
    set("lowcut", pr.lowCut);
    set("highcut", pr.highCut);
    set("lead", pr.leadDb);
    set("crowd", pr.crowdDb);
    // Key and scale are left alone: they belong to the song, not the preset.
}

//==============================================================================
void CrowdVoxProcessor::getStateInformation(juce::MemoryBlock& destData)
{
    auto state = apvts.copyState();
    state.setProperty("program", currentProgram, nullptr);
    if (auto xml = state.createXml())
        copyXmlToBinary(*xml, destData);
}

void CrowdVoxProcessor::setStateInformation(const void* data, int sizeInBytes)
{
    if (auto xml = getXmlFromBinary(data, sizeInBytes))
    {
        if (xml->hasTagName(apvts.state.getType()))
        {
            auto state = juce::ValueTree::fromXml(*xml);
            currentProgram = state.getProperty("program", 0);
            apvts.replaceState(state);
        }
    }
}

juce::AudioProcessorEditor* CrowdVoxProcessor::createEditor() { return new CrowdVoxEditor(*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new CrowdVoxProcessor(); }
