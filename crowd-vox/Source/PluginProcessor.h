#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include "CrowdEngine.h"
#include "StemRenderer.h"

class CrowdVoxProcessor : public juce::AudioProcessor
{
public:
    CrowdVoxProcessor();
    ~CrowdVoxProcessor() override = default;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override {}
    bool isBusesLayoutSupported(const BusesLayout& layouts) const override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    using AudioProcessor::processBlock;
    void reset() override { engine->reset(); }

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return JucePlugin_Name; }
    bool acceptsMidi() const override { return false; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 6.0; }

    int getNumPrograms() override;
    int getCurrentProgram() override { return currentProgram; }
    void setCurrentProgram(int index) override;
    const juce::String getProgramName(int index) override;
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock& destData) override;
    void setStateInformation(const void* data, int sizeInBytes) override;

    crowdvox::CrowdEngine& getEngine() { return *engine; }
    int getCrowdSize() const { return (int) apvts.getRawParameterValue("size")->load(); }
    void resetStage();
    float getWidth() const { return apvts.getRawParameterValue("width")->load() * 0.01f; }

    //==========================================================================
    // Create Stems page.
    juce::ValueTree stemOptions;   // model, mic, singers, room, stereo, one flag per layer

    bool loadSourceFile(const juce::File& file, juce::String& error);
    void startCapture();
    void stopCapture();
    bool isCapturing() const { return capturing.load(); }
    double getCapturedSeconds() const;
    bool hasSource() const { return sourceAudio.getNumSamples() > 0; }
    juce::String getSourceDescription() const;
    bool createStems(juce::String& error);
    crowdvox::StemRenderer& getRenderer() { return renderer; }
    juce::File getStemsFolder() const { return lastStemsFolder; }

    juce::AudioProcessorValueTreeState apvts;
    static juce::AudioProcessorValueTreeState::ParameterLayout createLayout();
    static const char* const sectionParamIds[crowdvox::kNumSections];

private:
    crowdvox::Settings readSettings() const;

    std::unique_ptr<crowdvox::CrowdEngine> engine;   // large (audio history), so kept on the heap
    std::array<float, crowdvox::kMaxVoices * 2> defaultStage {};
    int currentProgram = 0;

    // Source vocal for the stems (message thread only).
    juce::AudioBuffer<float> sourceAudio;
    double sourceRate = 44100.0;
    juce::String sourceName;
    juce::File lastStemsFolder;

    // Capture from the track (written on the audio thread while `capturing` is set).
    juce::AudioBuffer<float> captureBuffer;
    std::atomic<bool> capturing { false }, inCaptureBlock { false };
    std::atomic<int> capturePos { 0 };
    double currentSampleRate = 44100.0;

    crowdvox::StemRenderer renderer;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(CrowdVoxProcessor)
};
